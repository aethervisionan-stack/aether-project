/** Fila Turbo — unique WhatsApp variants + app origin for partner outreach. */

import {
  OFFICIAL_APP_URL,
  isDeadVercelAppUrl,
  isLocalHostUrl,
  isUsablePublicAppUrl,
} from "@/lib/site";

export const FILA_TURBO_MAX = 15;
export { OFFICIAL_APP_URL };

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

/** APP_URL || NEXT_PUBLIC_APP_URL || mynewstore.com.br canonical — never localhost / dead aliases. */
export function resolveFilaTurboOrigin(): string {
  const candidates = [
    process.env.APP_URL,
    process.env.NEXT_PUBLIC_APP_URL,
  ];
  for (const raw of candidates) {
    const v = String(raw || "")
      .trim()
      .replace(/\/$/, "");
    if (!v.startsWith("http") || isLocalHostUrl(v) || isDeadVercelAppUrl(v)) {
      continue;
    }
    if (isUsablePublicAppUrl(v)) return v;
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
    if (isLocalHostUrl(path) || isDeadVercelAppUrl(path)) {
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
 * Day-0 = setup only; R$70/mês after 30 days; contrast vs Apps de Entrega Tradicionais (~27%).
 */
const MESSAGE_VARIANTS: Array<
  (opts: { nome: string; cidade: string; link: string }) => string
> = [
  ({ nome, cidade, link }) =>
    `Oi, ${nome}! Tudo bem?

Vi o potencial da ${nome} em ${cidade}. Montei um site modelo pra vocês verem no celular.

👉 ${link}

Hoje você paga só a criação; R$ 70/mês após 30 dias. 0% por pedido vs ~27% nos Apps de Entrega Tradicionais — e sem Cardápios Antigos / Engessados. Quer que eu te mostre agora?`,

  ({ nome, cidade, link }) =>
    `Olá, ${nome}!

Preparei um site modelo da loja em ${cidade} — cardápio 4K, pedidos e Pix direto.

${link}

Dia 0: só a implantação. Depois de 30 dias: R$ 70/mês fixos (0% por pedido vs ~27% nos Apps de Entrega Tradicionais). 100% pelo celular em 2 minutos. Faz sentido?`,

  ({ nome, cidade, link }) =>
    `${nome}, tudo certo?

Montei o site modelo da ${nome} (${cidade}) no estilo MYN:

👉 ${link}

Economia real: em vez de ~27% por venda nos Apps de Entrega Tradicionais, fica R$ 70/mês só após 30 dias. Pix na conta de vocês na hora. Posso explicar no WhatsApp?`,

  ({ nome, cidade, link }) =>
    `Oi! Sou parceiro MYN e montei um site modelo da ${nome} em ${cidade}.

${link}

Diferente de Cardápios Antigos / Engessados: celular em 2 min, vitrine 4K + IA. Hoje só a criação; R$ 70/mês após 30 dias com 0% por pedido (Apps de Entrega Tradicionais ~27%). Quer ver juntos?`,

  ({ nome, cidade, link }) =>
    `E aí, ${nome}?

Criei um site modelo de vocês em ${cidade}:

👉 ${link}

Se o ticket médio for alto, ~27% de comissão dos Apps de Entrega Tradicionais dói. No MYN: setup hoje, R$ 70/mês só depois de 30 dias, Pix 0%. Topa dar uma olhada?`,

  ({ nome, cidade, link }) =>
    `Oi, time da ${nome}!

Site modelo pronto pra ${cidade}:

${link}

Proposta: manter a captação e sair dos ~27% dos Apps de Entrega Tradicionais. Hoje só a criação; R$ 70/mês após 30 dias (0% por pedido, Pix na conta). Quer que eu ajuste cores/logo?`,

  ({ nome, cidade, link }) =>
    `${nome}, montei algo pra vocês em ${cidade}.

👉 ${link}

Hoje só a criação · R$ 70/mês após 30 dias · zero comissão. Nos Apps de Entrega Tradicionais a média fica perto de 27%. Vale 1 minuto no celular?`,

  ({ nome, cidade, link }) =>
    `Olá! Site modelo da ${nome} (${cidade}) já está no ar:

${link}

Diferença prática: ~27% nos Apps de Entrega Tradicionais vs setup hoje + R$ 70/mês só após 30 dias na MYN (vitrine 4K, sem PC pesado). Quer que eu te guie na ativação?`,

  ({ nome, cidade, link }) =>
    `Oi, ${nome}! Fiz um site modelo sob medida em ${cidade}.

👉 ${link}

Vocês podem manter Apps de Entrega Tradicionais e vender no próprio site: hoje só a criação; R$ 70/mês após 30 dias — sem os ~27% por pedido. Te mostro?`,

  ({ nome, cidade, link }) =>
    `${nome} · ${cidade}

Site modelo MYN pronto:

${link}

Pitch curto: setup no dia 0, R$ 70/mês após 30 dias, 0% por pedido, Pix direto, IA nas fotos. Apps de Entrega Tradicionais ≈ 27%. Combinado um print no celular?`,

  ({ nome, cidade, link }) =>
    `Fala, ${nome}!

Montei o site modelo de vocês em ${cidade}:

👉 ${link}

No MYN: criação hoje, R$ 70/mês só após 30 dias. Nos Apps de Entrega Tradicionais, ~27% come a margem. Quer ver o link agora?`,

  ({ nome, cidade, link }) =>
    `Oi! Site modelo da ${nome} em ${cidade}:

${link}

Se vocês faturam bem no delivery, trocar ~27% dos Apps de Entrega Tradicionais por setup hoje + R$ 70/mês após 30 dias muda o mês. Posso te mostrar em 30 segundos?`,

  ({ nome, cidade, link }) =>
    `${nome}, preparei um site modelo próprio pra ${cidade} — sem Cardápio Antigo / Engessado.

👉 ${link}

MYN = criação no dia 0 + R$ 70/mês após 30 dias + 0% por pedido + 4K + IA. Apps de Entrega Tradicionais ≈ 27%. Quer o passo a passo de ativação?`,

  ({ nome, cidade, link }) =>
    `Olá, ${nome}! Tudo bem por aí em ${cidade}?

Segue o site modelo que montei:

${link}

Comparativo: ~27% nos Apps de Entrega Tradicionais × setup hoje e R$ 70/mês só após 30 dias na MYN. Se curtir, ativamos. Combinado?`,

  ({ nome, cidade, link }) =>
    `Oi, ${nome}!

Site modelo da loja em ${cidade} — pedidos + Pix na hora:

👉 ${link}

A ideia é simples: menos ~27% de taxa dos Apps de Entrega Tradicionais, mais margem. Hoje só a criação; R$ 70/mês após 30 dias. Quer que eu abra com vocês agora?`,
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
