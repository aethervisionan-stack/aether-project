/**
 * Coleta lojas reais do Brasil (OpenStreetMap + cardápios indexados)
 * e faz upsert em public.lojas_globais até 10.000 validadas.
 *
 * npx tsx scripts/popular-10mil-lojas.ts
 */
import { readFileSync } from "node:fs";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cidadesEmRodizio, type Cidade10k } from "../lib/saas/cidades-10k";
import { classificarNicho, NICHOS_OFICIAIS } from "../lib/saas/classificar-nicho";
import { buscarLojasAppsDelivery } from "../lib/saas/delivery-hunter";
import { normalizarUrlConcorrente } from "../lib/saas/hunter-concorrencia";

const META = 10_000;
const LOTE = 100;
const TETO_CIDADE = 180;
const ESPELHOS = [
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
  "https://overpass.osm.ch/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.openstreetmap.fr/api/interpreter",
];

type Linha = {
  nome: string;
  url: string;
  plataforma: string;
  nicho: string;
  cidade: string;
  estado: string;
  telefone: string;
  endereco: string;
  analise_ia: string;
  status: "validada";
};

type ElementoOsm = {
  id?: number;
  lat?: number;
  lon?: number;
  center?: { lat?: number; lon?: number };
  tags?: Record<string, string>;
};

function carregarEnv() {
  const texto = readFileSync(".env.local", "utf8").replace(/^\uFEFF/, "");
  for (const linha of texto.split(/\r?\n/)) {
    const corte = linha.indexOf("=");
    if (corte <= 0 || linha.trim().startsWith("#")) continue;
    const chave = linha.slice(0, corte).trim();
    const valor = linha.slice(corte + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[chave]) process.env[chave] = valor;
  }
}

function milhar(valor: number) {
  return valor.toLocaleString("pt-BR");
}

function esperar(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function texto(valor: unknown, max = 180) {
  return String(valor || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function telefoneDe(tags: Record<string, string>) {
  const bruto = tags.phone || tags["contact:phone"] || tags["contact:whatsapp"] || "";
  const digitos = bruto.replace(/\D/g, "");
  return digitos.slice(0, 16);
}

function enderecoDe(tags: Record<string, string>) {
  return texto(
    [tags["addr:street"], tags["addr:housenumber"], tags["addr:suburb"]].filter(Boolean).join(", "),
    180,
  );
}

function urlDaLoja(nome: string, cidade: string, website: string, osmId: string) {
  const site = texto(website, 400);
  if (site) {
    const normal = normalizarUrlConcorrente(site, nome, cidade, "");
    if (normal && !/google\.[^/]+\/search/i.test(normal)) return normal.slice(0, 700);
  }
  return normalizarUrlConcorrente("", nome, `${cidade} ${osmId}`, "").slice(0, 700);
}

function analise(nome: string, plataforma: string) {
  return `Usa ${plataforma} — oportunidade de migrar ${nome} para a vitrine 4K M Y N com Pix direto e R$ 70/mês com 30 dias grátis.`;
}

async function consultarOverpass(lat: number, lon: number, deslocarKm: number) {
  const dLat = deslocarKm / 111;
  const dLon = deslocarKm / 111;
  const pontos = [
    [lat, lon],
    [lat + dLat, lon],
    [lat - dLat, lon],
    [lat, lon + dLon],
    [lat, lon - dLon],
  ];
  const alvo = pontos[Math.abs(Math.round(deslocarKm)) % pontos.length] || pontos[0];
  const query = `[out:json][timeout:25];(node["name"]["amenity"~"restaurant|fast_food|cafe|bar|pub|ice_cream|biergarten"](around:18000,${alvo[0]},${alvo[1]});way["name"]["amenity"~"restaurant|fast_food|cafe|bar|pub|ice_cream"](around:18000,${alvo[0]},${alvo[1]});node["name"]["shop"~"bakery|pastry|confectionery|alcohol|beverages|hairdresser|beauty|cosmetics|pet|convenience"](around:18000,${alvo[0]},${alvo[1]});way["name"]["shop"~"bakery|pastry|hairdresser|beauty|pet|alcohol|beverages|convenience"](around:18000,${alvo[0]},${alvo[1]}););out center 500;`;
  const leve = `[out:json][timeout:20];node["name"]["amenity"~"restaurant|fast_food|cafe|ice_cream"](around:12000,${alvo[0]},${alvo[1]});out 400;`;
  for (const consulta of [query, leve]) {
    for (let tentativa = 0; tentativa < 3; tentativa += 1) {
      for (const espelho of ESPELHOS) {
        const elementos = await pedirEspelho(espelho, consulta);
        if (elementos.length > 0) return elementos;
      }
      await esperar(2000 * (tentativa + 1));
    }
  }
  return [];
}

async function pedirEspelho(espelho: string, query: string): Promise<ElementoOsm[]> {
  try {
    const res = await fetch(espelho, {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        "user-agent": "MYN-radar-10k/1.0 (contact: aethervision.an@gmail.com)",
      },
      body: `data=${encodeURIComponent(query)}`,
      signal: AbortSignal.timeout(18000),
    });
    const corpo = await res.text();
    const inicio = corpo.slice(0, 280);
    if (
      !res.ok ||
      inicio.trim().startsWith("<") ||
      /runtime error|permanently banned|rate-l|white-listed/i.test(inicio)
    ) {
      return [];
    }
    const json = JSON.parse(corpo) as { elements?: ElementoOsm[]; error?: string };
    if (json.error || !Array.isArray(json.elements)) return [];
    return json.elements;
  } catch {
    return [];
  }
}

function linhasOsm(cidade: Cidade10k, elementos: ElementoOsm[]): Linha[] {
  const vistas = new Set<string>();
  const saida: Linha[] = [];
  for (const elemento of elementos) {
    const tags = elemento.tags || {};
    const nome = texto(tags.name, 120);
    if (nome.length < 2) continue;
    const nicho = classificarNicho(nome, tags);
    if (!nicho) continue;
    const osmId = String(elemento.id || `${elemento.lat || ""}-${elemento.lon || ""}`);
    const url = urlDaLoja(nome, cidade.cidade, tags.website || tags["contact:website"] || tags.url || "", osmId);
    if (!url || vistas.has(url)) continue;
    vistas.add(url);
    const plataforma = /google\.[^/]+\/search/i.test(url) ? "OpenStreetMap" : "Site próprio";
    saida.push({
      nome,
      url,
      plataforma,
      nicho,
      cidade: cidade.cidade,
      estado: cidade.uf,
      telefone: telefoneDe(tags),
      endereco: enderecoDe(tags),
      analise_ia: analise(nome, plataforma),
      status: "validada",
    });
  }
  return saida;
}

async function linhasWeb(cidade: Cidade10k, nichoBusca: string): Promise<Linha[]> {
  const web = await Promise.race([
    buscarLojasAppsDelivery(cidade.cidade, nichoBusca).catch(() => []),
    esperar(7000).then(() => [] as Awaited<ReturnType<typeof buscarLojasAppsDelivery>>),
  ]);
  const saida: Linha[] = [];
  for (const loja of web) {
    const nicho = classificarNicho(loja.nome, { cuisine: nichoBusca }) || classificarNicho(nichoBusca);
    if (!nicho) continue;
    const url = normalizarUrlConcorrente(loja.url, loja.nome, cidade.cidade, loja.plataforma).slice(0, 700);
    if (!url) continue;
    saida.push({
      nome: texto(loja.nome, 120),
      url,
      plataforma: texto(loja.plataforma, 40) || "iFood",
      nicho,
      cidade: cidade.cidade,
      estado: cidade.uf,
      telefone: "",
      endereco: "",
      analise_ia: analise(loja.nome, loja.plataforma || "delivery"),
      status: "validada",
    });
  }
  return saida;
}

async function totalValidas(sb: SupabaseClient) {
  const { count, error } = await sb
    .from("lojas_globais")
    .select("id", { count: "exact", head: true })
    .eq("status", "validada");
  if (error) throw new Error(error.message);
  return count || 0;
}

async function gravar(
  sb: SupabaseClient,
  linhas: Linha[],
  comContato: { valor: boolean },
) {
  for (let i = 0; i < linhas.length; i += LOTE) {
    const fatia = linhas.slice(i, i + LOTE).map((linha) => {
      const base = {
        nome: linha.nome,
        url: linha.url,
        plataforma: linha.plataforma,
        nicho: linha.nicho,
        cidade: linha.cidade,
        estado: linha.estado,
        analise_ia: linha.analise_ia,
        status: linha.status,
      };
      if (!comContato.valor) return base;
      return { ...base, telefone: linha.telefone, endereco: linha.endereco };
    });
    const { error } = await sb.from("lojas_globais").upsert(fatia, { onConflict: "url" });
    if (error && comContato.valor && /telefone|endereco|column|schema cache/i.test(error.message)) {
      comContato.valor = false;
      const semContato = fatia.map((linha) => {
        const copia = { ...linha } as Record<string, string>;
        delete copia.telefone;
        delete copia.endereco;
        return copia;
      });
      const retry = await sb.from("lojas_globais").upsert(semContato, { onConflict: "url" });
      if (retry.error) throw new Error(retry.error.message);
      continue;
    }
    if (error) throw new Error(error.message);
  }
}

async function estoqueDaCidade(sb: SupabaseClient, cidade: Cidade10k) {
  const { count, error } = await sb
    .from("lojas_globais")
    .select("id", { count: "exact", head: true })
    .eq("status", "validada")
    .eq("estado", cidade.uf)
    .eq("cidade", cidade.cidade);
  if (error) return 0;
  return count || 0;
}

async function main() {
  carregarEnv();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (!url || !key) {
    throw new Error("Faltam NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY em .env.local.");
  }
  const cidades = cidadesEmRodizio();
  if (cidades.length !== 120) {
    throw new Error(`Mapa nacional incompleto: ${cidades.length} cidades.`);
  }
  const sb = createClient(url, key, { auth: { persistSession: false } });
  const comContato = { valor: true };
  let total = await totalValidas(sb);
  console.log(`Total no banco: ${milhar(total)} / ${milhar(META)}`);
  if (total >= META) return;

  const nomesPrioridade = ["Bauru", "Santos", "Ribeirão Preto", "Sorocaba"];
  const prioridade = nomesPrioridade
    .map((nome) => cidades.find((cidade) => cidade.cidade === nome))
    .filter((cidade): cidade is Cidade10k => Boolean(cidade));
  const fila = [
    ...prioridade,
    ...cidades.filter((cidade) => !prioridade.some((item) => item.cidade === cidade.cidade && item.uf === cidade.uf)),
  ];

  const voltas = [0, 8, 16];
  for (const deslocamento of voltas) {
    let indiceNicho = 0;
    for (const cidade of fila) {
      if (total >= META) return;
      const estoque = await estoqueDaCidade(sb, cidade);
      if (estoque >= 40) {
        console.log(
          `[${cidade.uf} - ${cidade.cidade}] +0 lojas | Total no banco: ${milhar(total)} / ${milhar(META)}`,
        );
        continue;
      }
      const antes = total;
      const elementos = await consultarOverpass(cidade.lat, cidade.lon, deslocamento);
      const osm = linhasOsm(cidade, elementos);
      const web =
        deslocamento === 0 && osm.length < 40
          ? await linhasWeb(cidade, NICHOS_OFICIAIS[indiceNicho % NICHOS_OFICIAIS.length])
          : [];
      indiceNicho += 1;
      const juntas = [...osm, ...web];
      const limite = deslocamento === 0 ? TETO_CIDADE : juntas.length;
      const lote = juntas.slice(0, limite);
      if (lote.length > 0) await gravar(sb, lote, comContato);
      total = await totalValidas(sb);
      const novas = Math.max(0, total - antes);
      console.log(
        `[${cidade.uf} - ${cidade.cidade}] +${novas} lojas | Total no banco: ${milhar(total)} / ${milhar(META)}`,
      );
      if (total >= META) return;
      await esperar(900);
    }
  }
  console.log(`Coleta encerrada em ${milhar(total)} lojas validadas.`);
}

main().catch((erro) => {
  console.error(erro instanceof Error ? erro.message : "Falha no coletor.");
  process.exit(1);
});
