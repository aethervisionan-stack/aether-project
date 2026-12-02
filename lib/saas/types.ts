export type EstiloSite =
  | "Moderno Escuro"
  | "Limpo Corporativo"
  | "Acolhedor Local";

export type ServicoItem = {
  titulo: string;
  descricao: string;
};

export type DepoimentoItem = {
  nome: string;
  cargo: string;
  texto: string;
};

export type FaqItem = {
  pergunta: string;
  resposta: string;
};

export type ConteudoSite = {
  headline: string;
  subheadline: string;
  sobreNos: string;
  servicos: ServicoItem[];
  diferenciais: string[];
  ctaTexto: string;
  /** 3 niche-aligned fictional testimonials */
  depoimentos: DepoimentoItem[];
  /** 4 niche-specific FAQ items */
  faq: FaqItem[];
  /** Segment + style matched palette */
  corPrimaria: string;
  corSecundaria: string;
};

export type SiteRecord = {
  id: string;
  nome_empresa: string;
  dominio: string;
  whatsapp: string;
  cidade: string;
  estilo: EstiloSite;
  conteudo_json: ConteudoSite;
  imagens_urls: string[];
  status_pagamento: "pendente" | "ativo" | string;
};

export const ESTILOS: EstiloSite[] = [
  "Moderno Escuro",
  "Limpo Corporativo",
  "Acolhedor Local",
];

const HEX_RE = /^#([0-9a-fA-F]{6})$/;

export function normalizeHex(
  value: unknown,
  fallback: string,
): string {
  if (typeof value !== "string") return fallback;
  const v = value.trim();
  if (HEX_RE.test(v)) return v.toLowerCase();
  if (/^[0-9a-fA-F]{6}$/.test(v)) return `#${v.toLowerCase()}`;
  return fallback;
}

/** Fill missing AI fields so older previews still render. */
export function withContentDefaults(
  raw: Partial<ConteudoSite> | null | undefined,
  fallbacks?: { cidade?: string; estilo?: EstiloSite },
): ConteudoSite {
  const estilo = fallbacks?.estilo || "Limpo Corporativo";
  const palette =
    estilo === "Moderno Escuro"
      ? { corPrimaria: "#0f766e", corSecundaria: "#fbbf24" }
      : estilo === "Acolhedor Local"
        ? { corPrimaria: "#0d9488", corSecundaria: "#f59e0b" }
        : { corPrimaria: "#0e7490", corSecundaria: "#64748b" };

  const servicos = Array.isArray(raw?.servicos) ? raw!.servicos : [];
  const diferenciais = Array.isArray(raw?.diferenciais)
    ? raw!.diferenciais
    : [];
  const depoimentos = Array.isArray(raw?.depoimentos)
    ? raw!.depoimentos
    : [];
  const faq = Array.isArray(raw?.faq) ? raw!.faq : [];

  return {
    headline: String(raw?.headline || "Sua marca no Google, pronta para vender"),
    subheadline: String(
      raw?.subheadline ||
        "Atendimento local, presença profissional e conversão pelo WhatsApp.",
    ),
    sobreNos: String(
      raw?.sobreNos ||
        "Empresa local com atendimento próximo, qualidade consistente e foco em resultado.",
    ),
    servicos: servicos.slice(0, 4).map((s) => ({
      titulo: String(s?.titulo || "Serviço"),
      descricao: String(s?.descricao || ""),
    })),
    diferenciais: (diferenciais.length
      ? diferenciais
      : ["Atendimento rápido", "Qualidade garantida", "Suporte local"]
    )
      .slice(0, 3)
      .map(String),
    ctaTexto: String(raw?.ctaTexto || "Falar no WhatsApp"),
    depoimentos: (
      depoimentos.length
        ? depoimentos
        : [
            {
              nome: "Cliente local",
              cargo: `Morador de ${fallbacks?.cidade || "sua cidade"}`,
              texto:
                "Atendimento ágil e resultado acima do esperado. Recomendo de olhos fechados.",
            },
            {
              nome: "Parceiro comercial",
              cargo: "Empresário",
              texto:
                "Profissionalismo do início ao fim. Ficou fácil indicar para minha rede.",
            },
            {
              nome: "Cliente recorrente",
              cargo: "Cliente frequente",
              texto:
                "Sempre que preciso, resolvem rápido e com cuidado. Virei fã.",
            },
          ]
    )
      .slice(0, 3)
      .map((d) => ({
        nome: String(d?.nome || "Cliente"),
        cargo: String(d?.cargo || "Cliente local"),
        texto: String(d?.texto || ""),
      })),
    faq: (
      faq.length
        ? faq
        : [
            {
              pergunta: "Como faço um orçamento?",
              resposta:
                "Chame no WhatsApp com o serviço desejado e retornamos com valores e prazo.",
            },
            {
              pergunta: "Atendem na minha região?",
              resposta: `Sim — cobrimos ${fallbacks?.cidade || "a região"} e arredores com suporte local.`,
            },
            {
              pergunta: "Qual o prazo médio?",
              resposta:
                "Depende do serviço, mas alinhamos prazo claro antes de começar.",
            },
            {
              pergunta: "Aceitam pagamento parcelado?",
              resposta:
                "Combinamos a melhor forma no atendimento — pergunte no WhatsApp.",
            },
          ]
    )
      .slice(0, 4)
      .map((f) => ({
        pergunta: String(f?.pergunta || "Pergunta"),
        resposta: String(f?.resposta || ""),
      })),
    corPrimaria: normalizeHex(raw?.corPrimaria, palette.corPrimaria),
    corSecundaria: normalizeHex(raw?.corSecundaria, palette.corSecundaria),
  };
}
