import { after, NextResponse } from "next/server";
import { assertAdminRequest } from "@/lib/saas/admin-auth";
import { loadAffiliateGeminiKey } from "@/lib/saas/gemini-affiliate-key";
import { plataformaDaUrlDelivery, type LojaDelivery } from "@/lib/saas/delivery-hunter";
import {
  CONCORRENTES,
  canonicalStoreUrl,
  chanceMigracaoLead,
  detectarPlataformaUrl,
  normalizarUrlConcorrente,
  prioridadeLeadHunter,
  type OportunidadeConcorrencia,
  resolveHunterPais,
  valorEconomiaHunter,
} from "@/lib/saas/hunter-concorrencia";
import {
  buscarLojasConcorrentesDetalhe,
  ehLojaConcorrente,
  type HunterBuscaMeta,
} from "@/lib/hunter/competitorSearch";
import { enriquecerOportunidadesHunter } from "@/lib/hunter/validarLeads";
import { ehConsultaBrasil, foldLocal, inferirEstado } from "@/lib/saas/estado-loja";
import { CIDADES_BRASIL } from "@/lib/saas/cidades-brasil";
import { contarLeadsHunterDb, salvarLeadsHunterDb } from "@/lib/hunter/hunterLeadsDb";
import { analiseTemplate, frasesComerciais } from "@/lib/saas/hunter-analise-leve";
import { publicarLojasHunter, urlsNoHistorico } from "@/lib/saas/lojas-globais";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";

export const runtime = "nodejs";
export const maxDuration = 10;

function adminEmails(): string[] {
  return `${process.env.ADMIN_EMAILS || ""} ${process.env.HUNTER_ADMIN_EMAILS || ""}`
    .split(/[,;\s]+/)
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

type Candidato = {
  nome: string;
  url: string;
  plataforma: string;
  telefone: string;
  endereco: string;
  cidade: string;
  semSite?: boolean;
  nicho?: string;
};

function comPrazo<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(fallback), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      () => {
        clearTimeout(timer);
        resolve(fallback);
      },
    );
  });
}

function nomeChave(nome: string): string {
  return nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

const VAZIO_AO_VIVO =
  "Nenhuma loja concorrente encontrada ao vivo para este filtro agora. Tente ampliar o nicho ou buscar outra cidade.";

type FonteHunter = "overpass" | "web_search" | "google_places";

function respostaHunter(opts: {
  fonte: FonteHunter;
  lista: OportunidadeConcorrencia[];
  totalBruto: number;
  filtradasHistorico: number;
  diagnostico: string | null;
  pais: OportunidadeConcorrencia["pais"];
  paisLabel: string;
  offset: number;
  admin: boolean;
  radarSalvo: number;
  rodada?: number;
  meta?: HunterBuscaMeta;
  novasSalvas?: number;
  totalBanco?: number;
  saveError?: string | null;
  brutosOsm?: number;
  filtradas?: number;
  jaExistiam?: number;
}) {
  const economia = opts.lista.reduce((total, item) => total + item.economiaEstimadaMes, 0);
  const encontradas = opts.lista.length;
  const source =
    opts.fonte === "google_places"
      ? "google_places"
      : opts.fonte === "web_search"
        ? "delivery"
        : "overpass";
  return NextResponse.json({
    ok: !opts.saveError,
    source,
    debug_info: {
      fonte: opts.fonte,
      total_bruto: opts.totalBruto,
      filtradas_historico: opts.filtradasHistorico,
    },
    pais: opts.pais,
    offset: opts.offset,
    admin: opts.admin,
    radarSalvo: opts.radarSalvo,
    nacional: false,
    paginacao: null,
    rodada: opts.rodada ?? 0,
    oportunidades: opts.lista,
    results: opts.lista,
    leads: opts.lista,
    kpis: {
      lojasEncontradas: encontradas,
      economiaTotalMes: economia,
      ticketMedioEconomia: opts.lista.length ? Math.round(economia / opts.lista.length) : 0,
      plataformas: new Set(opts.lista.map((item) => item.concorrenteNome)).size,
      pais: opts.pais,
      paisLabel: opts.paisLabel,
    },
    diagnostico: opts.diagnostico,
    lojas: opts.lista,
    novasSalvas: opts.novasSalvas ?? 0,
    totalBanco: opts.totalBanco ?? 0,
    saveError: opts.saveError || null,
    brutosOsm: opts.brutosOsm ?? 0,
    filtradas: opts.filtradas ?? 0,
    jaExistiam: opts.jaExistiam ?? 0,
    meta: opts.meta || {
      serperAtiva: false,
      fonteUsada: opts.fonte,
      totalBruto: opts.totalBruto,
      erroExterno: null,
    },
  });
}

function aceitaPlataforma(
  url: string,
  plataforma: string,
  alvo: { id: string; nome: string; hosts: readonly string[] } | undefined,
): boolean {
  if (!alvo) return true;
  const endereco = url.toLowerCase();
  const selo = plataforma
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (alvo.hosts.some((host) => endereco.includes(host))) return true;
  if (alvo.id === "menudino_olaclick") {
    return (
      endereco.includes("menudino.com") ||
      endereco.includes("olaclick.app") ||
      endereco.includes("olaclick.com") ||
      endereco.includes("ola.click") ||
      selo.includes("menudino") ||
      selo.includes("olaclick")
    );
  }
  if (alvo.id === "ifood" && (endereco.includes("ifood.com") || selo.includes("ifood"))) return true;
  if (
    alvo.id === "99food" &&
    (endereco.includes("99food.com") || endereco.includes("99app.com") || selo.includes("99food"))
  ) {
    return true;
  }
  const nome = alvo.nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  return Boolean(nome) && selo.includes(nome);
}

function unirCandidatos(
  delivery: LojaDelivery[],
  mapa: Candidato[],
  alvo: { id: string; nome: string; hosts: readonly string[] } | undefined,
): Candidato[] {
  const saida: Candidato[] = [];
  const urls = new Set<string>();
  const fila: Candidato[] = [
    ...mapa.map((loja) => ({
      nome: loja.nome,
      url: loja.url,
      plataforma: loja.plataforma,
      telefone: loja.telefone,
      endereco: loja.endereco,
      cidade: loja.cidade,
      semSite: Boolean(loja.semSite),
      nicho: loja.nicho,
    })),
    ...delivery.map((loja) => ({
      nome: loja.nome,
      url: loja.url,
      plataforma: loja.plataforma,
      telefone: "",
      endereco: "",
      cidade: loja.cidade,
      nicho: loja.nicho,
    })),
  ];
  for (const item of fila) {
    const nome = nomeChave(item.nome);
    if (nome.length < 2) continue;
    const url = canonicalStoreUrl(item.url);
    const osmSemSite = /openstreetmap\.org/i.test(url);
    const siteProprio = Boolean(url) && !ehLojaConcorrente(url);
    if (!url) continue;
    if (alvo && !ehLojaConcorrente(url)) continue;
    const semSite = Boolean(item.semSite) || osmSemSite;
    if (!aceitaPlataforma(url, item.plataforma, alvo) && !siteProprio && !osmSemSite) continue;
    const chave = semSite ? `sem:${nome}:${nomeChave(item.cidade)}` : url;
    const existente = saida.find(
      (atual) => url && canonicalStoreUrl(atual.url) === url,
    );
    if (existente) {
      if (!existente.telefone && item.telefone) existente.telefone = item.telefone;
      if (!existente.endereco && item.endereco) existente.endereco = item.endereco;
      if ((!existente.url || existente.semSite) && url && !semSite) {
        existente.url = url;
        existente.semSite = false;
        existente.plataforma =
          plataformaDaUrlDelivery(url) || detectarPlataformaUrl(url) || item.plataforma;
      }
      continue;
    }
    if (urls.has(chave)) continue;
    urls.add(chave);
    const plataforma = osmSemSite
      ? "OpenStreetMap / Google Maps (Sem Site Próprio)"
      : semSite
        ? "Sem site"
        : plataformaDaUrlDelivery(url) || detectarPlataformaUrl(url) || item.plataforma;
    saida.push({
      ...item,
      url,
      plataforma,
      semSite,
    });
  }
  return saida;
}

async function isHunterAdmin(
  request: Request,
  email: string | undefined,
): Promise<boolean> {
  const listed = adminEmails();
  if (email && listed.includes(email.trim().toLowerCase())) return true;
  const admin = await assertAdminRequest(request);
  return admin.ok;
}

export async function POST(request: Request) {
  try {
    const user = await getSupabaseAuthUser();
    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }
    const admin = await isHunterAdmin(request, user.email);
    const { enforceHunterDailyQuota, hunterBuscaIlimitada } = await import(
      "@/lib/security/partnerQuota"
    );
    const unlimited = await hunterBuscaIlimitada(request, user.email, admin);
    const quotaBlocked = await enforceHunterDailyQuota(user.id, { unlimited });
    if (quotaBlocked) return quotaBlocked;

    const body = (await request.json().catch(() => ({}))) as {
      pais?: string;
      country?: string;
      cidade?: string;
      estado?: string;
      nicho?: string;
      concorrente?: string;
      offset?: number;
      page?: number;
      pagina?: number;
      rodada?: number;
      incluirVistas?: boolean;
      aoVivo?: boolean;
    };

    const paisMeta = resolveHunterPais(body.pais || body.country);
    const nicho = String(body.nicho || "").trim();
    if (!nicho) {
      return NextResponse.json(
        { error: "Nicho é obrigatório para o scan nacional." },
        { status: 400 },
      );
    }

    const offset =
      Math.max(0, Number(body.offset) || 0) ||
      Math.max(0, (Number(body.page) || 0) * 50);

    const cidadeInformada = String(body.cidade || "").trim();
    const consultaNacional =
      !cidadeInformada || ehConsultaBrasil(cidadeInformada, paisMeta.code);
    const cidadeBusca =
      cidadeInformada && !ehConsultaBrasil(cidadeInformada, paisMeta.code)
        ? cidadeInformada
        : paisMeta.code === "ES"
          ? "Madrid"
          : paisMeta.code === "PT"
            ? "Lisboa"
            : paisMeta.code === "MX"
              ? "Cidade do México"
              : paisMeta.code === "US"
                ? "Miami"
                : "São Paulo";
    const cidadesVarredura = [cidadeBusca];
    const inicio = Date.now();
    const prazoMs = 8500;
    let metaBusca: HunterBuscaMeta = {
      serperAtiva: false,
      fonteUsada: "overpass",
      totalBruto: 0,
      erroExterno: null,
    };
    const concorrenteId = String(body.concorrente || "").trim();
    const alvo =
      concorrenteId === "menudino_olaclick"
        ? {
            id: "menudino_olaclick",
            nome: "MenuDino",
            hosts: ["menudino.com", "olaclick.app", "olaclick.com", "ola.click"] as const,
          }
        : CONCORRENTES.find((item) => item.id === concorrenteId);
    const incluirVistas = Boolean(body.incluirVistas);
    let indiceBusca = Math.max(0, Math.round(Number(body.rodada) || 0));
    const vazioColeta = {
      candidatos: [] as Candidato[],
      mapaIndisponivel: true,
      temApp: false,
      temMapa: false,
      temPlaces: false,
    };
    const coletar = async (cidadeAlvo: string, termo: string, indice: number, _esperaMs: number) => {
      const detalhe = await buscarLojasConcorrentesDetalhe({
        cidade: cidadeAlvo,
        nicho: termo,
        uf: String(body.estado || inferirEstado(cidadeAlvo) || ""),
        concorrente: alvo?.id || concorrenteId,
        rodada: indice,
      });
      metaBusca = detalhe.meta;
      const lojas = detalhe.lojas;
      const delivery: LojaDelivery[] = lojas.map((loja) => ({
        nome: loja.nome,
        url: loja.url,
        plataforma: loja.plataforma,
        cidade: loja.cidade || cidadeAlvo,
        nicho: loja.nicho || termo,
      }));
      const mapa = lojas.map((loja) => ({
        nome: loja.nome,
        url: loja.url,
        plataforma: loja.plataforma,
        telefone: loja.telefone,
        endereco: loja.endereco,
        cidade: loja.cidade || cidadeAlvo,
        semSite: Boolean(loja.semSite),
        nicho: loja.nicho || termo,
      }));
      return {
        candidatos: unirCandidatos(delivery, mapa, alvo),
        mapaIndisponivel: false,
        temApp: lojas.length > 0,
        temMapa: false,
        temPlaces: false,
      };
    };
    const soNovas = async (lista: Candidato[]) => {
      if (incluirVistas || lista.length === 0) return lista;
      const vistas = await urlsNoHistorico(
        user.id,
        lista.map((item) => item.url).filter(Boolean),
      );
      return lista.filter((item) => {
        if (item.semSite || !item.url) return true;
        return !vistas.has(canonicalStoreUrl(item.url));
      });
    };
    let coleta = vazioColeta;
    let avancou = false;
    let estourouPrazo = false;
    for (const cidadeAlvo of cidadesVarredura) {
      if (Date.now() - inicio > prazoMs) {
        estourouPrazo = true;
        break;
      }
      const restante = prazoMs - (Date.now() - inicio);
      const lote = await comPrazo(
        coletar(cidadeAlvo, nicho, indiceBusca, Math.min(12000, restante)),
        Math.min(9000, Math.max(4000, restante)),
        vazioColeta,
      );
      if (lote === vazioColeta && restante < 12000) estourouPrazo = true;
      const juntas = unirCandidatos([], [...coleta.candidatos, ...lote.candidatos], alvo);
      coleta = {
        candidatos: juntas,
        mapaIndisponivel: coleta.mapaIndisponivel && lote.mapaIndisponivel,
        temApp: coleta.temApp || lote.temApp,
        temMapa: coleta.temMapa || lote.temMapa,
        temPlaces: coleta.temPlaces || lote.temPlaces,
      };
      if (!consultaNacional) break;
      if (coleta.candidatos.length >= 60) break;
    }
    let candidatos = coleta.candidatos;
    let novas = await soNovas(candidatos);
    while (
      metaBusca.fonteUsada !== "overpass" &&
      (incluirVistas ? candidatos.length : novas.length) < 24 &&
      indiceBusca < 1 &&
      Date.now() - inicio < prazoMs - 3500
    ) {
      const extra = await comPrazo(
        coletar(cidadeBusca, nicho, indiceBusca + 1, 8000),
        16000,
        vazioColeta,
      );
      if (extra === vazioColeta) {
        estourouPrazo = true;
        break;
      }
      indiceBusca += 1;
      avancou = true;
      const juntas = unirCandidatos([], [...candidatos, ...extra.candidatos], alvo);
      candidatos = juntas;
      novas = await soNovas(juntas);
      coleta = {
        candidatos: juntas,
        mapaIndisponivel: coleta.mapaIndisponivel && extra.mapaIndisponivel,
        temApp: coleta.temApp || extra.temApp,
        temMapa: coleta.temMapa || extra.temMapa,
        temPlaces: coleta.temPlaces || extra.temPlaces,
      };
    }
    if (
      metaBusca.fonteUsada !== "overpass" &&
      !consultaNacional &&
      candidatos.length < 5 &&
      Date.now() - inicio < prazoMs - 4000
    ) {
      const uf = String(body.estado || inferirEstado(cidadeBusca) || "")
        .trim()
        .toUpperCase();
      const extras = CIDADES_BRASIL.filter(
        (item) => item.uf === uf && foldLocal(item.nome) !== foldLocal(cidadeBusca),
      ).slice(0, 3);
      for (const extraCidade of extras) {
        if (candidatos.length >= 5 || Date.now() - inicio > prazoMs - 3500) break;
        const extra = await comPrazo(
          coletar(extraCidade.nome, nicho, indiceBusca, 3000),
          3500,
          vazioColeta,
        );
        if (extra === vazioColeta) continue;
        candidatos = unirCandidatos([], [...candidatos, ...extra.candidatos], alvo);
        avancou = true;
      }
      novas = await soNovas(candidatos);
    }
    const filtrados = incluirVistas ? candidatos : novas;
    if (filtrados.length === 0) {
      const totalVazio = await contarLeadsHunterDb();
      return NextResponse.json({
        ok: true,
        lojas: [],
        novasSalvas: 0,
        totalBanco: totalVazio.total,
        saveError: totalVazio.warning || null,
        brutosOsm: metaBusca.totalBruto,
        filtradas: 0,
        jaExistiam: 0,
        error: VAZIO_AO_VIVO,
        diagnostico: metaBusca.erroExterno
          ? metaBusca.erroExterno
          : estourouPrazo
            ? "A busca ao vivo estourou o tempo. Tente de novo ou informe uma cidade."
            : VAZIO_AO_VIVO,
        oportunidades: [],
        results: [],
        leads: [],
        rodada: indiceBusca,
        nacional: false,
        paginacao: null,
        kpis: {
          lojasEncontradas: 0,
          economiaTotalMes: 0,
          ticketMedioEconomia: 0,
          plataformas: 0,
          pais: paisMeta.code,
          paisLabel: paisMeta.label,
        },
        debug_info: {
          fonte: coleta.temApp ? "web_search" : "overpass",
          total_bruto: candidatos.length,
          filtradas_historico: Math.max(0, candidatos.length - novas.length),
        },
        meta: {
          ...metaBusca,
          totalBruto: Math.max(metaBusca.totalBruto, candidatos.length),
        },
      });
    }

    const loaded = await loadAffiliateGeminiKey(user.id);
    const frases = loaded.ok && Date.now() - inicio < 6500
      ? await frasesComerciais({
          apiKey: loaded.key,
          pais: paisMeta.code,
          lojas: filtrados.slice(0, 15).map((loja) => ({
            nome: loja.nome,
            plataforma: loja.plataforma,
            cidade: loja.cidade,
            url: loja.url,
          })),
        })
      : new Map<string, string>();

    const oportunidades: OportunidadeConcorrencia[] = filtrados.map((loja) => {
      const digitos = loja.telefone.replace(/\D/g, "");
      const telefone =
        digitos && !digitos.startsWith(paisMeta.ddi) && digitos.length <= 13
          ? `${paisMeta.ddi}${digitos}`
          : digitos;
      const osmSemSite = /openstreetmap\.org/i.test(loja.url);
      const detectada = osmSemSite
        ? "OpenStreetMap / Google Maps (Sem Site Próprio)"
        : loja.semSite
          ? "Sem site"
          : detectarPlataformaUrl(loja.url);
      const semSite = osmSemSite || detectada === "Sem site";
      const nomePlataforma = osmSemSite
        ? "OpenStreetMap / Google Maps (Sem Site Próprio)"
        : semSite
          ? "Sem site"
          : detectada || loja.plataforma;
      return {
        nome: loja.nome,
        cidade: loja.cidade,
        cidadeUF: loja.endereco ? `${loja.cidade} · ${loja.endereco}` : loja.cidade,
        pais: paisMeta.code,
        concorrenteNome: nomePlataforma,
        plataformaDetectada: nomePlataforma,
        nicho: loja.nicho || nicho,
        semSite,
        concorrenteUrl: osmSemSite
          ? loja.url
          : semSite
            ? ""
            : normalizarUrlConcorrente(loja.url, loja.nome, loja.cidade, nomePlataforma),
        telefoneWhatsapp: telefone,
        economiaEstimadaMes: valorEconomiaHunter({
          concorrenteUrl: semSite ? "" : loja.url,
          concorrenteNome: nomePlataforma,
          plataformaDetectada: nomePlataforma,
          semSite,
        }),
        motivoOportunidade:
          frases.get(loja.url) ||
          (semSite
            ? "Comércio sem site próprio. A vitrine 4K da MYNEWSTORE entra no lugar do cardápio improvisado."
            : analiseTemplate(nomePlataforma, paisMeta.code)),
        chanceMigracao: 55,
      };
    }).map((item) => ({
      ...item,
      chanceMigracao: chanceMigracaoLead(item),
      economiaEstimadaMes: valorEconomiaHunter(item),
    }));

    const comContato = oportunidades;
    const oportunidadesValidadas = (
      metaBusca.fonteUsada === "overpass"
        ? comContato
        : await enriquecerOportunidadesHunter(comContato)
    ).sort(
      (a, b) => {
        const nichoScore = (item: OportunidadeConcorrencia) => {
          const blob = `${item.nome} ${item.plataformaDetectada || ""}`.toLowerCase();
          const n = nicho.toLowerCase();
          if (/pizza/.test(n) && /pizza/.test(blob)) return 2;
          if (/hambur|burger/.test(n) && /hambur|burger/.test(blob)) return 2;
          return 1;
        };
        const prio = prioridadeLeadHunter(b) - prioridadeLeadHunter(a);
        if (prio) return prio;
        return nichoScore(b) - nichoScore(a);
      },
    );

    const salvoDb = await salvarLeadsHunterDb({
      nicho,
      items: oportunidadesValidadas,
    });
    if (salvoDb.saveError || salvoDb.warning) {
      console.error("[Modo Hunter Error]", "hunter_leads_db", salvoDb.saveError || salvoDb.warning);
    }
    const totalDb = await contarLeadsHunterDb();
    if (salvoDb.saveError) {
      return NextResponse.json({
        ok: false,
        saveError: salvoDb.saveError,
        lojas: oportunidadesValidadas,
        novasSalvas: 0,
        totalBanco: totalDb.total,
        brutosOsm: metaBusca.totalBruto,
        filtradas: salvoDb.filtradas,
        jaExistiam: salvoDb.jaExistiam,
        oportunidades: oportunidadesValidadas,
        results: oportunidadesValidadas,
        leads: oportunidadesValidadas,
        diagnostico: salvoDb.saveError,
        error: salvoDb.saveError,
      });
    }
    const gravarHistorico = () => {
      void publicarLojasHunter({
        userId: user.id,
        nicho,
        cidade: cidadeBusca,
        pais: paisMeta.code,
        items: oportunidadesValidadas,
        somenteIneditas: true,
      }).then((published) => {
        if (published.warning) {
          console.error("[Modo Hunter Error]", "historico", published.warning);
        }
      });
    };
    try {
      after(gravarHistorico);
    } catch {
      gravarHistorico();
    }
    return respostaHunter({
      fonte: metaBusca.fonteUsada === "overpass" ? "overpass" : "web_search",
      lista: oportunidadesValidadas,
      totalBruto: oportunidades.length,
      filtradasHistorico: 0,
      diagnostico: estourouPrazo
        ? "Parte da busca atingiu o tempo limite. Estas são as lojas já encontradas, com e sem site."
        : avancou
          ? "A primeira leva já estava no histórico. Esta resposta avançou para as próximas páginas e zonas."
          : null,
      pais: paisMeta.code,
      paisLabel: paisMeta.label,
      offset,
      admin,
      radarSalvo: 0,
      rodada: indiceBusca,
      meta: {
        ...metaBusca,
        totalBruto: Math.max(metaBusca.totalBruto, oportunidades.length),
      },
      novasSalvas: salvoDb.saved,
      totalBanco: totalDb.total,
      saveError: salvoDb.saveError || totalDb.warning || null,
      brutosOsm: metaBusca.totalBruto,
      filtradas: salvoDb.filtradas,
      jaExistiam: salvoDb.jaExistiam,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    console.error("[Modo Hunter Error]", 500, message.slice(0, 300));
    return NextResponse.json(
      {
        ok: false,
        error:
          message && !/api[_ ]?key|AIza/i.test(message)
            ? message
            : "Falha no Modo Hunter.",
        diagnostico:
          message && !/api[_ ]?key|AIza/i.test(message)
            ? message
            : "Falha no Modo Hunter.",
        oportunidades: [],
        results: [],
        leads: [],
      },
      { status: 500 },
    );
  }
}
