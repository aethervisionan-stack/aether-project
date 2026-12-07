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
 * Day-0 = setup only; R$70/mês after 30 days; ~27% marketplace contrast.
 */
const MESSAGE_VARIANTS: Array<
  (opts: { nome: string; cidade: string; link: string }) => string
> = [
  ({ nome, cidade, link }) =>
    `Oi, ${nome}! Tudo bem?

Vi o potencial da ${nome} em ${cidade}. Montei um site modelo pra vocês verem no celular.

👉 ${link}

Hoje você paga só a criação do site; R$ 70/mês começa após 30 dias (0% por pedido vs ~27% nos apps). Quer que eu te mostre agora?`,

  ({ nome, cidade, link }) =>
    `Olá, ${nome}!

Preparei um site modelo da loja em ${cidade} — cardápio, pedidos e Pix direto.

${link}

Dia 0: só a implantação. Depois de 30 dias: R$ 70/mês fixos (zero por pedido vs ~27% nos marketplaces). Faz sentido 2 minutos?`,

  ({ nome, cidade, link }) =>
    `${nome}, tudo certo?

Montei o site modelo da ${nome} (${cidade}) no estilo Vitrine:

👉 ${link}

Economia real: em vez de ~27% por venda, fica R$ 70/mês só após 30 dias. Cliente paga Pix na conta de vocês. Posso explicar no WhatsApp?`,

  ({ nome, cidade, link }) =>
    `Oi! Sou parceiro Vitrine e montei um site modelo da ${nome} em ${cidade}.

${link}

Hoje só a criação; R$ 70/mês após 30 dias com 0% por pedido (apps ~27%). Quer ver no celular juntos?`,

  ({ nome, cidade, link }) =>
    `E aí, ${nome}?

Criei um site modelo de vocês em ${cidade}:

👉 ${link}

Se o ticket médio for alto, 27% de comissão dói. Na Vitrine: setup hoje, R$ 70/mês só depois de 30 dias. Topa dar uma olhada?`,

  ({ nome, cidade, link }) =>
    `Oi, time da ${nome}!

Site modelo pronto pra ${cidade}:

${link}

Proposta: sair dos ~27% dos apps. Hoje só a criação; R$ 70/mês após 30 dias (0% por pedido, Pix na conta). Quer que eu ajuste cores/logo?`,

  ({ nome, cidade, link }) =>
    `${nome}, montei algo pra vocês em ${cidade}.

👉 ${link}

Hoje só a criação do site · R$ 70/mês após 30 dias · zero comissão por pedido. Nos apps a média fica perto de 27%. Vale 1 minuto no celular?`,

  ({ nome, cidade, link }) =>
    `Olá! Site modelo da ${nome} (${cidade}) já está no ar:

${link}

Diferença prática: ~27% de taxa vs setup hoje + R$ 70/mês só após 30 dias. Quer que eu te guie na ativação?`,

  ({ nome, cidade, link }) =>
    `Oi, ${nome}! Fiz um site modelo sob medida em ${cidade}.

👉 ${link}

Vocês podem manter os apps e vender no próprio site: hoje só a criação; R$ 70/mês após 30 dias — sem os ~27% por pedido. Te mostro?`,

  ({ nome, cidade, link }) =>
    `${nome} · ${cidade}

Site modelo Vitrine pronto:

${link}

Pitch curto: setup no dia 0, R$ 70/mês após 30 dias, 0% por pedido, Pix direto. Nos marketplaces a conta costuma chegar a ~27%. Combinado um print no celular?`,

  ({ nome, cidade, link }) =>
    `Fala, ${nome}!

Montei o site modelo de vocês em ${cidade}:

👉 ${link}

Na Vitrine: criação hoje, R$ 70/mês só após 30 dias. Nos apps, ~27% come a margem. Quer ver o link agora?`,

  ({ nome, cidade, link }) =>
    `Oi! Site modelo da ${nome} em ${cidade}:

${link}

Se vocês faturam bem no delivery, trocar ~27% por setup hoje + R$ 70/mês após 30 dias muda o mês. Posso te mostrar em 30 segundos?`,

  ({ nome, cidade, link }) =>
    `${nome}, preparei um site modelo (não é marketplace) pra ${cidade}.

👉 ${link}

Vitrine = criação no dia 0 + R$ 70/mês após 30 dias + 0% por pedido. Apps ≈ 27%. Quer o passo a passo de ativação?`,

  ({ nome, cidade, link }) =>
    `Olá, ${nome}! Tudo bem por aí em ${cidade}?

Segue o site modelo que montei:

${link}

Comparativo: ~27% nos apps × setup hoje e R$ 70/mês só após 30 dias. Se curtir, ativamos. Combinado?`,

  ({ nome, cidade, link }) =>
    `Oi, ${nome}!

Site modelo da loja em ${cidade} — pedidos + Pix:

👉 ${link}

A ideia é simples: menos ~27% de taxa, mais margem. Hoje só a criação; R$ 70/mês após 30 dias. Quer que eu abra com vocês agora?`,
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
