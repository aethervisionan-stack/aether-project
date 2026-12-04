/** Affiliate / partner pricing & tracking helpers (pt-BR). */

export const AFILIADO_REF_KEY = "afiliado_ref";
export const AFILIADO_COOKIE_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

/** Direct sale activation (no affiliate): R$ 150,00 */
export const PRECO_ATIVACAO_DIRETO_CENTAVOS = 15_000;

/** Affiliate sale activation: R$ 200,00 (R$ 50 platform + R$ 150 partner Pix) */
export const PRECO_ATIVACAO_AFILIADO_CENTAVOS = 20_000;

/** Base partner commission (VIP1–VIP2): R$ 150,00 */
export const COMISSAO_AFILIADO_CENTAVOS = 15_000;

/** Minimum Pix balance required to request a withdrawal: R$ 150,00 */
export const MIN_SAQUE_CENTAVOS = COMISSAO_AFILIADO_CENTAVOS;

/** Monthly maintenance after 30-day trial (same for both paths) */
export const PRECO_MENSAL_CENTAVOS = 5_000;

/** Private Partners career tiers (I–VII) — activated sales + dynamic commission + bonuses */
export type VipNivelId = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type VipNivel = {
  id: VipNivelId;
  nome: string;
  metal: string;
  /** Inclusive minimum activated sales to unlock this level */
  minVendas: number;
  /** Exclusive upper bound; null = open-ended (Tier VII) */
  maxVendas: number | null;
  comissaoCentavos: number;
  recompensa: string;
  accent: string;
};

export const VIP_NIVEIS: readonly VipNivel[] = [
  {
    id: 1,
    nome: "Tier I Associate",
    metal: "Associate",
    minVendas: 0,
    maxVendas: 5,
    comissaoCentavos: 15_000,
    recompensa: "Comissão R$ 150 · Kit Pro + Gerador IA",
    accent: "#D4AF37",
  },
  {
    id: 2,
    nome: "Tier II Senior Associate",
    metal: "Senior Associate",
    minVendas: 5,
    maxVendas: 15,
    comissaoCentavos: 15_000,
    recompensa: "Comissão R$ 150 · Bonificação +R$ 250",
    accent: "#D4AF37",
  },
  {
    id: 3,
    nome: "Tier III Executive",
    metal: "Executive",
    minVendas: 15,
    maxVendas: 30,
    comissaoCentavos: 15_500,
    recompensa: "Comissão R$ 155 · +R$ 600 + 1 licença vitalícia",
    accent: "#D4AF37",
  },
  {
    id: 4,
    nome: "Tier IV Director",
    metal: "Director",
    minVendas: 30,
    maxVendas: 60,
    comissaoCentavos: 16_000,
    recompensa: "Comissão R$ 160 · Bonificação +R$ 1.500",
    accent: "#D4AF37",
  },
  {
    id: 5,
    nome: "Tier V Managing Director",
    metal: "Managing Director",
    minVendas: 60,
    maxVendas: 120,
    comissaoCentavos: 16_500,
    recompensa: "Comissão R$ 165 · Bonificação +R$ 3.500",
    accent: "#D4AF37",
  },
  {
    id: 6,
    nome: "Tier VI Senior Partner",
    metal: "Senior Partner",
    minVendas: 120,
    maxVendas: 250,
    comissaoCentavos: 17_000,
    recompensa: "Comissão R$ 170 · Bonificação +R$ 8.000",
    accent: "#D4AF37",
  },
  {
    id: 7,
    nome: "Tier VII Black Chairman",
    metal: "Black Chairman",
    minVendas: 250,
    maxVendas: null,
    comissaoCentavos: 18_000,
    recompensa: "Comissão R$ 180 · Bonificação +R$ 20.000",
    accent: "#D4AF37",
  },
] as const;

/** Monthly ranking prizes (Top 1–3) — executive table, no medal emojis */
export const PODIO_PREMIOS = [
  { posicao: 1 as const, label: "1º lugar", premioCentavos: 300_000 },
  { posicao: 2 as const, label: "2º lugar", premioCentavos: 150_000 },
  { posicao: 3 as const, label: "3º lugar", premioCentavos: 75_000 },
] as const;

export type VipProgresso = {
  nivel: VipNivel;
  vendasAtivadas: number;
  proximo: VipNivel | null;
  vendasParaProximo: number | null;
  progressoPct: number;
  niveisDesbloqueados: VipNivelId[];
  niveisPendentesResgate: VipNivelId[];
};

export type VipResgateRecord = {
  nivel: VipNivelId;
  resgatado_em: string;
  status: "solicitado" | "pago";
};

export type RankingAfiliadoRow = {
  posicao: number;
  codigo: string;
  nome: string;
  cidade: string;
  vipNivel: VipNivelId;
  vipLabel: string;
  sitesVendidos: number;
  faturamentoCentavos: number;
  faturamentoLabel: string;
  isYou: boolean;
  isDemo: boolean;
};

export function resolveVipNivel(vendasAtivadas: number): VipNivel {
  const n = Math.max(0, Math.floor(Number(vendasAtivadas) || 0));
  let current = VIP_NIVEIS[0];
  for (const nivel of VIP_NIVEIS) {
    if (n >= nivel.minVendas) current = nivel;
  }
  return current;
}

export function comissaoCentavosParaVendas(vendasAtivadas: number): number {
  return resolveVipNivel(vendasAtivadas).comissaoCentavos;
}

export function vipNiveisDesbloqueados(vendasAtivadas: number): VipNivelId[] {
  const n = Math.max(0, Math.floor(Number(vendasAtivadas) || 0));
  return VIP_NIVEIS.filter((v) => n >= v.minVendas).map((v) => v.id);
}

export function buildVipProgresso(
  vendasAtivadas: number,
  resgates: VipResgateRecord[] = [],
): VipProgresso {
  const nivel = resolveVipNivel(vendasAtivadas);
  const idx = VIP_NIVEIS.findIndex((v) => v.id === nivel.id);
  const proximo = idx >= 0 && idx < VIP_NIVEIS.length - 1 ? VIP_NIVEIS[idx + 1] : null;
  const desbloqueados = vipNiveisDesbloqueados(vendasAtivadas);
  const resgatados = new Set(resgates.map((r) => r.nivel));
  // VIP1 Kit Pro unlocks at start — treat as claimable once, then persist.
  const niveisPendentesResgate = desbloqueados.filter((id) => !resgatados.has(id));

  let vendasParaProximo: number | null = null;
  let progressoPct = 100;
  if (proximo) {
    const span = Math.max(1, proximo.minVendas - nivel.minVendas);
    const done = Math.max(0, vendasAtivadas - nivel.minVendas);
    progressoPct = Math.min(100, Math.round((done / span) * 100));
    vendasParaProximo = Math.max(0, proximo.minVendas - vendasAtivadas);
  }

  return {
    nivel,
    vendasAtivadas: Math.max(0, Math.floor(Number(vendasAtivadas) || 0)),
    proximo,
    vendasParaProximo,
    progressoPct,
    niveisDesbloqueados: desbloqueados,
    niveisPendentesResgate,
  };
}

export function parseVipResgates(raw: unknown): VipResgateRecord[] {
  if (!Array.isArray(raw)) return [];
  const out: VipResgateRecord[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const nivel = Number(row.nivel);
    if (!Number.isInteger(nivel) || nivel < 1 || nivel > 7) continue;
    const status =
      String(row.status || "solicitado").toLowerCase() === "pago"
        ? "pago"
        : "solicitado";
    const resgatado_em = String(row.resgatado_em || new Date().toISOString());
    out.push({
      nivel: nivel as VipNivelId,
      resgatado_em,
      status,
    });
  }
  return out;
}

/** Honest demo Top 10 when real ranking is thin — labeled isDemo: true */
export function mockRankingDemo(opts?: {
  youCodigo?: string;
  youVendas?: number;
  youNome?: string;
}): RankingAfiliadoRow[] {
  const seed: Omit<RankingAfiliadoRow, "posicao" | "isYou" | "vipNivel" | "vipLabel" | "faturamentoLabel">[] = [
    { codigo: "PARCEIRO-GOLD", nome: "Ana Souza", cidade: "São Paulo", sitesVendidos: 42, faturamentoCentavos: 42 * 16_000, isDemo: true },
    { codigo: "PARCEIRO-PLAT", nome: "Bruno Lima", cidade: "Rio de Janeiro", sitesVendidos: 31, faturamentoCentavos: 31 * 16_000, isDemo: true },
    { codigo: "PARCEIRO-EMRD", nome: "Carla Dias", cidade: "Belo Horizonte", sitesVendidos: 28, faturamentoCentavos: 28 * 15_500, isDemo: true },
    { codigo: "PARCEIRO-RUBY", nome: "Diego Alves", cidade: "Curitiba", sitesVendidos: 22, faturamentoCentavos: 22 * 15_500, isDemo: true },
    { codigo: "PARCEIRO-SLVR", nome: "Elena Costa", cidade: "Porto Alegre", sitesVendidos: 18, faturamentoCentavos: 18 * 15_000, isDemo: true },
    { codigo: "PARCEIRO-BRNZ", nome: "Fábio Nunes", cidade: "Salvador", sitesVendidos: 14, faturamentoCentavos: 14 * 15_000, isDemo: true },
    { codigo: "PARCEIRO-A7K2", nome: "Giulia Rocha", cidade: "Brasília", sitesVendidos: 11, faturamentoCentavos: 11 * 15_000, isDemo: true },
    { codigo: "PARCEIRO-M3N9", nome: "Hugo Martins", cidade: "Recife", sitesVendidos: 9, faturamentoCentavos: 9 * 15_000, isDemo: true },
    { codigo: "PARCEIRO-QX41", nome: "Iris Mendes", cidade: "Fortaleza", sitesVendidos: 7, faturamentoCentavos: 7 * 15_000, isDemo: true },
    { codigo: "PARCEIRO-ZT88", nome: "João Pereira", cidade: "Campinas", sitesVendidos: 5, faturamentoCentavos: 5 * 15_000, isDemo: true },
  ];

  const youCodigo = normalizeAfiliadoCodigo(opts?.youCodigo || "");
  const youVendas = Math.max(0, Math.floor(Number(opts?.youVendas) || 0));
  let rows = [...seed];

  if (isAfiliadoCodigoAtivo(youCodigo)) {
    const vip = resolveVipNivel(youVendas);
    const youRow = {
      codigo: youCodigo,
      nome: opts?.youNome || "Você",
      cidade: "Sua cidade",
      sitesVendidos: youVendas,
      faturamentoCentavos: youVendas * vip.comissaoCentavos,
      isDemo: false,
    };
    const withoutDup = rows.filter((r) => r.codigo !== youCodigo);
    withoutDup.push(youRow);
    rows = withoutDup.sort((a, b) => b.sitesVendidos - a.sitesVendidos).slice(0, 10);
  }

  return rows
    .sort((a, b) => b.sitesVendidos - a.sitesVendidos)
    .slice(0, 10)
    .map((r, i) => {
      const vip = resolveVipNivel(r.sitesVendidos);
      return {
        posicao: i + 1,
        codigo: r.codigo,
        nome: r.nome,
        cidade: r.cidade,
        vipNivel: vip.id,
        vipLabel: vip.nome,
        sitesVendidos: r.sitesVendidos,
        faturamentoCentavos: r.faturamentoCentavos,
        faturamentoLabel: formatBRLFromCentavos(r.faturamentoCentavos),
        isYou: isAfiliadoCodigoAtivo(youCodigo) && r.codigo === youCodigo,
        isDemo: r.isDemo,
      };
    });
}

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

export function pricingForAfiliadoRef(
  ref: string | null | undefined,
  vendasAtivadasDoParceiro = 0,
): {
  afiliadoAtivo: boolean;
  ativacaoCentavos: number;
  mensalCentavos: number;
  comissaoCentavos: number;
  vipNivel: VipNivel | null;
  ativacaoLabel: string;
  ativacaoDescricao: string;
  checkoutSubmitMessage: string;
  bannerHtmlParts: { preco: string; detalhe: string };
} {
  const codigo = normalizeAfiliadoCodigo(ref);
  const afiliadoAtivo = isAfiliadoCodigoAtivo(codigo);

  if (afiliadoAtivo) {
    const vip = resolveVipNivel(vendasAtivadasDoParceiro);
    const comissaoLabel = formatBRLFromCentavos(vip.comissaoCentavos);
    return {
      afiliadoAtivo: true,
      ativacaoCentavos: PRECO_ATIVACAO_AFILIADO_CENTAVOS,
      mensalCentavos: PRECO_MENSAL_CENTAVOS,
      comissaoCentavos: vip.comissaoCentavos,
      vipNivel: vip,
      ativacaoLabel: "Ativação + Domínio .com.br (1º Ano Incluso) + Suporte Especializado",
      ativacaoDescricao: `Via parceiro (${vip.nome}): ativação R$ 200 (domínio + taxas + comissão ${comissaoLabel}) e R$ 50/mês após 30 dias.`,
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
    vipNivel: null,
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
