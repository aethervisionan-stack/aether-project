/** Fila Turbo — unique WhatsApp variants + app origin for partner outreach. */

export const FILA_TURBO_MAX = 15;
export const OFFICIAL_APP_URL = "https://saas-fawn-nine-85.vercel.app";

export type FilaTurboLeadInput = {
  key: string;
  source: "hunter" | "concorrencia";
  nome: string;
  cidade?: string;
  telefone?: string;
  nicho?: string;
  concorrenteUrl?: string;
};

export type FilaTurboItem = {
  key: string;
  source: "hunter" | "concorrencia";
  nome: string;
  telefone: string;
  previewUrl: string;
  message: string;
  whatsappLink: string;
  previaSlug?: string;
  variantIndex: number;
  ok: boolean;
  error?: string;
};

function isLocalHostUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return (
      u.hostname === "localhost" ||
      u.hostname === "127.0.0.1" ||
      u.hostname === "0.0.0.0" ||
      u.hostname.endsWith(".local")
    );
  } catch {
    return /localhost|127\.0\.0\.1/i.test(url);
  }
}

/** APP_URL || NEXT_PUBLIC_APP_URL || saas-fawn canonical — never localhost in share URLs. */
export function resolveFilaTurboOrigin(): string {
  const candidates = [
    process.env.APP_URL,
    process.env.NEXT_PUBLIC_APP_URL,
  ];
  for (const raw of candidates) {
    const v = String(raw || "")
      .trim()
      .replace(/\/$/, "");
    if (v.startsWith("http") && !isLocalHostUrl(v)) return v;
  }
  return OFFICIAL_APP_URL;
}

export function waDigitsFila(phone: string): string {
  const d = String(phone || "").replace(/\D/g, "");
  if (!d) return "";
  return d.startsWith("55") ? d : `55${d}`;
}

export function absolutePreviaUrl(linkPrevia: string, origin?: string): string {
  const base = (origin || resolveFilaTurboOrigin()).replace(/\/$/, "");
  const path = String(linkPrevia || "").trim();
  if (!path) return base;
  if (path.startsWith("http")) {
    if (isLocalHostUrl(path)) {
      try {
        const u = new URL(path);
        return `${base}${u.pathname}${u.search}${u.hash}`;
      } catch {
        return base;
      }
    }
    return path;
  }
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

/**
 * Unique WhatsApp message variants per store.
 * Every variant cites ~27% marketplace savings vs Vitrine R$ 70/mês.
 */
const MESSAGE_VARIANTS: Array<
  (opts: { nome: string; cidade: string; link: string }) => string
> = [
  ({ nome, cidade, link }) =>
    `Oi, ${nome}! Tudo bem?

Vi o potencial da ${nome} em ${cidade}. Montei uma prévia própria pra vocês verem no celular.

👉 ${link}

Nos apps a taxa costuma ficar perto de 27% por pedido. Na Vitrine é R$ 70/mês fixos, 0% de comissão. Quer que eu te mostre agora?`,

  ({ nome, cidade, link }) =>
    `Olá, ${nome}!

Preparei uma prévia digital da loja em ${cidade} — cardápio, pedidos e Pix direto.

${link}

Comparando: ~27% nos marketplaces vs R$ 70/mês na Vitrine (zero por pedido). Faz sentido conversarmos 2 minutos?`,

  ({ nome, cidade, link }) =>
    `${nome}, tudo certo?

Montei uma prévia da ${nome} (${cidade}) no estilo Vitrine:

👉 ${link}

Economia real: em vez de ~27% por venda, fica R$ 70/mês. Cliente paga Pix na conta de vocês. Posso te explicar no WhatsApp?`,

  ({ nome, cidade, link }) =>
    `Oi! Sou parceiro Vitrine e montei uma prévia da ${nome} em ${cidade}.

${link}

A conta fecha assim: apps ~27% · Vitrine R$ 70/mês com 0% por pedido. Quer ver no celular juntos?`,

  ({ nome, cidade, link }) =>
    `E aí, ${nome}?

Criei uma prévia rápida do site/loja de vocês em ${cidade}:

👉 ${link}

Se o ticket médio for alto, 27% de comissão dói. Na Vitrine a mensalidade é R$ 70 e pronto. Topa dar uma olhada?`,

  ({ nome, cidade, link }) =>
    `Oi, time da ${nome}!

Prévia pronta pra ${cidade}:

${link}

Proposta direta: sair dos ~27% dos apps e ficar em R$ 70/mês (0% por pedido, Pix na conta). Quer que eu ajuste cores/logo?`,

  ({ nome, cidade, link }) =>
    `${nome}, montei algo pra vocês em ${cidade}.

👉 ${link}

Mensalidade R$ 70 · zero comissão por pedido. Nos apps a média fica perto de 27%. Vale 1 minuto no celular?`,

  ({ nome, cidade, link }) =>
    `Olá! Prévia da ${nome} (${cidade}) já está no ar:

${link}

Diferença prática: ~27% de taxa vs R$ 70 fixos na Vitrine. Quer que eu te guie na ativação?`,

  ({ nome, cidade, link }) =>
    `Oi, ${nome}! Fiz uma prévia sob medida em ${cidade}.

👉 ${link}

Vocês podem manter os apps como vitrine e vender no próprio site com R$ 70/mês — sem os ~27% por pedido. Te mostro?`,

  ({ nome, cidade, link }) =>
    `${nome} · ${cidade}

Prévia Vitrine pronta:

${link}

Pitch curto: R$ 70/mês, 0% por pedido, Pix direto. Nos marketplaces a conta costuma chegar a ~27%. Combinado um print no celular?`,

  ({ nome, cidade, link }) =>
    `Fala, ${nome}!

Montei a prévia de vocês em ${cidade} pra comparar com o cardápio atual:

👉 ${link}

Na Vitrine fica R$ 70/mês. Nos apps, ~27% come a margem. Quer ver o link agora?`,

  ({ nome, cidade, link }) =>
    `Oi! Prévia da ${nome} em ${cidade}:

${link}

Se vocês faturam bem no delivery, trocar ~27% de comissão por R$ 70/mês muda o mês. Posso te mostrar em 30 segundos?`,

  ({ nome, cidade, link }) =>
    `${nome}, preparei uma prévia própria (não é marketplace) pra ${cidade}.

👉 ${link}

Vitrine = R$ 70/mês + 0% por pedido. Apps ≈ 27%. Quer que eu mande o passo a passo de ativação?`,

  ({ nome, cidade, link }) =>
    `Olá, ${nome}! Tudo bem por aí em ${cidade}?

Segue a prévia que montei:

${link}

Comparativo sincero: ~27% nos apps × R$ 70/mês na Vitrine. Se curtir, ativamos no cartão. Combinado?`,

  ({ nome, cidade, link }) =>
    `Oi, ${nome}!

Prévia digital da loja em ${cidade} — pedidos + Pix:

👉 ${link}

A ideia é simples: menos ~27% de taxa, mais margem, mensalidade R$ 70. Quer que eu abra com vocês agora?`,
];

export function buildFilaTurboMessage(opts: {
  nome: string;
  cidade?: string;
  link: string;
  /** Stable index so each store in the batch gets a distinct variant. */
  variantIndex: number;
  /** Exact mensalidade label, e.g. "R$ 100/mês" or first-month copy */
  precoLabel?: string;
}): string {
  const nome = String(opts.nome || "").trim() || "sua loja";
  const cidade = String(opts.cidade || "").trim() || "sua cidade";
  const link = String(opts.link || "").trim();
  const n = MESSAGE_VARIANTS.length;
  const idx = ((opts.variantIndex % n) + n) % n;
  const raw = MESSAGE_VARIANTS[idx]!({ nome, cidade, link });
  const preco = String(opts.precoLabel || "").trim();
  if (!preco) return raw;
  return raw
    .replace(/R\$\s*70\/mês fixos/g, preco)
    .replace(/R\$\s*70\/mês/g, preco)
    .replace(/R\$\s*70 fixos/g, preco)
    .replace(/mensalidade R\$\s*70/g, `mensalidade ${preco}`)
    .replace(/a mensalidade é R\$\s*70 e pronto/g, `a mensalidade é ${preco}`);
}

export function buildWaMeLink(phone: string, message: string): string {
  const digits = waDigitsFila(phone);
  const q = `text=${encodeURIComponent(message)}`;
  return digits ? `https://wa.me/${digits}?${q}` : `https://wa.me/?${q}`;
}
