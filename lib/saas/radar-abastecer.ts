import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { canonicalStoreUrl } from "@/lib/saas/hunter-concorrencia";
import "@/lib/saas/cidades-brasil";
import { colunaEstadoAusente, inferirEstado, AVISO_COLUNA_ESTADO } from "@/lib/saas/estado-loja";
import {
  buscarConcorrentesOverpass,
  classificarPlataforma,
} from "@/lib/saas/overpass-concorrencia";

export const ANALISE_MIGRACAO_MYN =
  "Oportunidade de migrar para a M Y N: vitrine 4K + IA Vision, R$ 70/mês com 30 dias de carência.";

export const NICHOS_RADAR = [
  "Hamburgueria",
  "Pizzaria",
  "Açaí",
  "Sushi",
  "Marmitaria",
  "Salão & Beleza",
  "Barbearia",
  "Disk Bebidas",
] as const;

const PLATAFORMAS: Array<{ nome: string; hosts: string[] }> = [
  { nome: "Anota AI", hosts: ["anota.ai"] },
  { nome: "Goomer", hosts: ["goomer.app", "goomer.com"] },
  { nome: "Cardápio Web", hosts: ["cardapioweb.com"] },
  { nome: "MenuDino", hosts: ["menudino.com"] },
  { nome: "OlaClick", hosts: ["olaclick.com"] },
  { nome: "Yooga", hosts: ["yooga.app"] },
  { nome: "Pedidos10", hosts: ["pedidos10.com.br"] },
  { nome: "Delivery Direto", hosts: ["deliverydireto.com.br"] },
  { nome: "InstaDelivery", hosts: ["instadelivery.com.br"] },
  { nome: "Trinks", hosts: ["trinks.com"] },
  { nome: "Avec", hosts: ["avec.app"] },
];

export type LojaRadarInput = {
  nome: string;
  url: string;
  plataforma: string;
  nicho: string;
  cidade: string;
  analise_ia: string;
};

export type PublicacaoRadar = {
  publicadas: number;
  duplicadas: number;
  resumo: string;
  aviso?: string;
};

function serviceRoleClient(): SupabaseClient {
  const url = String(process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (!url || !key) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY ausente no servidor.");
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function quantidadeLote(raw: number): number {
  const value = Math.round(Number(raw) || 15);
  if (value < 15) return 15;
  if (value > 30) return 30;
  return value;
}

export function detectarPlataforma(url: string): string {
  const host = (() => {
    try {
      return new URL(url).hostname.toLowerCase();
    } catch {
      return url.toLowerCase();
    }
  })();
  for (const item of PLATAFORMAS) {
    if (item.hosts.some((needle) => host.includes(needle))) return item.nome;
  }
  return "Site Próprio / Concorrência";
}

export function nomeDoSlug(url: string): string {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./i, "");
    const parts = parsed.pathname.split("/").filter(Boolean);
    const last = parts[parts.length - 1] || "";
    const generic = /^(menu|cardapio|cardápio|home|index|app|loja|pedido|pedidos)$/i;
    const slug = !last || generic.test(last) ? host.split(".")[0] : last;
    const cleaned = decodeURIComponent(slug)
      .replace(/\.[a-z0-9]{2,5}$/i, "")
      .replace(/[-_]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (cleaned.length < 2) return "Loja";
    return cleaned
      .slice(0, 180)
      .replace(/\b\p{L}/gu, (letter) => letter.toUpperCase());
  } catch {
    return "Loja";
  }
}

export function parseListaRadar(
  texto: string,
  padrao: { nicho: string; cidade: string },
): { lojas: LojaRadarInput[]; invalidas: number } {
  const lojas: LojaRadarInput[] = [];
  let invalidas = 0;
  for (const rawLine of texto.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || /^nome\b/i.test(line)) continue;
    const parts = line.split("|").map((part) => part.trim()).filter(Boolean);
    const urlToken =
      parts.find((part) => /^https?:\/\//i.test(part)) ||
      parts.find((part) =>
        /^(?:https?:\/\/)?[\w.-]+\.[a-z]{2,}(?:\/\S*)?$/i.test(part),
      ) ||
      "";
    const url = canonicalStoreUrl(urlToken);
    if (!url) {
      invalidas += 1;
      continue;
    }
    const urlIndex = parts.findIndex((part) => canonicalStoreUrl(part) === url);
    const nomeInformado = urlIndex > 0 ? parts[0] : "";
    const cidade = (urlIndex >= 0 ? parts[urlIndex + 1] : "") || padrao.cidade;
    const nicho = (urlIndex >= 0 ? parts[urlIndex + 2] : "") || padrao.nicho;
    lojas.push({
      nome: (nomeInformado || nomeDoSlug(url)).slice(0, 180),
      url: url.slice(0, 500),
      plataforma: detectarPlataforma(url).slice(0, 80),
      nicho: (nicho || "Geral").slice(0, 80),
      cidade: (cidade || "Brasil").slice(0, 120),
      analise_ia: ANALISE_MIGRACAO_MYN,
    });
  }
  return { lojas, invalidas };
}

export async function inserirLojasGlobais(
  items: LojaRadarInput[],
): Promise<PublicacaoRadar> {
  const uniq = new Map<string, LojaRadarInput>();
  let repetidasNoLote = 0;
  for (const item of items) {
    const url = canonicalStoreUrl(item.url);
    if (!url || item.nome.trim().length < 2) continue;
    if (uniq.has(url)) {
      repetidasNoLote += 1;
      continue;
    }
    uniq.set(url, { ...item, url });
  }
  const rows = [...uniq.values()];
  if (rows.length === 0) {
    return {
      publicadas: 0,
      duplicadas: repetidasNoLote,
      resumo: `0 novas lojas publicadas no Radar Global (${repetidasNoLote} duplicadas ignoradas).`,
    };
  }

  const supabase = serviceRoleClient();
  const existentes = new Set<string>();
  for (let i = 0; i < rows.length; i += 50) {
    const slice = rows.slice(i, i + 50).flatMap((row) => [row.url, `${row.url}/`]);
    const { data, error } = await supabase.from("lojas_globais").select("url").in("url", slice);
    if (error) {
      const missing =
        error.code === "42P01" ||
        error.code === "PGRST205" ||
        /lojas_globais|schema cache/i.test(error.message || "");
      throw new Error(
        missing
          ? "Aplique supabase/migrations/20261214_lojas_globais_byok.sql no Supabase."
          : "Não foi possível ler o Radar Global.",
      );
    }
    for (const row of data || []) {
      const key = canonicalStoreUrl(String((row as { url?: string }).url || ""));
      if (key) existentes.add(key);
    }
  }

  const novas = rows.filter((row) => !existentes.has(row.url));
  const duplicadas = repetidasNoLote + (rows.length - novas.length);
  if (novas.length > 0) {
    const linhas = novas.map((row) => {
      const cidade = row.cidade.slice(0, 120);
      return {
        nome: row.nome.slice(0, 180),
        url: row.url.slice(0, 500),
        plataforma: row.plataforma.slice(0, 80),
        nicho: row.nicho.slice(0, 80),
        cidade,
        analise_ia: (row.analise_ia || ANALISE_MIGRACAO_MYN).slice(0, 500),
        status: "validada",
        estado: inferirEstado(cidade),
      };
    });
    let { error } = await supabase.from("lojas_globais").insert(linhas);
    let aviso: string | undefined;
    if (error && colunaEstadoAusente(error.message || "")) {
      aviso = AVISO_COLUNA_ESTADO;
      const semEstado = linhas.map(({ estado: _estado, ...resto }) => resto);
      ({ error } = await supabase.from("lojas_globais").insert(semEstado));
    }
    if (error) {
      throw new Error(aviso || "Não foi possível publicar as lojas no Radar Global.");
    }
    if (aviso) {
      return {
        publicadas: novas.length,
        duplicadas,
        resumo: `${novas.length} novas lojas publicadas no Radar Global (${duplicadas} duplicadas ignoradas).`,
        aviso,
      };
    }
  }
  const publicadas = novas.length;
  return {
    publicadas,
    duplicadas,
    resumo: `${publicadas} novas lojas publicadas no Radar Global (${duplicadas} duplicadas ignoradas).`,
  };
}

const CAPITAIS_BUSCA = ["São Paulo", "Rio de Janeiro", "Curitiba"];

export async function abastecerRadarPorBusca(opts: {
  nicho: string;
  cidade: string;
  capitais: boolean;
  quantidade: number;
}): Promise<PublicacaoRadar> {
  const nicho = opts.nicho.trim().slice(0, 80);
  if (nicho.length < 2) throw new Error("Informe o nicho.");
  const quantidade = quantidadeLote(opts.quantidade);
  const cidades = opts.capitais
    ? CAPITAIS_BUSCA
    : [opts.cidade.trim().slice(0, 80) || "São Paulo"];
  const porCidade = Math.max(5, Math.ceil(quantidade / cidades.length));
  const lotes = await Promise.all(
    cidades.map(async (cidade) => {
      try {
        const busca = await buscarConcorrentesOverpass({
          cidade,
          pais: "Brasil",
          nicho,
          limite: porCidade,
        });
        return busca.lojas;
      } catch (err) {
        console.error(
          "[Radar Admin Error]",
          cidade,
          err instanceof Error ? err.message.slice(0, 160) : "overpass",
        );
        return [];
      }
    }),
  );

  const lojas: LojaRadarInput[] = [];
  const vistas = new Set<string>();
  for (const lote of lotes) {
    for (const item of lote) {
      const url = canonicalStoreUrl(item.url);
      if (!url || vistas.has(url)) continue;
      vistas.add(url);
      lojas.push({
        nome: item.nome.slice(0, 180),
        url,
        plataforma: classificarPlataforma(url),
        nicho,
        cidade: item.cidade.slice(0, 120),
        analise_ia: `Usa ${item.plataforma} — oportunidade de migrar para vitrine 4K M Y N com Pix direto e R$ 70/mês com 30 dias grátis`,
      });
      if (lojas.length >= quantidade) break;
    }
    if (lojas.length >= quantidade) break;
  }
  if (lojas.length === 0) {
    throw new Error(
      "A busca não encontrou estabelecimentos com site nessa cidade. Tente outra cidade ou cole os links.",
    );
  }
  return inserirLojasGlobais(lojas);
}
