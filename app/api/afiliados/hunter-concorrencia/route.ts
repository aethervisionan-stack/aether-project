import { NextResponse } from "next/server";
import { assertAdminRequest } from "@/lib/saas/admin-auth";
import { loadAffiliateGeminiKey } from "@/lib/saas/gemini-affiliate-key";
import {
  buscarLojasAppsDelivery,
  plataformaDaUrlDelivery,
  type LojaDelivery,
} from "@/lib/saas/delivery-hunter";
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
import { buscarPlacesPaginado } from "@/lib/hunter/googlePlacesSearch";
import { buscarLojasRestaurantGuru } from "@/lib/hunter/restaurantGuru";
import { googlePlacesApiKey, hasGooglePlacesKey } from "@/lib/saas/radar-clientes";
import { enriquecerOportunidadesHunter } from "@/lib/hunter/validarLeads";
import { enriquecerContatosHunter } from "@/lib/hunter/enriquecerContatos";
import { ehConsultaBrasil } from "@/lib/saas/estado-loja";
import { analiseTemplate, frasesComerciais } from "@/lib/saas/hunter-analise-leve";
import { publicarLojasHunter, urlsNoHistorico } from "@/lib/saas/lojas-globais";
import { buscarConcorrentesOverpass } from "@/lib/saas/overpass-concorrencia";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";

export const runtime = "nodejs";
export const maxDuration = 60;

function adminEmails(): string[] {
  return String(process.env.HUNTER_ADMIN_EMAILS || "")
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
  "Nenhuma loja encontrada ao vivo para este filtro agora. Tente ampliar o nicho ou buscar outra cidade.";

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
    ok: true,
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
  const nomes = new Set<string>();
  const fila: Candidato[] = [
    ...mapa.map((loja) => ({
      nome: loja.nome,
      url: loja.url,
      plataforma: loja.plataforma,
      telefone: loja.telefone,
      endereco: loja.endereco,
      cidade: loja.cidade,
      semSite: Boolean(loja.semSite),
    })),
    ...delivery.map((loja) => ({
      nome: loja.nome,
      url: loja.url,
      plataforma: loja.plataforma,
      telefone: "",
      endereco: "",
      cidade: loja.cidade,
    })),
  ];
  for (const item of fila) {
    const nome = nomeChave(item.nome);
    if (nome.length < 2) continue;
    const url = canonicalStoreUrl(item.url);
    const semSite = Boolean(item.semSite) || !url || detectarPlataformaUrl(url) === "Sem site";
    if (!semSite && !aceitaPlataforma(url, item.plataforma, alvo)) continue;
    if (alvo && semSite) continue;
    const chave = semSite ? `sem:${nome}:${nomeChave(item.cidade)}` : url;
    const existente = saida.find(
      (atual) => nomeChave(atual.nome) === nome || (url && canonicalStoreUrl(atual.url) === url),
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
    if (urls.has(chave) || nomes.has(nome)) continue;
    urls.add(chave);
    nomes.add(nome);
    const plataforma = semSite
      ? "Sem site"
      : plataformaDaUrlDelivery(url) || detectarPlataformaUrl(url) || item.plataforma;
    saida.push({
      ...item,
      url: semSite ? "" : url,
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
    const { enforceHunterDailyQuota } = await import(
      "@/lib/security/partnerQuota"
    );
    const quotaBlocked = await enforceHunterDailyQuota(user.id);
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

    const admin = await isHunterAdmin(request, user.email);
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
    const cidadesVarredura = consultaNacional
      ? [cidadeBusca, "Rio de Janeiro", "Curitiba", "Belo Horizonte", "Bauru", "Campinas"]
      : [cidadeBusca];
    const inicio = Date.now();
    const prazoMs = 48000;
    const concorrenteId = String(body.concorrente || "").trim();
    const alvo =
      concorrenteId === "menudino_olaclick"
        ? {
            id: "menudino_olaclick",
            nome: "Menudino",
            hosts: ["menudino.com", "olaclick.app", "olaclick.com"] as const,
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
    const coletar = async (cidadeAlvo: string, termo: string, indice: number, esperaMs: number) => {
      const placesPromise = hasGooglePlacesKey()
        ? buscarPlacesPaginado({
            textQuery: `${termo} em ${cidadeAlvo}`,
            apiKey: googlePlacesApiKey(),
            paginas: 3,
            detalhes: true,
          })
        : Promise.resolve([]);
      const [apps, mapa, places, guru] = await Promise.allSettled([
        buscarLojasAppsDelivery(cidadeAlvo, termo, alvo?.id, indice),
        buscarConcorrentesOverpass({
          cidade: cidadeAlvo,
          pais: paisMeta.region,
          nicho: termo,
          limite: 500,
          grade: true,
          anel: indice,
          esperaMs,
        }),
        placesPromise,
        buscarLojasRestaurantGuru(cidadeAlvo, termo, 60),
      ]);
      const delivery = apps.status === "fulfilled" ? apps.value : [];
      const over =
        mapa.status === "fulfilled" ? mapa.value : { lojas: [], mapaIndisponivel: true };
      const placesLojas =
        places.status === "fulfilled"
          ? places.value.map((loja) => ({
              nome: loja.nome,
              url: loja.website,
              plataforma: loja.website ? detectarPlataformaUrl(loja.website) : "Sem site",
              telefone: loja.telefone,
              endereco: loja.endereco,
              cidade: cidadeAlvo,
              semSite: !loja.website,
            }))
          : [];
      const guruLojas =
        guru.status === "fulfilled"
          ? guru.value.map((loja) => ({
              nome: loja.nome,
              url: loja.url,
              plataforma: loja.url ? detectarPlataformaUrl(loja.url) : "Sem site",
              telefone: loja.telefone,
              endereco: loja.endereco,
              cidade: cidadeAlvo,
              semSite: !loja.url,
            }))
          : [];
      return {
        candidatos: unirCandidatos(delivery, [...placesLojas, ...guruLojas, ...over.lojas], alvo),
        mapaIndisponivel: mapa.status !== "fulfilled" || over.mapaIndisponivel,
        temApp: delivery.length > 0,
        temMapa: over.lojas.length > 0,
        temPlaces: placesLojas.length > 0,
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
        Math.min(40000, Math.max(12000, restante)),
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
      (incluirVistas ? candidatos.length : novas.length) < 50 &&
      indiceBusca < 3 &&
      Date.now() - inicio < prazoMs - 4000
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
    const filtrados = incluirVistas ? candidatos : novas;
    if (filtrados.length === 0) {
      return NextResponse.json({
        ok: true,
        error: VAZIO_AO_VIVO,
        diagnostico: estourouPrazo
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
          fonte: coleta.temPlaces ? "google_places" : coleta.temApp ? "web_search" : "overpass",
          total_bruto: candidatos.length,
          filtradas_historico: Math.max(0, candidatos.length - novas.length),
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
      const detectada = loja.semSite ? "Sem site" : detectarPlataformaUrl(loja.url);
      const semSite = detectada === "Sem site";
      const nomePlataforma = semSite ? "Sem site" : detectada || loja.plataforma;
      return {
        nome: loja.nome,
        cidade: loja.cidade,
        cidadeUF: loja.endereco ? `${loja.cidade} · ${loja.endereco}` : loja.cidade,
        pais: paisMeta.code,
        concorrenteNome: nomePlataforma,
        plataformaDetectada: nomePlataforma,
        semSite,
        concorrenteUrl: semSite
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

    const faltandoContato = oportunidades.filter(
      (item) => String(item.telefoneWhatsapp || "").replace(/\D/g, "").length < 10,
    ).length;
    const comContato =
      faltandoContato > 8
        ? await enriquecerContatosHunter(oportunidades, 24)
        : oportunidades;
    const oportunidadesValidadas = (await enriquecerOportunidadesHunter(comContato)).sort(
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

    const published = await publicarLojasHunter({
      userId: user.id,
      nicho,
      cidade: cidadeBusca,
      pais: paisMeta.code,
      items: oportunidadesValidadas,
      somenteIneditas: true,
    });
    if (published.warning) {
      console.error("[Modo Hunter Error]", "historico", published.warning);
    }
    return respostaHunter({
      fonte: coleta.temPlaces ? "google_places" : coleta.temApp ? "web_search" : "overpass",
      lista: oportunidadesValidadas,
      totalBruto: oportunidades.length,
      filtradasHistorico: published.filtradasHistorico,
      diagnostico: estourouPrazo
        ? "Parte da busca atingiu o tempo limite. Estas são as lojas já encontradas, com e sem site."
        : avancou
          ? "A primeira leva já estava no histórico. Esta resposta avançou para as próximas páginas e zonas."
          : null,
      pais: paisMeta.code,
      paisLabel: paisMeta.label,
      offset,
      admin,
      radarSalvo: published.saved,
      rodada: indiceBusca,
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
