import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";
import { checkRateLimit, enforceIpRateLimit } from "@/lib/rate-limit";
import { normalizeWhatsappDigits } from "@/lib/saas/access-code";
import { readPainelSessionFromCookies } from "@/lib/saas/painel-session";
import { listSiteOrdersBySiteId, type SiteOrder } from "@/lib/saas/site-orders";
import { listSiteAppointments } from "@/lib/saas/appointments";
import { buildStorePerformance, type OpenSession } from "@/lib/saas/store-performance";
import { formatRolloverHour, operationalDayKey } from "@/lib/metrics-date-bounds";
import { officialCustomerStoreUrl } from "@/lib/saas/storefront-public";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { createSupabaseServerClient } from "@/lib/saas/supabase-server";
import { withContentDefaults, type ConteudoSite, type EstiloSite } from "@/lib/saas/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

const PLACEHOLDER_KEY = "COLE_AQUI_SUA_GEMINI_API_KEY";
const MODEL = "gemini-2.5-flash";
const MODEL_FALLBACK = "gemini-3.5-flash-lite";

type ChatTurn = { role?: string; content?: string };

function isPlaceholderKey(key: string | undefined): boolean {
  if (!key) return true;
  const upper = key.trim().toUpperCase();
  if (!upper || upper === PLACEHOLDER_KEY || upper.startsWith("COLE_AQUI")) {
    return true;
  }
  return (
    upper.includes("YOUR_") ||
    upper.includes("REPLACE") ||
    upper.includes("SUA_CHAVE")
  );
}

function money(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(Number.isFinite(value) ? value : 0);
}

function confirmed(order: SiteOrder): boolean {
  return order.pagamento_confirmado === true || order.status === "paid";
}

const TZ = "America/Sao_Paulo";

type LiveSnapshot = {
  consultadoEm: string;
  fuso: typeof TZ;
  loja: {
    nome: string;
    status: "aberta" | "fechada";
    linkOficial: string;
    pixConfigurado: boolean;
    chavePix: string;
    stripeConnectEnabled: boolean;
    recebimento: string;
    horarioViradaCaixa: string;
  };
  hoje: {
    pedidosPagos: number;
    faturamentoBruto: number;
    faturamentoBrutoFormatado: string;
  };
  mes: {
    pedidosPagos: number;
    faturamentoBruto: number;
    faturamentoBrutoFormatado: string;
    ticketMedio: number;
    ticketMedioFormatado: string;
  };
  economiaEstimadaApps: {
    percentual: 27;
    valor: number;
    valorFormatado: string;
    explicacao: string;
  };
  operacao: { novo: number; em_preparo: number; em_entrega: number };
  itensMaisVendidos: { nome: string; quantidade: number }[];
  clientesRecentes: { nome: string; telefone: string; ultimoPedidoEm: string }[];
  clientesSumidos: {
    nome: string;
    telefone: string;
    ultimoPedidoEm: string;
    diasSemPedir: number;
  }[];
  desempenho: ReturnType<typeof desempenhoAoVivo>;
};

function dayNumber(key: string): number {
  const [year, month, day] = key.split("-").map(Number);
  if (!year || !month || !day) return 0;
  return Date.UTC(year, month - 1, day) / 86_400_000;
}

function operationBucket(
  order: SiteOrder,
): "novo" | "em_preparo" | "em_entrega" | "concluido" | "fora" {
  if (!confirmed(order)) return "fora";
  const fs = String(order.fulfillment_status || order.fila_status || "").toLowerCase();
  const fila = String(order.fila_status || "").toLowerCase();
  if (
    ["delivered", "concluido", "concluidos", "done"].includes(fs) ||
    ["delivered", "concluido", "concluidos", "done"].includes(fila)
  ) {
    return "concluido";
  }
  if (["preparing", "em_preparo", "preparo"].includes(fs)) return "em_preparo";
  if (
    [
      "out_for_delivery",
      "uber_dispatched",
      "em_entrega",
      "awaiting_own_delivery",
      "retirada",
      "ready",
      "em_rota",
    ].includes(fs)
  ) {
    return "em_entrega";
  }
  return "novo";
}

function desempenhoAoVivo(report: ReturnType<typeof buildStorePerformance>) {
  const slim = (id: "hoje" | "7d" | "30d" | "semana" | "mes" | "ano") => {
    const { dias, ...rest } = report.periodos[id];
    return rest;
  };
  return {
    hoje: slim("hoje"),
    dias7: slim("7d"),
    dias30: slim("30d"),
    semana: slim("semana"),
    mes: slim("mes"),
    ano: slim("ano"),
    diaSemanaCampeao: report.diaSemanaCampeao,
    diaCampeao: report.diaCampeao,
    produtosMaisVendidos: report.produtosMaisVendidos,
    diasDoAno: report.periodos.ano.dias
      .filter(
        (day) =>
          day.pedidos > 0 ||
          day.agendamentos > 0 ||
          day.estornosQtd > 0 ||
          day.horasAbertasMs > 0 ||
          day.faturamentoBruto > 0,
      )
      .map((day) => ({
        data: day.data,
        diaSemana: day.diaSemana,
        faturamentoBrutoFormatado: money(day.faturamentoBruto),
        liquidoFormatado: money(day.liquido),
        pedidos: day.pedidos,
        agendamentos: day.agendamentos,
        estornosQtd: day.estornosQtd,
        estornosFormatado: money(day.estornosValor),
        horasAbertasTexto: day.horasAbertasTexto,
        lucroAppsFormatado: money(roundMoney(day.liquido * 0.27)),
        campeao: day.campeao,
      })),
  };
}

function buildLiveSnapshot(
  nome: string,
  link: string,
  aberta: boolean,
  chavePix: string,
  stripeOn: boolean,
  recebimento: string,
  orders: SiteOrder[],
  sessions: OpenSession[],
  appointments: { status?: string; total?: number; dateIso?: string; createdAt: string }[],
  rolloverHour = 0,
): LiveSnapshot {
  const nowIso = new Date().toISOString();
  const today = operationalDayKey(new Date(nowIso), rolloverHour);
  const paid = orders.filter(confirmed);
  const operacao = { novo: 0, em_preparo: 0, em_entrega: 0 };
  const itens = new Map<string, number>();
  const clientes = new Map<
    string,
    { nome: string; telefone: string; ultimo: string }
  >();

  for (const order of orders) {
    const bucket = operationBucket(order);
    if (bucket === "novo" || bucket === "em_preparo" || bucket === "em_entrega") {
      operacao[bucket] += 1;
    }
  }

  for (const order of paid) {
    const when = order.paidAt || order.createdAt;
    for (const item of order.items || []) {
      const nomeItem = String(item.nome || "").trim();
      if (!nomeItem) continue;
      itens.set(nomeItem, (itens.get(nomeItem) || 0) + (Number(item.qty) || 0));
    }
    const telefone = String(order.whatsapp || "").replace(/\D+/g, "");
    const nomeCliente = String(order.customerName || "").trim() || "cliente";
    const id = telefone.length >= 8 ? telefone : nomeCliente.toLowerCase();
    const prev = clientes.get(id);
    if (!prev || when > prev.ultimo) {
      clientes.set(id, { nome: nomeCliente, telefone, ultimo: when });
    }
  }

  const todayNumber = dayNumber(today);
  const ranked = [...clientes.values()].sort((a, b) => b.ultimo.localeCompare(a.ultimo));
  const clientesRecentes = ranked.slice(0, 5).map((row) => ({
    nome: row.nome,
    telefone: row.telefone,
    ultimoPedidoEm: row.ultimo,
  }));
  const clientesSumidos = ranked
    .filter((row) => {
      const key = operationalDayKey(new Date(row.ultimo), rolloverHour);
      return row.telefone.length >= 8 && todayNumber - dayNumber(key) >= 14;
    })
    .slice(0, 8)
    .map((row) => ({
      nome: row.nome,
      telefone: row.telefone,
      ultimoPedidoEm: row.ultimo,
      diasSemPedir: todayNumber - dayNumber(operationalDayKey(new Date(row.ultimo), rolloverHour)),
    }));
  const report = buildStorePerformance({
    orders,
    appointments,
    sessions,
    now: new Date(nowIso),
    rolloverHour,
  });
  const desempenho = desempenhoAoVivo(report);
  const hojePeriodo = report.periodos.hoje;
  const mesPeriodo = report.periodos.mes;

  return {
    consultadoEm: nowIso,
    fuso: TZ,
    loja: {
      nome,
      status: aberta ? "aberta" : "fechada",
      linkOficial: link,
      pixConfigurado: Boolean(chavePix),
      chavePix,
      stripeConnectEnabled: stripeOn,
      recebimento,
      horarioViradaCaixa: formatRolloverHour(rolloverHour),
    },
    hoje: {
      pedidosPagos: hojePeriodo.pedidos,
      faturamentoBruto: hojePeriodo.faturamentoBruto,
      faturamentoBrutoFormatado: hojePeriodo.faturamentoBrutoFormatado,
    },
    mes: {
      pedidosPagos: mesPeriodo.pedidos,
      faturamentoBruto: mesPeriodo.faturamentoBruto,
      faturamentoBrutoFormatado: mesPeriodo.faturamentoBrutoFormatado,
      ticketMedio: mesPeriodo.ticketMedio,
      ticketMedioFormatado: mesPeriodo.ticketMedioFormatado,
    },
    economiaEstimadaApps: {
      percentual: 27,
      valor: mesPeriodo.lucroExtraSalvo,
      valorFormatado: mesPeriodo.lucroExtraSalvoFormatado,
      explicacao:
        "Estimativa de 27% sobre o líquido do mês, depois dos estornos. Não é uma venda extra.",
    },
    operacao,
    itensMaisVendidos: desempenho.produtosMaisVendidos.length
      ? desempenho.produtosMaisVendidos
      : [...itens.entries()]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([nomeItem, quantidade]) => ({ nome: nomeItem, quantidade })),
    clientesRecentes,
    clientesSumidos,
    desempenho,
  };
}

function roundMoney(value: number): number {
  return Math.round((Number.isFinite(value) ? value : 0) * 100) / 100;
}

function localReply(question: string, live: LiveSnapshot): string {
  const q = question.toLowerCase();
  const loja = live.loja;
  if (q.includes("whatsapp") || q.includes("texto") || q.includes("mensagem")) {
    const porta = loja.status === "aberta" ? "está aberta" : "está fechada agora";
    return `Oi! A ${loja.nome} ${porta} e o pedido sai sem taxa de aplicativo. Cardápio aqui: ${loja.linkOficial || "no nosso site"}. Chama que a gente separa agora.`;
  }
  if (q.includes("voz") || q.includes("cozinha") || q.includes("sirene")) {
    return `Deixe esta tela aberta no balcão. Com a loja ${loja.status}, a sirene toca quando o pagamento confirma e a voz lê o pedido. Agora há ${live.operacao.novo} pedido(s) novo(s), ${live.operacao.em_preparo} em preparo e ${live.operacao.em_entrega} em entrega.`;
  }
  if (
    q.includes("desempenho") ||
    q.includes("métrica") ||
    q.includes("metrica") ||
    q.includes("faturamento")
  ) {
    const d = live.desempenho;
    return `Hoje a ${loja.nome} faturou ${d.hoje.faturamentoBrutoFormatado}, com ${d.hoje.pedidos} pedido(s) e ${d.hoje.horasAbertasTexto} aberta. Em 7 dias: ${d.dias7.faturamentoBrutoFormatado}. Em 30 dias: ${d.dias30.faturamentoBrutoFormatado}. No ano: ${d.ano.faturamentoBrutoFormatado}. Estornos do mês: ${d.mes.estornosQtd}, ${d.mes.estornosFormatado}. O dia da semana que mais fatura é ${d.diaSemanaCampeao.dia}. A virada do caixa é ${loja.horarioViradaCaixa}.`;
  }
  if (q.includes("dia da semana") || q.includes("mais vendo") || q.includes("campe")) {
    const campeao = live.desempenho.diaSemanaCampeao;
    const dia = live.desempenho.diaCampeao;
    return `O dia da semana em que a ${loja.nome} mais fatura neste ano é ${campeao.dia}, com ${campeao.faturamentoFormatado}. O dia campeão foi ${dia.data ? `${dia.data.split("-").reverse().join("/")} (${dia.diaSemana})` : "ainda sem um dia com venda"}, somando ${dia.faturamentoFormatado}.`;
  }
  if (q.includes("estorn") || q.includes("cancel")) {
    const mes = live.desempenho.mes;
    return `Neste mês a ${loja.nome} teve ${mes.estornosQtd} estorno(s) ou cancelamento(s), no valor de ${mes.estornosFormatado}. O líquido do mês fica ${mes.liquidoFormatado}.`;
  }
  if (q.includes("hora") && (q.includes("abert") || q.includes("aberto") || q.includes("semana"))) {
    return `Nesta semana a ${loja.nome} ficou aberta ${live.desempenho.semana.horasAbertasTexto}. Hoje: ${live.desempenho.hoje.horasAbertasTexto}. No mês: ${live.desempenho.mes.horasAbertasTexto}.`;
  }
  if (q.includes("app") || q.includes("recompra") || q.includes("puxar") || q.includes("convencer")) {
    const sumidos = live.clientesSumidos.length;
    return `No mês a ${loja.nome} confirmou ${money(live.mes.faturamentoBruto)}. A estimativa de 27% que ficaria nos aplicativos é ${live.economiaEstimadaApps.valorFormatado}. ${sumidos > 0 ? `Há ${sumidos} cliente(s) sem pedir há 14 dias ou mais: chame no WhatsApp com o link ${loja.linkOficial || "da loja"}.` : `Manda o link ${loja.linkOficial || "da loja"} no WhatsApp de quem já pediu.`}`;
  }
  if (q.includes("receb") || q.includes("stripe") || q.includes("pix") || q.includes("cartão") || q.includes("cartao")) {
    return loja.recebimento;
  }
  const zero = live.hoje.faturamentoBruto <= 0;
  const acao = zero
    ? ` Ainda é ${live.hoje.faturamentoBrutoFormatado} hoje. Manda agora no WhatsApp o link ${loja.linkOficial || "da loja"} para o primeiro pedido.`
    : "";
  return `Hoje a ${loja.nome} fechou ${live.hoje.pedidosPagos} pedido(s) confirmado(s), somando ${live.hoje.faturamentoBrutoFormatado}. No mês: ${live.mes.faturamentoBrutoFormatado}, ticket médio ${live.mes.ticketMedioFormatado}. A estimativa de 27% dos apps é ${live.economiaEstimadaApps.valorFormatado}.${acao} ${loja.recebimento}`;
}

function systemPrompt(live: LiveSnapshot, voiceMode = false): string {
  const voice = voiceMode
    ? "\nEsta fala é uma ligação ao vivo. Responda em tom de conversa falada: frases curtas, humanas e diretas, indo ao ponto com os números reais da loja. Não use listas, markdown, asteriscos, hashtags nem cole um link cru. Se precisar do site, diga o link da loja.\n"
    : "";
  return `Você é o gerente comercial da loja "${live.loja.nome}". Fale em português do Brasil, curto, direto e amigável, como quem está no balcão. No máximo 6 frases.
${voice}

Responda exclusivamente com base nos números de DADOS_REAIS_AO_VIVO. Nunca invente ou estime vendas que não estejam nos registros. Se o faturamento de hoje ainda for R$ 0,00, informe R$ 0,00 com transparência e sugira uma ação prática imediata para gerar os primeiros pedidos agora.

O campo economiaEstimadaApps já é a conta de 27% sobre o faturamento do mês. Cite esse valor como estimativa, sem criar outro percentual.

Se pedirem texto de WhatsApp, entregue a mensagem pronta com o link oficial e o status aberta/fechada.
Se pedirem a cozinha ou a voz, use os números de operacao.
Se pedirem recompra, use clientesSumidos e clientesRecentes, sem inventar nome ou telefone.
Se pedirem recebimento, use somente loja.recebimento, loja.pixConfigurado e loja.stripeConnectEnabled.
Se perguntarem qual dia da semana mais vende, use desempenho.diaSemanaCampeao e desempenho.diaCampeao.
Se perguntarem estornos ou cancelamentos, use desempenho.mes.estornosQtd, estornosFormatado e liquidoFormatado.
Se perguntarem horas abertas, use desempenho.hoje, desempenho.semana, desempenho.dias7, desempenho.mes e desempenho.ano, no campo horasAbertasTexto.
Faturamento, estornos, líquido, ticket, lucro de 27% e horasAbertasTexto de hoje, 7 dias, 30 dias, mês e ano estão em desempenho.hoje, desempenho.dias7, desempenho.dias30, desempenho.mes e desempenho.ano. São os mesmos números da aba Desempenho e Métricas.
Se perguntarem um dia específico, use desempenho.diasDoAno com a data pedida. Se a data não estiver na lista, diga que não há movimento registrado nesse dia. Não invente o valor.
O dia operacional começa em loja.horarioViradaCaixa no fuso America/Sao_Paulo. Vendas, estornos e horas abertas antes desse horário pertencem ao caixa do dia anterior.

DADOS_REAIS_AO_VIVO:
${JSON.stringify(live)}`;
}

const AUDIO_MIMES = new Set([
  "audio/webm",
  "audio/mp4",
  "audio/mpeg",
  "audio/wav",
  "audio/ogg",
  "audio/aac",
  "audio/flac",
]);

function canonicalAudioMime(raw: string): string | null {
  const base = raw.toLowerCase().split(";")[0]?.trim() || "";
  if (base === "audio/mp3") return "audio/mpeg";
  if (base === "audio/wave" || base === "audio/x-wav") return "audio/wav";
  return AUDIO_MIMES.has(base) ? base : null;
}

function readAudioPayload(
  raw: unknown,
  mimeRaw: unknown,
): { data: string; mime: string } | { invalid: true } | null {
  const source = String(raw || "").trim();
  if (!source) return null;
  const comma = source.indexOf(",");
  const data = (comma >= 0 ? source.slice(comma + 1) : source).replace(/\s/g, "");
  const mime = canonicalAudioMime(String(mimeRaw || "audio/webm"));
  if (!mime || data.length < 32 || data.length > 2_800_000) return { invalid: true };
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(data)) return { invalid: true };
  return { data, mime };
}

function parseSpokenAnswer(raw: string): { transcript: string; reply: string } {
  const trimmed = raw.trim();
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start >= 0 && end > start) {
    try {
      const parsed = JSON.parse(trimmed.slice(start, end + 1)) as {
        transcricao?: unknown;
        transcript?: unknown;
        resposta?: unknown;
        reply?: unknown;
      };
      const transcript = String(parsed.transcricao || parsed.transcript || "").trim();
      const reply = String(parsed.resposta || parsed.reply || "").trim();
      if (reply) return { transcript: transcript.slice(0, 600), reply };
    } catch {
      /* a resposta veio em texto corrido */
    }
  }
  return { transcript: "", reply: trimmed };
}

function extractText(response: unknown): string {
  if (!response || typeof response !== "object") return "";
  const row = response as {
    text?: unknown;
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  if (typeof row.text === "string" && row.text.trim()) return row.text.trim();
  const parts = row.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return "";
  return parts
    .map((part) => (typeof part?.text === "string" ? part.text : ""))
    .join("")
    .trim();
}

function userOwnsSite(
  row: Record<string, unknown>,
  content: ConteudoSite,
  user: { id: string; email?: string | null; phone?: string | null },
): boolean {
  if (String(row.owner_id || "") === user.id || content.owner_id === user.id) {
    return true;
  }
  const email = String(user.email || "").toLowerCase();
  if (
    email &&
    (String(row.owner_email || "").toLowerCase() === email ||
      content.owner_email.toLowerCase() === email)
  ) {
    return true;
  }
  const phone = normalizeWhatsappDigits(String(user.phone || ""));
  if (!phone) return false;
  const candidates = [
    String(row.owner_phone || ""),
    content.owner_phone,
    String(row.whatsapp || ""),
  ].map(normalizeWhatsappDigits);
  return candidates.some(
    (value) => value && (value === phone || value.endsWith(phone.slice(-11))),
  );
}

async function loadOwnedSite(siteId: string, slug: string) {
  const supabase = getSupabaseAdmin({ cache: "no-store" });
  let query = supabase.from("sites").select("*");
  query = siteId ? query.eq("id", siteId) : query.ilike("slug", slug);
  const { data, error } = await query.maybeSingle();
  if (error) {
    return {
      error: "Não consegui ler a loja agora. Tente de novo.",
      status: 500 as const,
    };
  }
  if (!data) {
    return { error: "Loja não encontrada.", status: 404 as const };
  }

  const row = data as Record<string, unknown>;
  const content = withContentDefaults(row.conteudo_json as Partial<ConteudoSite>, {
    cidade: String(row.cidade || ""),
    estilo: row.estilo as EstiloSite,
  });
  const resolvedId = String(row.id || "");

  try {
    const auth = await createSupabaseServerClient();
    const { data: userData } = await auth.auth.getUser();
    const user = userData.user;
    if (user && userOwnsSite(row, content, user)) {
      return { row, content, siteId: resolvedId };
    }
  } catch {
    /* cookie de painel abaixo */
  }

  const session = await readPainelSessionFromCookies();
  if (session?.siteId === resolvedId) return { row, content, siteId: resolvedId };
  return { error: "Sem permissão nesta loja.", status: 403 as const };
}

function orderStamp(order: SiteOrder): number {
  const stamp = Date.parse(order.updatedAt || order.paidAt || order.createdAt || "");
  return Number.isFinite(stamp) ? stamp : 0;
}

async function loadLiveOrders(
  supabase: ReturnType<typeof getSupabaseAdmin>,
  siteId: string,
): Promise<SiteOrder[]> {
  const memory = listSiteOrdersBySiteId(siteId);
  const { data, error } = await supabase
    .from("loja_pedidos")
    .select("payload, updated_at")
    .eq("site_id", siteId)
    .order("updated_at", { ascending: false })
    .limit(500);
  if (error || !Array.isArray(data)) return memory;

  const byId = new Map<string, SiteOrder>();
  for (const row of data) {
    const payload = (row as { payload?: SiteOrder }).payload;
    if (!payload?.id || String(payload.siteId || "") !== siteId) continue;
    byId.set(payload.id, payload);
  }
  for (const order of memory) {
    const current = byId.get(order.id);
    if (!current || orderStamp(order) >= orderStamp(current)) {
      byId.set(order.id, order);
    }
  }
  return Array.from(byId.values());
}

export async function POST(request: Request) {
  const limited = enforceIpRateLimit(request, "assistente-lojista", {
    limit: 15,
    windowMs: 60_000,
  });
  if (limited) return limited;

  let body: {
    question?: string;
    siteId?: string;
    slug?: string;
    messages?: ChatTurn[];
    audioBase64?: string;
    mimeType?: string;
    voice?: boolean;
  } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Pergunta inválida." }, { status: 400 });
  }

  const siteId = String(body.siteId || "").trim();
  const slug = String(body.slug || "").trim().toLowerCase();
  const question = String(body.question || "").trim().slice(0, 600);
  const voiceMode = body.voice === true;
  const audio = readAudioPayload(body.audioBase64, body.mimeType);
  if (audio && "invalid" in audio) {
    return NextResponse.json({ error: "Áudio inválido." }, { status: 400 });
  }
  if ((!siteId && !slug) || (!question && !audio)) {
    return NextResponse.json(
      { error: "Informe a loja e a pergunta." },
      { status: 400 },
    );
  }

  const userLimit = checkRateLimit(`assistente-lojista:site:${siteId || slug}`, {
    limit: 20,
    windowMs: 60_000,
  });
  if (!userLimit.ok) {
    return NextResponse.json(
      {
        error: "rate_limited",
        message: "Muitas perguntas em pouco tempo. Aguarde um instante.",
        retryAfterSec: userLimit.retryAfterSec,
      },
      { status: 429 },
    );
  }

  const owned = await loadOwnedSite(siteId, slug);
  if ("error" in owned) {
    return NextResponse.json({ error: owned.error }, { status: owned.status });
  }

  const { row, content, siteId: resolvedId } = owned;
  const link = officialCustomerStoreUrl({
    slug: String(row.slug || ""),
    dominio: String(row.dominio || ""),
    tipoDominio: content.tipo_dominio,
  });
  const chavePix = String(content.chavePix || row.pix_chave || "").trim();
  const stripeOn = content.stripe_connect_enabled === true;
  const recebimento = stripeOn
    ? "Cartão liberado: a conta Stripe está verificada e o recebimento automático está ativo. O Pix direto continua na chave da loja."
    : content.stripe_account_id
      ? "A conta Stripe já está vinculada, mas a verificação bancária ainda não liberou o cartão. O Pix direto segue disponível."
      : chavePix
        ? "O Pix direto está configurado. O recebimento por cartão ainda não foi conectado."
        : "O recebimento por cartão ainda não foi conectado e a chave Pix ainda não está no painel.";
  const orders = await loadLiveOrders(
    getSupabaseAdmin({ cache: "no-store" }),
    resolvedId,
  );
  const live = buildLiveSnapshot(
    String(row.nome_empresa || "sua loja"),
    link,
    content.loja_aberta !== false,
    chavePix,
    stripeOn,
    recebimento,
    orders,
    content.loja_aberta_sessoes || [],
    listSiteAppointments(resolvedId).map((appt) => ({
      status: appt.status,
      total: appt.total,
      dateIso: appt.dateIso,
      createdAt: appt.createdAt,
    })),
    content.daily_rollover_hour,
  );

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (isPlaceholderKey(apiKey)) {
    if (audio) {
      return NextResponse.json({
        reply: "Não consegui transcrever o áudio agora. Digite a pergunta.",
        source: "loja",
      });
    }
    return NextResponse.json({ reply: localReply(question, live), source: "loja" });
  }

  const history = (body.messages || [])
    .slice(-6)
    .map((turn) => ({
      role: turn.role === "assistant" ? "model" : "user",
      text: String(turn.content || "").trim().slice(0, 600),
    }))
    .filter((turn) => turn.text);

  const contents = [
    ...history.map((turn) => ({
      role: turn.role,
      parts: [{ text: turn.text }],
    })),
    {
      role: "user",
      parts: audio
        ? [
            { inlineData: { mimeType: audio.mime, data: audio.data } },
            {
              text: voiceMode
                ? "O áudio anexo é a fala do lojista numa ligação ao vivo, em português do Brasil. Transcreva e responda só com os DADOS_REAIS_AO_VIVO, em tom de conversa falada, sem markdown. Devolva apenas JSON válido: {\"transcricao\":\"texto ouvido\",\"resposta\":\"fala curta do gerente\"}."
                : "O áudio anexo é a pergunta falada do lojista, em português do Brasil. Transcreva o que ele disse e responda só com os DADOS_REAIS_AO_VIVO. Devolva apenas JSON válido: {\"transcricao\":\"texto ouvido\",\"resposta\":\"fala do gerente em no máximo 6 frases\"}.",
            },
          ]
        : [{ text: question }],
    },
  ];

  try {
    const ai = new GoogleGenAI({ apiKey: apiKey! });
    let reply = "";
    for (const model of [MODEL, MODEL_FALLBACK]) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents,
          config: {
            systemInstruction: systemPrompt(live, voiceMode),
            temperature: 0.4,
            maxOutputTokens: 420,
          },
        });
        reply = extractText(response);
        if (reply) break;
      } catch (err) {
        const message = err instanceof Error ? err.message : "";
        if (!/not found|no longer available|404/i.test(message)) break;
      }
    }
    if (audio) {
      const spoken = parseSpokenAnswer(reply);
      return NextResponse.json({
        reply:
          spoken.reply ||
          "Não consegui entender o áudio. Fale de novo ou digite a pergunta.",
        transcript: spoken.transcript,
        source: spoken.reply ? "gerente" : "loja",
      });
    }
    return NextResponse.json({
      reply: reply || localReply(question, live),
      source: reply ? "gerente" : "loja",
    });
  } catch (err) {
    console.error("[assistente-lojista]", err);
    if (audio) {
      return NextResponse.json({
        reply: "Não consegui transcrever o áudio agora. Digite a pergunta.",
        source: "loja",
      });
    }
    return NextResponse.json({ reply: localReply(question, live), source: "loja" });
  }
}
