/** Affiliate / partner pricing & tracking helpers (pt-BR). */

export const AFILIADO_REF_KEY = "afiliado_ref";
export const AFILIADO_COOKIE_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

/** Direct sale activation (no affiliate): R$ 150,00 */
export const PRECO_ATIVACAO_DIRETO_CENTAVOS = 15_000;

/** Affiliate sale activation: R$ 200,00 (R$ 50 platform + R$ 150 partner Pix) */
export const PRECO_ATIVACAO_AFILIADO_CENTAVOS = 20_000;

/** Partner commission credited per activated sale: R$ 150,00 */
export const COMISSAO_AFILIADO_CENTAVOS = 15_000;

/** Minimum Pix balance required to request a withdrawal: R$ 150,00 */
export const MIN_SAQUE_CENTAVOS = COMISSAO_AFILIADO_CENTAVOS;

/** Monthly maintenance after 30-day trial (same for both paths) */
export const PRECO_MENSAL_CENTAVOS = 5_000;

export type PixTipo = "cpf" | "email" | "telefone" | "aleatoria";

export type ComissaoStatus =
  | "pendente"
  | "liberado"
  | "solicitado"
  | "pago";

export type AfiliadoRecord = {
  id: string;
  user_id: string;
  codigo: string;
  email: string;
  pix_tipo: PixTipo | "";
  pix_chave: string;
  created_at?: string;
  updated_at?: string;
};

export type AfiliadoSaqueRecord = {
  id: string;
  afiliado_id: string;
  user_id: string;
  codigo: string;
  valor_centavos: number;
  pix_tipo: PixTipo | "";
  pix_chave: string;
  status: "solicitado" | "pago" | "cancelado";
  created_at?: string;
};

export type AfiliadoClienteRow = {
  id: string;
  nome_empresa: string;
  dominio: string;
  status_pagamento: string;
  comissao_status: ComissaoStatus;
  comissao_centavos: number;
  created_label: string;
};

export function normalizeAfiliadoCodigo(raw: unknown): string {
  const v = String(raw || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, "")
    .slice(0, 32);
  return v;
}

export function isAfiliadoCodigoAtivo(codigo: string): boolean {
  return normalizeAfiliadoCodigo(codigo).length >= 3;
}

/** Generate exclusive partner code, e.g. PARCEIRO-A7K2 */
export function gerarCodigoAfiliado(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 4; i++) {
    suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `PARCEIRO-${suffix}`;
}

export function pricingForAfiliadoRef(ref: string | null | undefined): {
  afiliadoAtivo: boolean;
  ativacaoCentavos: number;
  mensalCentavos: number;
  comissaoCentavos: number;
  ativacaoLabel: string;
  ativacaoDescricao: string;
  checkoutSubmitMessage: string;
  bannerHtmlParts: { preco: string; detalhe: string };
} {
  const codigo = normalizeAfiliadoCodigo(ref);
  const afiliadoAtivo = isAfiliadoCodigoAtivo(codigo);

  if (afiliadoAtivo) {
    return {
      afiliadoAtivo: true,
      ativacaoCentavos: PRECO_ATIVACAO_AFILIADO_CENTAVOS,
      mensalCentavos: PRECO_MENSAL_CENTAVOS,
      comissaoCentavos: COMISSAO_AFILIADO_CENTAVOS,
      ativacaoLabel: "Ativação + Domínio .com.br (1º Ano Incluso) + Suporte Especializado",
      ativacaoDescricao:
        "Via parceiro: ativação R$ 200 (domínio + taxas + comissão) e R$ 50/mês após 30 dias.",
      checkoutSubmitMessage:
        "Hoje você paga R$ 200 (Ativação + Domínio .com.br 1º ano incluso + Suporte Especializado). A mensalidade de R$ 50 começa em 30 dias no cartão.",
      bannerHtmlParts: {
        preco: "R$ 200",
        detalhe:
          "Ativação + Domínio .com.br (1º Ano Incluso) + Suporte Especializado — depois R$ 50/mês",
      },
    };
  }

  return {
    afiliadoAtivo: false,
    ativacaoCentavos: PRECO_ATIVACAO_DIRETO_CENTAVOS,
    mensalCentavos: PRECO_MENSAL_CENTAVOS,
    comissaoCentavos: 0,
    ativacaoLabel: "Ativação + registro do domínio",
    ativacaoDescricao: "Ativação R$ 150 (domínio incluso) e R$ 50/mês após 30 dias.",
    checkoutSubmitMessage:
      "Hoje você paga R$ 150 (ativação + domínio). A mensalidade de R$ 50 começa em 30 dias no cartão.",
    bannerHtmlParts: {
      preco: "R$ 150",
      detalhe: "1º mês + registro do domínio — depois R$ 50/mês",
    },
  };
}

export function formatBRLFromCentavos(centavos: number): string {
  return (centavos / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

export function parsePixTipo(raw: unknown): PixTipo | "" {
  const v = String(raw || "")
    .trim()
    .toLowerCase();
  if (v === "cpf" || v === "email" || v === "telefone" || v === "aleatoria") {
    return v;
  }
  return "";
}

export function parseComissaoStatus(raw: unknown): ComissaoStatus {
  const v = String(raw || "")
    .trim()
    .toLowerCase();
  if (
    v === "liberado" ||
    v === "solicitado" ||
    v === "pago" ||
    v === "pendente"
  ) {
    return v;
  }
  return "pendente";
}

/** Browser: read affiliate ref from localStorage, then cookie. */
export function readAfiliadoRefClient(): string {
  if (typeof window === "undefined") return "";
  try {
    const fromLs = normalizeAfiliadoCodigo(
      window.localStorage.getItem(AFILIADO_REF_KEY),
    );
    if (isAfiliadoCodigoAtivo(fromLs)) return fromLs;
  } catch {
    /* private mode */
  }
  try {
    const match = document.cookie
      .split(";")
      .map((c) => c.trim())
      .find((c) => c.startsWith(`${AFILIADO_REF_KEY}=`));
    if (match) {
      const value = normalizeAfiliadoCodigo(
        decodeURIComponent(match.split("=").slice(1).join("=")),
      );
      if (isAfiliadoCodigoAtivo(value)) return value;
    }
  } catch {
    /* ignore */
  }
  return "";
}

/** Browser: persist affiliate ref for 30 days (localStorage + cookie). */
export function persistAfiliadoRefClient(raw: string): string {
  const codigo = normalizeAfiliadoCodigo(raw);
  if (!isAfiliadoCodigoAtivo(codigo) || typeof window === "undefined") {
    return "";
  }
  try {
    window.localStorage.setItem(AFILIADO_REF_KEY, codigo);
  } catch {
    /* ignore */
  }
  try {
    const secure =
      typeof window !== "undefined" && window.location.protocol === "https:"
        ? "; Secure"
        : "";
    document.cookie = `${AFILIADO_REF_KEY}=${encodeURIComponent(codigo)}; Path=/; Max-Age=${AFILIADO_COOKIE_MAX_AGE}; SameSite=Lax${secure}`;
  } catch {
    /* ignore */
  }
  return codigo;
}

export const SCRIPTS_VENDA = [
  {
    id: "presencial",
    titulo: "Script presencial (balcão / visita)",
    texto: `Olá! Sou parceiro da Vitrine — a gente monta o site ou a loja online do seu negócio em minutos, com domínio .com.br incluso no primeiro ano.

Você escolhe o visual, eu monto a prévia agora no celular e te mando o link. Se gostar, ativa com cartão: R$ 200 na ativação (domínio + suporte) e só R$ 50/mês depois de 30 dias. Sem comissão sobre suas vendas.

Quer que eu monte a prévia com o nome da sua empresa agora?`,
  },
  {
    id: "whatsapp",
    titulo: "Script WhatsApp",
    texto: `Oi! Tudo bem?
Sou parceiro da Vitrine e montei sites/lojas digitais pra negócios locais.

Em poucos minutos crio uma prévia com o nome da sua empresa + domínio .com.br. Se curtir, ativa por R$ 200 (domínio 1º ano + suporte) e depois R$ 50/mês — sem comissão nas suas vendas.

Posso montar a prévia agora e te mandar o link? É só me passar:
1) Nome do negócio
2) WhatsApp de atendimento
3) Cidade`,
  },
  {
    id: "reels",
    titulo: "Script Reels / TikTok",
    texto: `Seu negócio ainda sem site ou cardápio digital?

Eu sou parceiro Vitrine: monto a prévia em minutos, com domínio .com.br incluso no 1º ano.
Ativação R$ 200 + R$ 50/mês depois de 30 dias. Zero comissão nas suas vendas.

Comenta “QUERO” ou chama no link da bio que eu monto a sua prévia agora e te mando no WhatsApp.`,
  },
] as const;
