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
  normalizarUrlConcorrente,
  type OportunidadeConcorrencia,
  resolveHunterPais,
} from "@/lib/saas/hunter-concorrencia";
import { ehConsultaBrasil } from "@/lib/saas/estado-loja";
import { analiseTemplate, frasesComerciais } from "@/lib/saas/hunter-analise-leve";
import {
  leadsPorPlataforma,
  lojaParaOportunidade,
  paginarLojasBrasil,
  publicarLojasHunter,
  urlsNoHistorico,
  type PaginacaoLojas,
} from "@/lib/saas/lojas-globais";
import { completarNichoSePouco } from "@/lib/saas/scan-nacional";
import { buscarConcorrentesOverpass, type EstabelecimentoOverpass } from "@/lib/saas/overpass-concorrencia";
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
};

function nomeChave(nome: string): string {
  return nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

const VAZIO_FILTRO =
  "Nenhum estabelecimento encontrado neste filtro agora. Tente buscar sem restringir o nicho ou clique em Scan Rápido.";

const AVISO_RADAR =
  "A busca ao vivo foi substituída pelo Radar Global. Estes leads continuam válidos para abordagem.";

type FonteHunter = "overpass" | "web_search" | "radar_global";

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
  paginacao?: PaginacaoLojas | null;
  nacional?: boolean;
  rodada?: number;
}) {
  const economia = opts.lista.reduce((total, item) => total + item.economiaEstimadaMes, 0);
  const encontradas = opts.paginacao?.total ?? opts.lista.length;
  const source =
    opts.fonte === "web_search"
      ? "delivery"
      : opts.fonte === "radar_global"
        ? "radar_global"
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
    nacional: Boolean(opts.nacional),
    paginacao: opts.paginacao || null,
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
  mapa: EstabelecimentoOverpass[],
  alvo: { id: string; nome: string; hosts: readonly string[] } | undefined,
): Candidato[] {
  const saida: Candidato[] = [];
  const urls = new Set<string>();
  const nomes = new Set<string>();
  const fila: Candidato[] = [
    ...delivery.map((loja) => ({
      nome: loja.nome,
      url: loja.url,
      plataforma: loja.plataforma,
      telefone: "",
      endereco: "",
      cidade: loja.cidade,
    })),
    ...mapa.map((loja) => ({
      nome: loja.nome,
      url: loja.url,
      plataforma: loja.plataforma,
      telefone: loja.telefone,
      endereco: loja.endereco,
      cidade: loja.cidade,
    })),
  ];
  for (const item of fila) {
    const url = canonicalStoreUrl(item.url);
    const nome = nomeChave(item.nome);
    if (!url || nome.length < 2) continue;
    if (!aceitaPlataforma(url, item.plataforma, alvo)) continue;
    if (urls.has(url) || nomes.has(nome)) continue;
    urls.add(url);
    nomes.add(nome);
    saida.push({
      ...item,
      url,
      plataforma: plataformaDaUrlDelivery(url) || item.plataforma,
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
    const alvoNacional = CONCORRENTES.find((item) => item.id === String(body.concorrente || "").trim());
    if (ehConsultaBrasil(cidadeInformada, paisMeta.code)) {
      const paginaPedida = Math.max(1, Number(body.pagina) || 1);
      const estado = String(body.estado || "");
      const consultar = () =>
        paginarLojasBrasil({
          pagina: paginaPedida,
          nicho,
          plataforma: alvoNacional?.nome || "",
          hosts: alvoNacional ? [...alvoNacional.hosts] : [],
          estado,
        });
      let catalogo = await consultar();
      let avisoVarredura: string | null = null;
      if (paginaPedida === 1 && catalogo.paginacao.total < 20) {
        avisoVarredura = await completarNichoSePouco(nicho);
        catalogo = await consultar();
      }
      const lista = catalogo.lojas.map((loja) => lojaParaOportunidade(loja, paisMeta.code));
      const diagnostico = [avisoVarredura, catalogo.warning].filter(Boolean).join(" ") || null;
      if (lista.length === 0) {
        return NextResponse.json({
          error: diagnostico || VAZIO_FILTRO,
          diagnostico: diagnostico || VAZIO_FILTRO,
          nacional: true,
          paginacao: catalogo.paginacao,
          debug_info: { fonte: "radar_global", total_bruto: catalogo.paginacao.total, filtradas_historico: 0 },
        });
      }
      return respostaHunter({
        fonte: "radar_global",
        lista,
        totalBruto: catalogo.paginacao.total,
        filtradasHistorico: 0,
        diagnostico,
        pais: paisMeta.code,
        paisLabel: paisMeta.label,
        offset: 0,
        admin,
        radarSalvo: 0,
        paginacao: catalogo.paginacao,
        nacional: true,
      });
    }
    const cidadeBusca =
      String(body.cidade || "").trim() ||
      (paisMeta.code === "ES"
        ? "Madrid"
        : paisMeta.code === "PT"
          ? "Lisboa"
          : paisMeta.code === "MX"
            ? "Cidade do México"
            : paisMeta.code === "US"
              ? "Miami"
              : "São Paulo");
    const inicio = Date.now();
    const alvo = CONCORRENTES.find((item) => item.id === String(body.concorrente || "").trim());
    const incluirVistas = Boolean(body.incluirVistas);
    let indiceBusca = Math.max(0, Math.round(Number(body.rodada) || 0));
    const coletar = async (termo: string, indice: number, esperaMs: number) => {
      const [apps, mapa] = await Promise.allSettled([
        buscarLojasAppsDelivery(cidadeBusca, termo, alvo?.id, indice),
        buscarConcorrentesOverpass({
          cidade: cidadeBusca,
          pais: paisMeta.region,
          nicho: termo,
          limite: 500,
          grade: true,
          anel: indice,
          esperaMs,
        }),
      ]);
      const delivery = apps.status === "fulfilled" ? apps.value : [];
      const over =
        mapa.status === "fulfilled" ? mapa.value : { lojas: [], mapaIndisponivel: true };
      return {
        candidatos: unirCandidatos(delivery, over.lojas, alvo),
        mapaIndisponivel: mapa.status !== "fulfilled" || over.mapaIndisponivel,
        temApp: delivery.length > 0,
        temMapa: over.lojas.length > 0,
      };
    };
    const soNovas = async (lista: Candidato[]) => {
      if (incluirVistas || lista.length === 0) return lista;
      const vistas = await urlsNoHistorico(user.id, lista.map((item) => item.url));
      return lista.filter((item) => !vistas.has(canonicalStoreUrl(item.url)));
    };
    let coleta = await coletar(nicho, indiceBusca, 4200);
    let avancou = false;
    let candidatos = coleta.candidatos;
    let novas = await soNovas(candidatos);
    if (!incluirVistas && novas.length < 20 && Date.now() - inicio < 5200) {
      const extra = await coletar(nicho, indiceBusca + 1, 2800);
      indiceBusca += 1;
      avancou = true;
      const juntas = unirCandidatos(
        [...candidatos, ...extra.candidatos].map((item) => ({
          nome: item.nome,
          url: item.url,
          plataforma: item.plataforma,
          telefone: item.telefone,
          endereco: item.endereco,
          cidade: item.cidade,
          nicho,
        })),
        [],
        alvo,
      );
      candidatos = juntas;
      novas = await soNovas(juntas);
      coleta = {
        candidatos: juntas,
        mapaIndisponivel: coleta.mapaIndisponivel && extra.mapaIndisponivel,
        temApp: coleta.temApp || extra.temApp,
        temMapa: coleta.temMapa || extra.temMapa,
      };
    }
    if (candidatos.length === 0 && incluirVistas) {
      const reserva = await leadsPorPlataforma({
        userId: user.id,
        nicho,
        cidade: cidadeBusca,
        pais: paisMeta.code,
        plataforma: alvo?.id || "",
      });
      if (reserva.lojas.length > 0) {
        return respostaHunter({
          fonte: "radar_global",
          lista: reserva.lojas,
          totalBruto: reserva.totalBruto,
          filtradasHistorico: reserva.filtradasHistorico,
          diagnostico: AVISO_RADAR,
          pais: paisMeta.code,
          paisLabel: paisMeta.label,
          offset,
          admin,
          radarSalvo: 0,
          rodada: indiceBusca,
        });
      }
    }
    const filtrados = incluirVistas ? candidatos : novas;
    if (filtrados.length === 0) {
      return NextResponse.json({
        error: VAZIO_FILTRO,
        diagnostico: avancou
          ? "As páginas desta leva já estavam no seu histórico. Caçar de novo abre as próximas."
          : VAZIO_FILTRO,
        rodada: indiceBusca,
        debug_info: {
          fonte: coleta.temApp ? "web_search" : "overpass",
          total_bruto: candidatos.length,
          filtradas_historico: candidatos.length,
        },
      }, { status: 200 });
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
      return {
        nome: loja.nome,
        cidade: loja.cidade,
        cidadeUF: loja.endereco ? `${loja.cidade} · ${loja.endereco}` : loja.cidade,
        pais: paisMeta.code,
        concorrenteNome: loja.plataforma,
        concorrenteUrl: normalizarUrlConcorrente(
          loja.url,
          loja.nome,
          loja.cidade,
          loja.plataforma,
        ),
        telefoneWhatsapp: telefone,
        economiaEstimadaMes: 1200,
        motivoOportunidade:
          frases.get(loja.url) || analiseTemplate(loja.plataforma, paisMeta.code),
      };
    });

    const published = await publicarLojasHunter({
      userId: user.id,
      nicho,
      cidade: cidadeBusca,
      pais: paisMeta.code,
      items: oportunidades,
      somenteIneditas: !incluirVistas,
    });
    if (published.warning) {
      console.error("[Modo Hunter Error]", "radar", published.warning);
    }
    if (published.lojas.length === 0) {
      return NextResponse.json({
        error: VAZIO_FILTRO,
        diagnostico: "As páginas desta leva já estavam no seu histórico. Caçar de novo abre as próximas.",
        rodada: indiceBusca,
        debug_info: {
          fonte: coleta.temApp ? "web_search" : "overpass",
          total_bruto: published.totalBruto,
          filtradas_historico: published.filtradasHistorico,
        },
      });
    }
    const lista = published.lojas;
    const repetidas = lista.some((item) => item.jaExibida);
    return respostaHunter({
      fonte: coleta.temApp ? "web_search" : "overpass",
      lista,
      totalBruto: published.totalBruto,
      filtradasHistorico: published.filtradasHistorico,
      diagnostico: repetidas
        ? "O lote inclui lojas que você já viu, marcadas como Já exibida antes."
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
        error:
          message && !/api[_ ]?key|AIza/i.test(message)
            ? message
            : "Falha no Modo Hunter.",
      },
      { status: 500 },
    );
  }
}
