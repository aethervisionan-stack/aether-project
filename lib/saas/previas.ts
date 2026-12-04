/** Quick affiliate previews — niche defaults + helpers (pt-BR). */

import {
  estiloFromArquitetura,
  type ArquiteturaSite,
  type ObjetivoSite,
  type PaletaPreset,
} from "@/lib/saas/personalization";
import {
  withContentDefaults,
  type ConteudoSite,
  type EstiloSite,
} from "@/lib/saas/types";

export const STATUS_PREVIA = "preview" as const;

export type NichoPreviaId =
  | "restaurante"
  | "barbearia"
  | "salao"
  | "clinica"
  | "pet"
  | "padaria"
  | "cafe"
  | "oficina"
  | "loja"
  | "delivery";

export type NichoPrevia = {
  id: NichoPreviaId;
  label: string;
  blurb: string;
  objetivo: ObjetivoSite;
  arquitetura: ArquiteturaSite;
  paletaPreset: PaletaPreset;
  modoPrincipal: "site" | "loja";
  headline: (nome: string, cidade: string) => string;
  subheadline: (nome: string, cidade: string) => string;
  sobre: (nome: string, cidade: string) => string;
  servicos: { titulo: string; descricao: string }[];
  diferenciais: string[];
  catalogo?: {
    nome: string;
    preco: number;
    categoria: string;
    descricao?: string;
  }[];
  cta: string;
};

export const NICHOS_PREVIA: readonly NichoPrevia[] = [
  {
    id: "restaurante",
    label: "Restaurante",
    blurb: "Cardápio, delivery e reservas pelo WhatsApp.",
    objetivo: "catalogo",
    arquitetura: "impacto_local",
    paletaPreset: "vermelho_apetite",
    modoPrincipal: "loja",
    headline: (n, c) => `${n} — sabor de verdade em ${c}`,
    subheadline: () =>
      "Pratos feitos na hora, delivery rápido e atendimento no WhatsApp.",
    sobre: (n, c) =>
      `O ${n} é referência em ${c}: ingredientes frescos, porções generosas e um cardápio pensado para o dia a dia e ocasiões especiais.`,
    servicos: [
      {
        titulo: "Delivery rápido",
        descricao: "Pedidos pelo site com confirmação no WhatsApp.",
      },
      {
        titulo: "Marmitas e combos",
        descricao: "Opções práticas para almoço e jantar.",
      },
      {
        titulo: "Eventos e encomendas",
        descricao: "Cardápio especial sob consulta.",
      },
    ],
    diferenciais: [
      "Cardápio atualizado",
      "Entrega na região",
      "Atendimento humano",
    ],
    catalogo: [
      {
        nome: "Prato do dia",
        preco: 32.9,
        categoria: "Pratos",
        descricao: "Executivo completo com bebida.",
      },
      {
        nome: "Combo família",
        preco: 89.9,
        categoria: "Combos",
        descricao: "Serve até 4 pessoas.",
      },
      {
        nome: "Sobremesa da casa",
        preco: 18.9,
        categoria: "Sobremesas",
      },
      {
        nome: "Suco natural",
        preco: 12.9,
        categoria: "Bebidas",
      },
    ],
    cta: "Pedir no WhatsApp",
  },
  {
    id: "barbearia",
    label: "Barbearia",
    blurb: "Agenda, cortes e combos com visual clean.",
    objetivo: "agendamento",
    arquitetura: "tech_conversao",
    paletaPreset: "preto_gourmet",
    modoPrincipal: "site",
    headline: (n) => `${n} — corte preciso, estilo seu`,
    subheadline: (n, c) =>
      `Barbearia em ${c} com horário marcado e atendimento sem fila.`,
    sobre: (n, c) =>
      `Na ${n}, cada cliente sai com o visual alinhado. Ambiente moderno em ${c}, produtos de qualidade e profissionais experientes.`,
    servicos: [
      {
        titulo: "Corte masculino",
        descricao: "Acabamento na navalha e consulta de estilo.",
      },
      {
        titulo: "Barba completa",
        descricao: "Toalha quente, óleo e alinhamento.",
      },
      {
        titulo: "Combo corte + barba",
        descricao: "Pacote completo com desconto.",
      },
    ],
    diferenciais: ["Horário marcado", "Ambiente premium", "Produtos top"],
    cta: "Agendar no WhatsApp",
  },
  {
    id: "salao",
    label: "Salão de beleza",
    blurb: "Beleza, agendamento e pacotes.",
    objetivo: "agendamento",
    arquitetura: "editorial_luxo",
    paletaPreset: "azul_confianca",
    modoPrincipal: "site",
    headline: (n) => `${n} — beleza com hora marcada`,
    subheadline: () =>
      "Cabelo, unhas e estética com atendimento personalizado.",
    sobre: (n, c) =>
      `O ${n} oferece cuidado completo em ${c}: profissionais especializados, produtos selecionados e agenda organizada pelo WhatsApp.`,
    servicos: [
      {
        titulo: "Corte e finalização",
        descricao: "Corte, hidratação e styling.",
      },
      {
        titulo: "Coloração",
        descricao: "Mechas, tonalização e correção.",
      },
      {
        titulo: "Manicure & pedicure",
        descricao: "Acabamento impecável.",
      },
    ],
    diferenciais: ["Agenda online", "Produtos premium", "Ambiente acolhedor"],
    cta: "Agendar horário",
  },
  {
    id: "clinica",
    label: "Clínica / saúde",
    blurb: "Confiança, agendamento e autoridade.",
    objetivo: "agendamento",
    arquitetura: "editorial_luxo",
    paletaPreset: "azul_confianca",
    modoPrincipal: "site",
    headline: (n, c) => `${n} — cuidado de verdade em ${c}`,
    subheadline: () =>
      "Atendimento humanizado, profissionais qualificados e agenda fácil.",
    sobre: (n, c) =>
      `A ${n} cuida de você em ${c} com foco em acolhimento, clareza e resultados. Agende sua avaliação pelo WhatsApp.`,
    servicos: [
      {
        titulo: "Consulta / avaliação",
        descricao: "Primeiro atendimento com plano personalizado.",
      },
      {
        titulo: "Acompanhamento",
        descricao: "Retornos e suporte contínuo.",
      },
      {
        titulo: "Orientação familiar",
        descricao: "Dúvidas e encaminhamentos.",
      },
    ],
    diferenciais: ["Profissionais qualificados", "Horários flexíveis", "Local acessível"],
    cta: "Agendar avaliação",
  },
  {
    id: "pet",
    label: "Pet shop",
    blurb: "Banho, tosa e produtos com carinho.",
    objetivo: "catalogo",
    arquitetura: "impacto_local",
    paletaPreset: "laranja_energia",
    modoPrincipal: "loja",
    headline: (n) => `${n} — seu pet bem cuidado`,
    subheadline: (n, c) =>
      `Banho, tosa e produtos em ${c} com horário marcado.`,
    sobre: (n, c) =>
      `No ${n}, cada pet é tratado com carinho. Equipe experiente em ${c}, ambiente seguro e produtos selecionados.`,
    servicos: [
      {
        titulo: "Banho e tosa",
        descricao: "Higiene completa com horário marcado.",
      },
      {
        titulo: "Produtos e rações",
        descricao: "Linha premium e sob consulta.",
      },
      {
        titulo: "Taxi pet",
        descricao: "Buscamos e levamos na região (consulte).",
      },
    ],
    diferenciais: ["Equipe carinhosa", "Horário marcado", "Produtos top"],
    catalogo: [
      {
        nome: "Banho completo",
        preco: 69.9,
        categoria: "Serviços",
        descricao: "Higiene + secagem.",
      },
      {
        nome: "Tosa higiênica",
        preco: 49.9,
        categoria: "Serviços",
      },
      {
        nome: "Combo banho + tosa",
        preco: 99.9,
        categoria: "Combos",
      },
      {
        nome: "Ração premium 1kg",
        preco: 39.9,
        categoria: "Produtos",
      },
    ],
    cta: "Falar no WhatsApp",
  },
  {
    id: "padaria",
    label: "Padaria",
    blurb: "Pães frescos, encomendas e delivery.",
    objetivo: "catalogo",
    arquitetura: "impacto_local",
    paletaPreset: "vermelho_apetite",
    modoPrincipal: "loja",
    headline: (n, c) => `${n} — fresquinho todo dia em ${c}`,
    subheadline: () =>
      "Pães, salgados e doces com encomenda pelo WhatsApp.",
    sobre: (n, c) =>
      `A ${n} produz todos os dias em ${c}: massa fresca, café da manhã completo e encomendas para eventos.`,
    servicos: [
      {
        titulo: "Padaria do dia",
        descricao: "Pães, bolos e salgados frescos.",
      },
      {
        titulo: "Encomendas",
        descricao: "Festas e cafés corporativos.",
      },
      {
        titulo: "Delivery",
        descricao: "Entrega na região (consulte).",
      },
    ],
    diferenciais: ["Produção diária", "Encomendas", "Preço justo"],
    catalogo: [
      { nome: "Pão francês (kg)", preco: 18.9, categoria: "Pães" },
      { nome: "Croissant", preco: 9.9, categoria: "Salgados" },
      { nome: "Bolo caseiro", preco: 45.0, categoria: "Doces" },
      { nome: "Café com leite", preco: 7.5, categoria: "Bebidas" },
    ],
    cta: "Encomendar no WhatsApp",
  },
  {
    id: "cafe",
    label: "Café / cafeteria",
    blurb: "Cardápio leve e visual acolhedor.",
    objetivo: "catalogo",
    arquitetura: "editorial_luxo",
    paletaPreset: "preto_gourmet",
    modoPrincipal: "loja",
    headline: (n) => `${n} — café, conversa e sabor`,
    subheadline: () =>
      "Bebidas especiais, lanches e um cantinho pra pausar.",
    sobre: (n, c) =>
      `No ${n}, o café é ritual. Ambiente acolhedor em ${c}, grãos selecionados e cardápio para qualquer hora do dia.`,
    servicos: [
      {
        titulo: "Espressos e especiais",
        descricao: "Métodos e blends da casa.",
      },
      {
        titulo: "Brunch e lanches",
        descricao: "Opções doces e salgadas.",
      },
      {
        titulo: "Para viagem",
        descricao: "Peça pelo WhatsApp e retire.",
      },
    ],
    diferenciais: ["Ambiente aconchegante", "Grãos selecionados", "Wi‑Fi"],
    catalogo: [
      { nome: "Cappuccino", preco: 14.9, categoria: "Bebidas" },
      { nome: "Pão na chapa", preco: 12.9, categoria: "Lanches" },
      { nome: "Brownie", preco: 16.9, categoria: "Doces" },
      { nome: "Combo café + bolo", preco: 24.9, categoria: "Combos" },
    ],
    cta: "Pedir no WhatsApp",
  },
  {
    id: "oficina",
    label: "Oficina / serviços",
    blurb: "Orçamentos rápidos e confiança local.",
    objetivo: "orcamentos",
    arquitetura: "impacto_local",
    paletaPreset: "laranja_energia",
    modoPrincipal: "site",
    headline: (n, c) => `${n} — solução rápida em ${c}`,
    subheadline: () =>
      "Diagnóstico claro, orçamento no WhatsApp e serviço com garantia.",
    sobre: (n, c) =>
      `A ${n} atende ${c} com transparência: prazo combinado, peças de qualidade e comunicação direta pelo WhatsApp.`,
    servicos: [
      {
        titulo: "Diagnóstico",
        descricao: "Avaliamos e explicamos o problema.",
      },
      {
        titulo: "Manutenção",
        descricao: "Serviço completo com garantia.",
      },
      {
        titulo: "Emergência",
        descricao: "Atendimento ágil (consulte disponibilidade).",
      },
    ],
    diferenciais: ["Orçamento claro", "Garantia", "Atendimento local"],
    cta: "Pedir orçamento",
  },
  {
    id: "loja",
    label: "Loja / varejo",
    blurb: "Vitrine digital e catálogo de produtos.",
    objetivo: "catalogo",
    arquitetura: "tech_conversao",
    paletaPreset: "azul_confianca",
    modoPrincipal: "loja",
    headline: (n, c) => `${n} — o melhor de ${c} online`,
    subheadline: () =>
      "Catálogo atualizado, preços claros e pedido no WhatsApp.",
    sobre: (n, c) =>
      `A ${n} leva o varejo de ${c} para o digital: vitrine organizada, atendimento rápido e retirada ou entrega.`,
    servicos: [
      {
        titulo: "Catálogo digital",
        descricao: "Produtos com foto e preço.",
      },
      {
        titulo: "Encomendas",
        descricao: "Reserve e retire na loja.",
      },
      {
        titulo: "Delivery",
        descricao: "Entrega na região (consulte).",
      },
    ],
    diferenciais: ["Preços claros", "Estoque local", "Atendimento ágil"],
    catalogo: [
      {
        nome: "Produto destaque",
        preco: 79.9,
        categoria: "Destaques",
        descricao: "Mais pedido da semana.",
      },
      { nome: "Kit promoção", preco: 129.9, categoria: "Kits" },
      { nome: "Acessório", preco: 39.9, categoria: "Acessórios" },
      { nome: "Lançamento", preco: 99.9, categoria: "Novidades" },
    ],
    cta: "Comprar no WhatsApp",
  },
  {
    id: "delivery",
    label: "Delivery / iFood style",
    blurb: "Layout Express estilo delivery.",
    objetivo: "catalogo",
    arquitetura: "impacto_local",
    paletaPreset: "vermelho_apetite",
    modoPrincipal: "loja",
    headline: (n) => `${n} — peça agora, receba rápido`,
    subheadline: () =>
      "Cardápio claro, combos e confirmação no WhatsApp.",
    sobre: (n, c) =>
      `O ${n} entrega em ${c} com agilidade: cardápio digital, combos e acompanhamento do pedido pelo WhatsApp.`,
    servicos: [
      {
        titulo: "Delivery próprio",
        descricao: "Sem taxa abusiva de apps (consulte).",
      },
      {
        titulo: "Combos do dia",
        descricao: "Promoções rotativas.",
      },
      {
        titulo: "Pedidos em grupo",
        descricao: "Ideal para escritório e família.",
      },
    ],
    diferenciais: ["Entrega rápida", "Cardápio claro", "Preço justo"],
    catalogo: [
      { nome: "Combo individual", preco: 29.9, categoria: "Combos" },
      { nome: "Combo casal", preco: 54.9, categoria: "Combos" },
      { nome: "Acompanhamento", preco: 12.9, categoria: "Extras" },
      { nome: "Bebida 350ml", preco: 8.9, categoria: "Bebidas" },
    ],
    cta: "Pedir agora",
  },
] as const;

export function getNichoPrevia(id: string | null | undefined): NichoPrevia {
  const found = NICHOS_PREVIA.find((n) => n.id === id);
  return found || NICHOS_PREVIA[0];
}

export function parseNichoPreviaId(raw: unknown): NichoPreviaId {
  const v = String(raw || "")
    .trim()
    .toLowerCase();
  const hit = NICHOS_PREVIA.find((n) => n.id === v);
  return hit ? hit.id : "restaurante";
}

export function slugifyPrevia(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 40);
}

export function makePreviaSlug(nome: string): string {
  const base = slugifyPrevia(nome) || "previa";
  const alphabet = "abcdefghijklmnopqrstuvwxyz23456789";
  let suffix = "";
  for (let i = 0; i < 4; i++) {
    suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `${base}-${suffix}`;
}

export type BuildPreviaInput = {
  nomeEmpresa: string;
  nichoId: NichoPreviaId;
  corPrimaria?: string;
  corSecundaria?: string;
  paletaPreset?: PaletaPreset;
  whatsapp?: string;
  cidade?: string;
  afiliadoRef: string;
  afiliadoId: string;
  comissaoCentavos: number;
  previaSlug: string;
};

export function buildPreviaConteudo(input: BuildPreviaInput): {
  conteudo: ConteudoSite;
  estilo: EstiloSite;
  cidade: string;
  whatsapp: string;
  dominio: string;
} {
  const nicho = getNichoPrevia(input.nichoId);
  const cidade = String(input.cidade || "").trim() || "sua cidade";
  const whatsapp =
    String(input.whatsapp || "")
      .replace(/\D+/g, "")
      .trim() || "5500000000000";
  const nome = String(input.nomeEmpresa || "").trim() || "Seu negócio";
  const estilo = estiloFromArquitetura(nicho.arquitetura);
  const paleta = input.paletaPreset || nicho.paletaPreset;

  const catalogo =
    nicho.modoPrincipal === "loja" && nicho.catalogo
      ? nicho.catalogo.map((item, i) => ({
          id: `previa-${nicho.id}-${i + 1}`,
          nome: item.nome,
          preco: item.preco,
          categoria: item.categoria,
          descricao: item.descricao || "",
          imagemUrl: "",
          destaque: i === 0,
        }))
      : [];

  const conteudo = withContentDefaults(
    {
      headline: nicho.headline(nome, cidade),
      subheadline: nicho.subheadline(nome, cidade),
      sobreNos: nicho.sobre(nome, cidade),
      servicos: nicho.servicos,
      diferenciais: nicho.diferenciais,
      ctaTexto: nicho.cta,
      objetivo: nicho.objetivo,
      arquitetura: nicho.arquitetura,
      paletaPreset: paleta,
      corPrimaria: input.corPrimaria,
      corSecundaria: input.corSecundaria,
      modoPrincipal: nicho.modoPrincipal,
      tipoSite: nicho.modoPrincipal === "loja" ? "completo" : "vitrine",
      catalogo,
      layout_tipo:
        nicho.id === "delivery" ? "ifood-express" : undefined,
      afiliado_ref: input.afiliadoRef,
      afiliado_id: input.afiliadoId,
      comissao_afiliado_centavos: input.comissaoCentavos,
      comissao_status: "pendente",
      is_previa: true,
      previa_slug: input.previaSlug,
      nicho: nicho.id,
      enderecoSugestao: cidade !== "sua cidade" ? cidade : "",
      horarioFuncionamento: "Seg–Sáb · 09h–19h",
      urgenciaTexto: "Prévia demonstrativa — ative para publicar de verdade.",
      depoimentos: [
        {
          nome: "Cliente local",
          cargo: `Morador de ${cidade}`,
          texto: `Atendimento excelente da ${nome}. Recomendo!`,
        },
        {
          nome: "Parceiro",
          cargo: "Indicação",
          texto: "Site claro, pedido fácil e resposta rápida no WhatsApp.",
        },
      ],
      faq: [
        {
          pergunta: "Isso é o site oficial?",
          resposta:
            "Esta é uma prévia demonstrativa montada pelo parceiro Vitrine. Ao ativar, o domínio e o conteúdo passam a ser oficiais.",
        },
        {
          pergunta: "Como ativo?",
          resposta:
            "Toque em “Gostei! Quero ativar” para concluir domínio e pagamento. A comissão do parceiro já está vinculada.",
        },
      ],
    } as Partial<ConteudoSite> & {
      afiliado_id?: string;
      is_previa?: boolean;
      previa_slug?: string;
      nicho?: string;
    },
    { cidade, estilo },
  );

  // Preserve previa metadata even if withContentDefaults strips unknown keys.
  const enriched = {
    ...conteudo,
    afiliado_id: input.afiliadoId,
    is_previa: true,
    previa_slug: input.previaSlug,
    nicho: nicho.id,
  } as ConteudoSite & {
    afiliado_id: string;
    is_previa: boolean;
    previa_slug: string;
    nicho: string;
  };

  const dominioBase = slugifyPrevia(nome) || "loja";
  return {
    conteudo: enriched,
    estilo,
    cidade: cidade === "sua cidade" ? "" : cidade,
    whatsapp: whatsapp === "5500000000000" ? "" : whatsapp,
    dominio: `${dominioBase}.com.br`,
  };
}

export function isStatusPrevia(status: string | null | undefined): boolean {
  const v = String(status || "")
    .trim()
    .toLowerCase();
  return v === "preview" || v === "previa";
}

export function previaPublicPath(slug: string, ref?: string): string {
  const base = `/previa/${encodeURIComponent(slug)}`;
  if (!ref) return base;
  return `${base}?ref=${encodeURIComponent(ref)}`;
}

export function previaAtivarPath(slug: string, ref: string): string {
  return `/previa/${encodeURIComponent(slug)}?ref=${encodeURIComponent(ref)}&ativar=1`;
}

export function previaWizardPath(siteId: string, ref: string): string {
  return `/afiliados/previa/${encodeURIComponent(siteId)}/completar?ref=${encodeURIComponent(ref)}`;
}
