"use client";

import {
  BookOpen,
  Check,
  Clapperboard,
  Copy,
  Eye,
  ExternalLink,
  Globe2,
  GraduationCap,
  LayoutDashboard,
  Loader2,
  LogOut,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  Radar,
  RefreshCw,
  Store,
  Share2,
  Target,
  Settings,
  Trash2,
  Trophy,
  User,
  Users,
  Utensils,
  Wallet,
  ImagePlus,
  Wand2,
  X,
  Zap,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Icon3D } from "@/components/ui/Icon3D";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AffiliatePriceAnchorCard } from "@/components/saas/AffiliatePriceAnchorCard";
import { AffiliatePricingSelector } from "@/components/saas/AffiliatePricingSelector";
import { AfiliadosLiveChatWidget } from "@/components/saas/AfiliadosLiveChatWidget";
import { ClientAuthPanel } from "@/components/saas/ClientAuthPanel";
import { LowTicketPricingConfigurator } from "@/components/saas/LowTicketPricingConfigurator";
import { CopysCampeasPanel } from "@/components/saas/CopysCampeasPanel";
import { KitCriativosParceiros } from "@/components/saas/KitCriativosParceiros";
import { ImportarCardapioButton } from "@/components/saas/ImportarCardapioButton";
import {
  HunterModeSwitch,
  type HunterProspectMode,
} from "@/components/saas/HunterProspectingPanels";
import {
  HunterDatabasePanel,
  type HunterLeadSalvo,
} from "@/components/saas/HunterDatabasePanel";
import type { PaginacaoNacionalDados } from "@/components/saas/PaginacaoNacional";
import { foldLocal, UFS_FILTRO } from "@/lib/saas/estado-loja";
import {
  catalogoFromImport,
  contarItensImportados,
  type CardapioImportado,
} from "@/lib/saas/cardapio-importado";
import { MentorIAPartnersWidget } from "@/components/saas/MentorIAPartnersWidget";
import { VipEvolutionBadge } from "@/components/saas/VipEvolutionBadge";
import { VitrineLogo } from "@/components/VitrineLogo";
import { VitrineShellHeader, vt } from "@/components/saas/VitrineShell";
import {
  buildEstrategiasEstudio,
  ESTUDIO_MATERIAL_TYPES,
  type EstrategiaGrupo,
  type EstudioMaterialType,
} from "@/lib/saas/estudio-ia-partners";
import {
  buildCopysCampeas,
  buildScriptsVenda,
  buildTreinamentoModulos,
  CARTAOZINHO_IMPRESSO_OFICIAL,
  CHECKLIST_FECHAMENTO_24H,
  type ChecklistAcao,
} from "@/lib/saas/treinamento-parceiros";

const HunterGlobalMap = dynamic(
  () => import("@/components/saas/HunterGlobalMap"),
  {
    ssr: false,
    loading: () => (
      <div
        className="relative z-0 flex items-center justify-center overflow-hidden rounded-2xl border border-zinc-200 bg-[#FAFAFA] text-[13px] text-zinc-500"
        style={{ height: 520, minHeight: 520, width: "100%" }}
      >
        Carregando mapa…
      </div>
    ),
  },
);
import {
  BONUS_INDICACAO_CENTAVOS,
  BONUS_INDICACAO_PCT,
  CDC_ART_49_EXPLICACAO_SAQUE,
  CDC_ART_49_PARAGRAFO_UNICO,
  CDC_ART_49_TEXTO,
  COMISSAO_GARANTIA_DIAS,
  COMISSAO_MENSAL_RECORRENTE_REAIS,
  displayNomeAfiliado,
  formatAffiliatePricingWhatsApp,
  formatBRLFromCentavos,
  iniciaisNome,
  persistAfiliadoRefClient,
  labelTrimestreAtual,
  PODIO_PREMIOS,
  RANKING_EMPTY_STATE_PT,
  RANKING_PREMIACAO_BADGE,
  RANKING_PREMIACAO_COPY,
  COMISSAO_MENSAL_RECORRENTE_CENTAVOS,
  STRIPE_TAXA_OPERACIONAL,
  PRECO_MENSAL_CENTAVOS,
  PLATFORM_FLOOR_MENSAL_REAIS,
  readAfiliadoPricingPrefsClient,
  readConviteParceiroClient,
  resolveAffiliateCustomPricing,
  type AffiliateDomainType,
  VIP_NIVEIS,
  vipBannerStyle,
  type AffiliatePricingSnapshot,
  type AfiliadoClienteRow,
  type AfiliadoConvidadoRow,
  type AfiliadoRecord,
  type AfiliadoSaqueRecord,
  type ExtratoRedeEntry,
  type PartnerCommissionHistoryItem,
  type PixTipo,
  type RankingAfiliadoRow,
  type VipNivel,
  type VipNivelId,
  type VipProgresso,
  type VipResgateRecord,
} from "@/lib/saas/afiliados";
import { compressImageFile } from "@/lib/saas/compress-image";
import { photosForPreviaNicho } from "@/lib/saas/niche-photos";
import {
  NICHOS_PREVIA,
  parseNichoPreviaId,
  type NichoPreviaId,
} from "@/lib/saas/previas";
import { withEditarParam } from "@/lib/saas/nicho-chips";
import {
  HUNTER_PRODUTO_NICHOS,
  hunterProdutoNichoById,
  montarFilaAutoScan,
  lerOffsetAutoScan,
  salvarOffsetAutoScan,
  AVISO_MOTOR_OSM,
  type AutoScanEscopo,
  type AutoScanLimite,
} from "@/lib/hunter/autoScanBrasil";
import {
  PALETAS_ALTA_CONVERSAO,
  type PaletaPreset,
} from "@/lib/saas/personalization";
import {
  HUNTER_PAISES,
  buscaCardapioGoogle,
  buscaWhatsappInstagram,
  chanceMigracaoLead,
  classificarWhatsappBrasil,
  dominioLeadCardapio,
  leadTemLinkCardapio,
  normalizarUrlConcorrente,
  prioridadeLeadHunter,
  textoEconomiaHunter,
  tipoEconomiaHunter,
  valorEconomiaHunter,
  type HunterConcorrenciaKpis,
  type HunterPaisCode,
  type OportunidadeConcorrencia,
} from "@/lib/saas/hunter-concorrencia";
import {
  FILA_TURBO_MAX,
  type FilaTurboItem,
} from "@/lib/saas/fila-turbo";
import {
  RADAR_PAISES,
  RADAR_POLOS,
  type RadarCliente,
  type RadarPaisCode,
} from "@/lib/saas/radar-clientes";
import { createSupabaseBrowserClient } from "@/lib/saas/supabase-browser";
import {
  OFFICIAL_APP_URL,
  isDeadVercelAppUrl,
  isLocalHostUrl,
  isUsablePublicAppUrl,
} from "@/lib/site";

type PreviaListItem = {
  id: string;
  slug: string;
  nome_empresa: string;
  nicho: string;
  nichoLabel: string;
  cidade: string;
  whatsapp: string;
  corPrimaria: string;
  status_pagamento: string;
  afiliado_ref: string;
  afiliado_id: string;
  comissao_centavos: number;
  created_label: string;
  link_previa: string;
  link_ativar: string;
  link_wizard: string;
  domain_type?: AffiliateDomainType | string;
  setup_fee?: number;
  setup_fee_centavos?: number;
};

type Stats = {
  sitesCriados: number;
  emNegociacao: number;
  vendasAtivadas: number;
  previasGeradas?: number;
  sitesGerados?: number;
  parceirosConvidados?: number;
  faturamentoTotalCentavos?: number;
  faturamentoTotalLabel?: string;
  saldoCentavos: number;
  saldoLabel: string;
  saldoDisponivelCentavos?: number;
  saldoDisponivelLabel?: string;
  saldoEmLiberacaoCentavos?: number;
  saldoEmLiberacaoLabel?: string;
  garantiaDias?: number;
  cdcArt49Texto?: string;
  cdcArt49ParagrafoUnico?: string;
  cdcArt49Explicacao?: string;
  solicitadoCentavos: number;
  solicitadoLabel: string;
  comissaoPorVendaCentavos: number;
  comissaoPorVendaLabel: string;
  ganhosRedeCentavos?: number;
  ganhosRedeLabel?: string;
};

type RedePayload = {
  convidados: AfiliadoConvidadoRow[];
  parceirosConvidados: number;
  vendasRede: number;
  ganhosRedeCentavos: number;
  ganhosRedeLabel: string;
  extrato: ExtratoRedeEntry[];
  bonusPorVendaCentavos: number;
  bonusPorVendaLabel: string;
  bonusPct: number;
};

type VipPayload = VipProgresso & {
  niveis: VipNivel[];
  resgates: VipResgateRecord[];
  resgatesPersisted: boolean;
};

type RankingPayload = {
  periodoLabel?: string;
  mesLabel: string;
  source: "real";
  badge?: string;
  copy?: string;
  emptyState?: string;
  rows: RankingAfiliadoRow[];
  podio: {
    posicao: 1 | 2 | 3;
    label: string;
    premioCentavos: number;
    premioLabel: string;
  }[];
};

type MePayload = {
  afiliado: AfiliadoRecord;
  tableReady: boolean;
  warning?: string | null;
  stats: Stats;
  rede?: RedePayload;
  vip?: VipPayload;
  ranking?: RankingPayload;
  clientes: AfiliadoClienteRow[];
  previas?: PreviaListItem[];
  saques: AfiliadoSaqueRecord[];
  historicoComissoes?: PartnerCommissionHistoryItem[];
  error?: string;
};

const PIX_OPTIONS: { value: PixTipo; label: string }[] = [
  { value: "cpf", label: "CPF" },
  { value: "email", label: "E-mail" },
  { value: "telefone", label: "Telefone" },
  { value: "aleatoria", label: "Aleatória" },
];

type DashTab =
  | "visao"
  | "criar"
  | "concorrencia"
  | "hunter"
  | "estudio"
  | "treinamento"
  | "kit"
  | "previas"
  | "ganhos"
  | "indique"
  | "ranking"
  | "perfil";

function templateWhatsappHunter(valorAtivacao: number): string {
  const oferta =
    Number(valorAtivacao) === 0
      ? "Hoje consigo liberar implantação R$ 0 (GRÁTIS) + 30 dias grátis pra testar (depois R$ 70/mês fixos, 0% de comissão)"
      : `Hoje a implantação fica R$ ${Number(valorAtivacao).toLocaleString("pt-BR")} + 30 dias pra testar (depois R$ 70/mês fixos, 0% de comissão)`;
  return `Oi, {{nome}}! Tudo bem?

Montei um site modelo da {{nome}} em {{cidade}} — cardápio HD, pedidos e Pix direto. ${oferta}.

👉 {{link}}

Quer que eu te mostre no celular agora?`;
}

const DEFAULT_WHATSAPP_MODELO_TEMPLATE = templateWhatsappHunter(0);

const HUNTER_CIDADES_SUGESTAO = [
  "Bauru",
  "São Paulo",
  "Marília",
  "Campinas",
  "Rio de Janeiro",
  "Curitiba",
  "Belo Horizonte",
] as const;

function oportunidadeSemSite(item: OportunidadeConcorrencia): boolean {
  if (item.siteExpirado) return true;
  if (typeof item.semSite === "boolean") return item.semSite;
  const nome = String(item.plataformaDetectada || item.concorrenteNome || "");
  return !item.concorrenteUrl || /sem site/i.test(nome);
}

function whatsappStatusLead(telefone: string, status?: string) {
  if (status === "valido" || status === "fixo" || status === "sem_numero") {
    return status;
  }
  return classificarWhatsappBrasil(telefone);
}

function prioridadeLinkHunter(item: OportunidadeConcorrencia): number {
  if (item.siteExpirado) return 0;
  return prioridadeLeadHunter(item);
}

function scriptMigracao(item: OportunidadeConcorrencia): string {
  const plataforma = String(item.plataformaDetectada || item.concorrenteNome || "o sistema atual");
  return `Oi, ${item.nome}! Vi que vocês usam ${plataforma}. A MYNEWSTORE substitui esses sistemas caros: R$ 70/mês fixos e 0% de comissão, com vitrine 4K e Pix direto. Posso te mandar uma prévia melhor da loja?`;
}

const VIP_LS_KEY = "afiliado_vip_resgates";
/** Fallback when pricing prefs not yet hydrated — locked R$20 eternal */
const COMISSAO_ETERNA_REAIS_DEFAULT = COMISSAO_MENSAL_RECORRENTE_REAIS;

const MANUAL_PREVIEW_NICHES: ReadonlyArray<{
  id: NichoPreviaId | "outro";
  label: string;
}> = [
  { id: "hamburgueria", label: "Hamburgueria" },
  { id: "pizzaria", label: "Pizzaria" },
  { id: "acai", label: "Açaí" },
  { id: "marmitaria", label: "Marmitaria" },
  { id: "bebidas", label: "Disk Bebidas" },
  { id: "sushi", label: "Sushi" },
  { id: "salao", label: "Salão & Beleza" },
  { id: "barbearia", label: "Barbearia" },
  { id: "pet", label: "Pet Shop" },
  { id: "outro", label: "Outro" },
];

const card = vt.cardFlush;
const labelMuted = vt.label;
const titleTight = "tracking-tight text-zinc-900";
const btnPill = vt.btn;
const btnBlue = `${btnPill} bg-[#18181B] text-white hover:bg-black`;
const btnDark = vt.btnDark;
const btnGhost = vt.btnGhost;
const inputApple = vt.input;

const DASH_TABS: {
  id: DashTab;
  label: string;
  shortLabel: string;
  Icon: LucideIcon;
}[] = [
  {
    id: "visao",
    label: "Visão Geral & Calculadora",
    shortLabel: "Visão",
    Icon: LayoutDashboard,
  },
  {
    id: "criar",
    label: "Criar Prévia Manual",
    shortLabel: "Criar",
    Icon: Zap,
  },
  {
    id: "concorrencia",
    label: "Hunter Concorrência",
    shortLabel: "Hunter",
    Icon: Target,
  },
  {
    id: "hunter",
    label: "Hunter Global Mapa",
    shortLabel: "Mapa",
    Icon: Globe2,
  },
  {
    id: "estudio",
    label: "Estúdio IA",
    shortLabel: "Estúdio",
    Icon: Wand2,
  },
  {
    id: "treinamento",
    label: "Treinamento & Scripts de Venda",
    shortLabel: "Treino",
    Icon: GraduationCap,
  },
  {
    id: "kit",
    label: "Estúdio Criativo IA & Templates",
    shortLabel: "Criativo",
    Icon: Clapperboard,
  },
  {
    id: "previas",
    label: "Minhas Prévias & Clientes",
    shortLabel: "Prévias",
    Icon: Store,
  },
  {
    id: "ganhos",
    label: "Meus Ganhos & Saque Pix",
    shortLabel: "Ganhos",
    Icon: Wallet,
  },
  {
    id: "indique",
    label: `Indique Parceiros ${BONUS_INDICACAO_PCT}%`,
    shortLabel: "Indique",
    Icon: Share2,
  },
  {
    id: "ranking",
    label: "Ranking Top 10 & VIP",
    shortLabel: "Ranking",
    Icon: Trophy,
  },
  {
    id: "perfil",
    label: "Meu Perfil & Configurações",
    shortLabel: "Perfil",
    Icon: Settings,
  },
];

const CARTAOZINHO_IMPRESSO = CARTAOZINHO_IMPRESSO_OFICIAL;

/**
 * Canonical host for prévia / partner / WhatsApp share links.
 * Prefer NEXT_PUBLIC_APP_URL when it is a public https host — never localhost / dead aliases.
 * UI nav itself must stay relative (/parceiros, /painel).
 */
function resolveClientAppOrigin(): string {
  const fromEnv = String(process.env.NEXT_PUBLIC_APP_URL || "")
    .trim()
    .replace(/\/$/, "");
  if (
    fromEnv.startsWith("http") &&
    isUsablePublicAppUrl(fromEnv) &&
    !isDeadVercelAppUrl(fromEnv)
  ) {
    return fromEnv;
  }
  return OFFICIAL_APP_URL;
}

function buildWhatsAppPreviaMsg(opts: {
  nome: string;
  cidade?: string;
  linkPrevia: string;
  pricing?: AffiliatePricingSnapshot;
}): string {
  const nome = String(opts.nome || "").trim() || "sua loja";
  const cidade = String(opts.cidade || "").trim() || "sua cidade";
  const linkPrevia = String(opts.linkPrevia || "").trim();
  const pricing =
    opts.pricing ||
    resolveAffiliateCustomPricing({
      setupFee: 0,
      domainType: "free",
    });
  const preco = formatAffiliatePricingWhatsApp(pricing);
  return `Oi, ${nome}! Tudo bem?

Montei uma prévia digital da ${nome} em ${cidade} pra você ver no celular — site/loja própria com cardápio, pedidos e presença profissional.

👉 ${linkPrevia}

No MYN: ${preco}. O cliente paga Pix direto na sua conta — sem taxa de aplicativo.

Se curtir, é só ativar. Qualquer dúvida me chama aqui!`;
}

function fileToDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Falha ao ler a imagem."));
    reader.readAsDataURL(file);
  });
}

function vipDisplayName(nivel: Pick<VipNivel, "id" | "nome">): string {
  if (/^VIP\s*\d$/i.test(nivel.nome)) return nivel.nome;
  return `VIP ${nivel.id}`;
}

function nivelProgressPct(
  nivel: VipNivel,
  vendas: number,
  atualId: VipNivelId,
): number {
  if (vendas >= (nivel.maxVendas ?? Infinity) || nivel.id < atualId) return 100;
  if (nivel.id > atualId) return 0;
  if (nivel.maxVendas == null) return 100;
  const span = Math.max(1, nivel.maxVendas - nivel.minVendas);
  const done = Math.max(0, vendas - nivel.minVendas);
  return Math.min(100, Math.round((done / span) * 100));
}

function readLocalVipResgates(codigo: string): VipResgateRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(`${VIP_LS_KEY}:${codigo}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as VipResgateRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalVipResgates(codigo: string, resgates: VipResgateRecord[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      `${VIP_LS_KEY}:${codigo}`,
      JSON.stringify(resgates),
    );
  } catch {
    /* private mode */
  }
}

function mergeResgates(
  a: VipResgateRecord[],
  b: VipResgateRecord[],
): VipResgateRecord[] {
  const map = new Map<VipNivelId, VipResgateRecord>();
  for (const r of [...a, ...b]) {
    if (!map.has(r.nivel)) map.set(r.nivel, r);
  }
  return [...map.values()].sort((x, y) => x.nivel - y.nivel);
}

function statusClienteLabel(
  row: AfiliadoClienteRow,
  comissaoLabel: string,
): string {
  const status = String(row.status_pagamento || "")
    .trim()
    .toLowerCase();
  if (status === "ativo") {
    if (row.comissao_status === "solicitado") {
      return "Ativo · Saque solicitado";
    }
    if (row.comissao_status === "pago") {
      return "Ativo · Comissão paga";
    }
    return `Ativo · ${comissaoLabel} liberados`;
  }
  if (status.includes("cancel") || status.includes("churn")) {
    return "Cancelado / churn";
  }
  if (status === "pendente") {
    return "Pendente";
  }
  return "Em negociação";
}

type TimelineItem = {
  id: string;
  title: string;
  subtitle: string;
  tone: "amber" | "emerald" | "blue" | "slate";
  when?: string;
};

function buildTimeline(
  clientes: AfiliadoClienteRow[],
  saques: AfiliadoSaqueRecord[],
  comissaoFallback: number,
  comissaoLabel: string,
): TimelineItem[] {
  const items: TimelineItem[] = [];

  for (const row of clientes) {
    if (row.status_pagamento !== "ativo") {
      items.push({
        id: `neg-${row.id}`,
        title: "Em negociação",
        subtitle: row.nome_empresa,
        tone: "amber",
        when: row.created_label,
      });
      continue;
    }
    const valor = formatBRLFromCentavos(
      row.comissao_centavos || comissaoFallback,
    );
    if (row.comissao_status === "pago") {
      items.push({
        id: `pago-${row.id}`,
        title: "Pago",
        subtitle: `${row.nome_empresa} · ${valor}`,
        tone: "slate",
        when: row.created_label,
      });
    } else if (row.comissao_status === "solicitado") {
      items.push({
        id: `sol-${row.id}`,
        title: "Transferência solicitada",
        subtitle: `${row.nome_empresa} · ${valor}`,
        tone: "blue",
        when: row.created_label,
      });
    } else {
      items.push({
        id: `disp-${row.id}`,
        title: `Disponível (${comissaoLabel})`,
        subtitle: row.nome_empresa,
        tone: "emerald",
        when: row.created_label,
      });
    }
  }

  for (const s of saques) {
    items.push({
      id: `saque-${s.id}`,
      title:
        s.status === "pago"
          ? "Pago"
          : s.status === "cancelado"
            ? "Cancelado"
            : "Transferência solicitada",
      subtitle: formatBRLFromCentavos(s.valor_centavos),
      tone: s.status === "pago" ? "slate" : "blue",
      when: s.created_at
        ? new Date(s.created_at).toLocaleDateString("pt-BR")
        : undefined,
    });
  }

  return items.slice(0, 24);
}

const toneClass: Record<TimelineItem["tone"], string> = {
  amber: "bg-amber-50 text-amber-900 ring-1 ring-inset ring-amber-200/80",
  emerald: "bg-emerald-50 text-emerald-900 ring-1 ring-inset ring-emerald-200/80",
  blue: "bg-[#F5F5F7] text-zinc-900",
  slate: "bg-transparent text-zinc-500",
};

function maskPixChave(raw: string): string {
  const chave = String(raw || "").trim();
  if (!chave) return "";
  if (chave.length <= 4) return `***${chave}`;
  return `***${chave.slice(-6)}**`;
}

const historyBadgeClass: Record<
  PartnerCommissionHistoryItem["badge_tone"],
  string
> = {
  amber:
    "bg-amber-100 text-amber-900 ring-1 ring-inset ring-amber-300/70",
  emerald:
    "bg-emerald-100 text-emerald-900 ring-1 ring-inset ring-emerald-300/70",
  blue: "bg-sky-100 text-sky-900 ring-1 ring-inset ring-sky-300/70",
  slate: "bg-zinc-100 text-zinc-600 ring-1 ring-inset ring-zinc-200/80",
};

export function AfiliadosClient() {
  const [authChecked, setAuthChecked] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userDisplayName, setUserDisplayName] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [saqueLoading, setSaqueLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [payload, setPayload] = useState<MePayload | null>(null);
  const [localResgates, setLocalResgates] = useState<VipResgateRecord[]>([]);
  const [pixTipo, setPixTipo] = useState<PixTipo | "">("");
  const [pixChave, setPixChave] = useState("");
  const [pixTitular, setPixTitular] = useState("");
  const [pixDocumento, setPixDocumento] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [lojaNome, setLojaNome] = useState("");
  const [sitesSemana, setSitesSemana] = useState(3);
  const [affiliatePricing, setAffiliatePricing] =
    useState<AffiliatePricingSnapshot>(() =>
      resolveAffiliateCustomPricing(readAfiliadoPricingPrefsClient()),
    );
  const [previaModalOpen, setPreviaModalOpen] = useState(false);
  const [previaCreating, setPreviaCreating] = useState(false);
  const [previaNome, setPreviaNome] = useState("");
  const [studioLeadNome, setStudioLeadNome] = useState("");
  const [menuImportado, setMenuImportado] = useState<CardapioImportado | null>(
    null,
  );
  const [previaNicho, setPreviaNicho] = useState<NichoPreviaId>("hamburgueria");
  const [previaNichoOutro, setPreviaNichoOutro] = useState("");
  const [previaPaleta, setPreviaPaleta] =
    useState<PaletaPreset>("vermelho_apetite");
  const [previaWhatsapp, setPreviaWhatsapp] = useState("");
  const [previaCidade, setPreviaCidade] = useState("");
  const [previaChipId, setPreviaChipId] = useState<string>("hamburgueria");
  const [previaBannerUrl, setPreviaBannerUrl] = useState("");
  const [previaBannerPreview, setPreviaBannerPreview] = useState("");
  const [previaBannerFile, setPreviaBannerFile] = useState<File | null>(null);
  const [lastPrevia, setLastPrevia] = useState<PreviaListItem | null>(null);
  const [previaDeletingId, setPreviaDeletingId] = useState<string | null>(null);
  const [previaSelectedIds, setPreviaSelectedIds] = useState<string[]>([]);
  const [previaBatchDeleting, setPreviaBatchDeleting] = useState(false);
  const [clienteSelectedIds, setClienteSelectedIds] = useState<string[]>([]);
  const [clienteDeletingId, setClienteDeletingId] = useState<string | null>(
    null,
  );
  const [clienteBatchDeleting, setClienteBatchDeleting] = useState(false);
  const [churnSelectedIds, setChurnSelectedIds] = useState<string[]>([]);
  const [churnDeletingId, setChurnDeletingId] = useState<string | null>(null);
  const [churnBatchDeleting, setChurnBatchDeleting] = useState(false);
  const [cloneStep, setCloneStep] = useState<0 | 1 | 2 | 3>(0);
  const [concProgress, setConcProgress] = useState<string | null>(null);
  const [dashTab, setDashTab] = useState<DashTab>("visao");
  const [radarPais, setRadarPais] = useState<RadarPaisCode>("BR");
  const [radarCidade, setRadarCidade] = useState("");
  const [mapResizeToken, setMapResizeToken] = useState(0);
  const [radarNichoSelect, setRadarNichoSelect] =
    useState<NichoPreviaId>("restaurante");
  const [radarNichoLivre, setRadarNichoLivre] = useState("");
  const [radarLoading, setRadarLoading] = useState(false);
  const [radarProgress, setRadarProgress] = useState<string | null>(null);
  const [radarClientes, setRadarClientes] = useState<RadarCliente[]>([]);
  const [radarSource, setRadarSource] = useState<string | null>(null);
  const [radarActionKey, setRadarActionKey] = useState<string | null>(null);
  const [hunterSelectedKey, setHunterSelectedKey] = useState<string | null>(
    null,
  );
  const [concPais, setConcPais] = useState<HunterPaisCode>("BR");
  const [concCidade, setConcCidade] = useState("");
  const [concEstadoUf, setConcEstadoUf] = useState("");
  const [concIncluirVistas, setConcIncluirVistas] = useState(false);
  const [concRodada, setConcRodada] = useState(0);
  const [concRodadaChave, setConcRodadaChave] = useState("");
  const [concLimpandoHistorico, setConcLimpandoHistorico] = useState(false);
  const [concNicho, setConcNicho] = useState("Todos os Nichos");
  const [concNichoChipId, setConcNichoChipId] = useState<string>("todos");
  const [concFiltro, setConcFiltro] = useState("");
  const [concOrdenarMigracao, setConcOrdenarMigracao] = useState(false);
  const [concDiagnostico, setConcDiagnostico] = useState<string | null>(null);
  const [concMode, setConcMode] = useState<HunterProspectMode>("hunter");
  const [hunterDbTotal, setHunterDbTotal] = useState(0);
  const [autoScanEscopo, setAutoScanEscopo] = useState<AutoScanEscopo>("completo");
  const [autoScanLimite, setAutoScanLimite] = useState<AutoScanLimite>(30);
  const [autoScanRunning, setAutoScanRunning] = useState(false);
  const [autoScanPaused, setAutoScanPaused] = useState(false);
  const [autoScanProgress, setAutoScanProgress] = useState<string | null>(null);
  const [autoScanPct, setAutoScanPct] = useState(0);
  const autoScanPausaRef = useRef(false);
  const autoScanPararRef = useRef(false);
  const [concLoading, setConcLoading] = useState(false);
  const [concCloneKey, setConcCloneKey] = useState<string | null>(null);
  const [concSource, setConcSource] = useState<string | null>(null);
  const [concKpis, setConcKpis] = useState<HunterConcorrenciaKpis | null>(null);
  const [concOportunidades, setConcOportunidades] = useState<
    OportunidadeConcorrencia[]
  >([]);
  const [concMostrar, setConcMostrar] = useState(50);
  const [concOffset, setConcOffset] = useState(0);
  const [concPresenca, setConcPresenca] = useState<"todos" | "sem" | "com">("todos");
  const [radarPresenca, setRadarPresenca] = useState<"todos" | "sem" | "com">("todos");
  const [concSomenteWhatsappCelular, setConcSomenteWhatsappCelular] =
    useState(false);
  const [radarSomenteWhatsappCelular, setRadarSomenteWhatsappCelular] =
    useState(false);
  const [hunterUrlOverride, setHunterUrlOverride] = useState<Record<string, string>>(
    {},
  );
  const [hunterPreviewByKey, setHunterPreviewByKey] = useState<
    Record<string, string>
  >({});
  const [concWaTemplate, setConcWaTemplate] = useState(
    DEFAULT_WHATSAPP_MODELO_TEMPLATE,
  );
  const [concWaTemplateCustom, setConcWaTemplateCustom] = useState(false);
  const [hunterDrawer, setHunterDrawer] = useState<
    null | "oferta" | "whatsapp" | "cardapio"
  >(null);
  const [cloneModal, setCloneModal] = useState<{
    previewUrl: string;
    whatsappLink: string;
    itensExtraidosCount: number;
    nomeEmpresa: string;
    extraidoAutomaticamente?: boolean;
    importSummary?: {
      fonte?: string;
      comFotoReal?: number;
      comFotoGerada?: number;
      bannerOk?: boolean;
      grounded?: boolean;
    } | null;
  } | null>(null);
  const [hunterCapture, setHunterCapture] = useState<{
    extraidoAutomaticamente: boolean;
    totalItens: number;
  } | null>(null);
  /** Shared Fila Turbo selection across Hunter Global + Concorrência (max 15). */
  const [filaSelectedKeys, setFilaSelectedKeys] = useState<string[]>([]);
  const [filaPreparing, setFilaPreparing] = useState(false);
  const [filaQueue, setFilaQueue] = useState<FilaTurboItem[]>([]);
  const [filaIndex, setFilaIndex] = useState(0);
  const [filaMessageDraft, setFilaMessageDraft] = useState("");
  const [filaSentKeys, setFilaSentKeys] = useState<string[]>([]);
  const [filaModalOpen, setFilaModalOpen] = useState(false);
  const [filaTip, setFilaTip] = useState(
    "Envie 15–30 mensagens por dia, preferencialmente entre 14h e 17h.",
  );
  const [estudioMaterial, setEstudioMaterial] =
    useState<EstudioMaterialType>("whatsapp_primeira");
  const [estudioFiltro, setEstudioFiltro] = useState<
    "todos" | EstrategiaGrupo
  >("todos");
  const [checklistFeitos, setChecklistFeitos] = useState<string[]>([]);
  const [copysModalAberto, setCopysModalAberto] = useState(false);
  const [copyLeadNome, setCopyLeadNome] = useState("");
  const [copyLeadLink, setCopyLeadLink] = useState("");
  useEffect(() => {
    if (concWaTemplateCustom) return;
    setConcWaTemplate(templateWhatsappHunter(affiliatePricing.setupFee));
  }, [affiliatePricing.setupFee, concWaTemplateCustom]);
  useEffect(() => {
    try {
      const raw = localStorage.getItem("myn-checklist-24h");
      if (!raw) return;
      const parsed = JSON.parse(raw) as unknown;
      if (!Array.isArray(parsed)) return;
      setChecklistFeitos(parsed.filter((item) => typeof item === "string"));
    } catch {
      /* preferência local inválida */
    }
  }, []);
  const [estudioNome, setEstudioNome] = useState("");
  const [estudioNicho, setEstudioNicho] = useState("");
  const [estudioCidade, setEstudioCidade] = useState("");
  const [estudioCustom, setEstudioCustom] = useState("");
  const [estudioLoading, setEstudioLoading] = useState(false);
  const [estudioReply, setEstudioReply] = useState("");
  const [perfilNome, setPerfilNome] = useState("");
  const [perfilSobrenome, setPerfilSobrenome] = useState("");
  const [perfilWhatsapp, setPerfilWhatsapp] = useState("");
  const [perfilCidade, setPerfilCidade] = useState("");
  const [perfilAvatarUrl, setPerfilAvatarUrl] = useState("");
  const [perfilAvatarDataUrl, setPerfilAvatarDataUrl] = useState<string | null>(
    null,
  );
  const [savingPerfil, setSavingPerfil] = useState(false);
  const [avatarUploading, setAvatarUploading] = useState(false);

  const appOrigin = useMemo(() => resolveClientAppOrigin(), [payload]);

  const referralLink = useMemo(() => {
    if (!payload?.afiliado?.codigo) return "";
    const origin = appOrigin || resolveClientAppOrigin();
    return `${origin}/?ref=${encodeURIComponent(payload.afiliado.codigo)}`;
  }, [payload?.afiliado?.codigo, appOrigin]);

  const conviteParceiroLink = useMemo(() => {
    if (!payload?.afiliado?.codigo) return "";
    const origin = appOrigin || resolveClientAppOrigin() || OFFICIAL_APP_URL;
    return `${origin.replace(/\/$/, "")}/parceiros?ref=${encodeURIComponent(payload.afiliado.codigo)}`;
  }, [payload?.afiliado?.codigo, appOrigin]);

  const lojaNomeTrim = lojaNome.trim();
  const whatsappProspectMsg = useMemo(() => {
    const nome = lojaNomeTrim || "sua loja";
    const link =
      referralLink ||
      `${resolveClientAppOrigin()}/?ref=CODIGO`;
    return buildWhatsAppPreviaMsg({
      nome,
      cidade: previaCidade.trim() || undefined,
      linkPrevia: link,
    });
  }, [lojaNomeTrim, referralLink, previaCidade]);

  const whatsappProspectUrl = useMemo(() => {
    return `https://wa.me/?text=${encodeURIComponent(whatsappProspectMsg)}`;
  }, [whatsappProspectMsg]);

  const whatsappConviteMsg = useMemo(() => {
    const link =
      conviteParceiroLink ||
      `${OFFICIAL_APP_URL}/parceiros?ref=CODIGO`;
    return `Oi! Quero te indicar como parceiro MYN. Você vende sites/lojas locais e ganha comissão líquida por ativação e mensalidade. Eu ganho ${BONUS_INDICACAO_PCT}% sobre o que você lucrar (ganho líquido), com trava de 7 dias. Cadastre-se aqui: ${link}`;
  }, [conviteParceiroLink]);

  const whatsappConviteUrl = useMemo(() => {
    return `https://wa.me/?text=${encodeURIComponent(whatsappConviteMsg)}`;
  }, [whatsappConviteMsg]);

  const comissaoAtual =
    payload?.stats?.comissaoPorVendaCentavos ||
    payload?.vip?.nivel.comissaoCentavos ||
    15_000;

  const lucroPorLojaReais =
    affiliatePricing.affiliateMonthlyProfit || COMISSAO_ETERNA_REAIS_DEFAULT;
  const lucroImplantacaoReais = affiliatePricing.affiliateSetupProfit || 0;

  const ganhosMes = useMemo(() => {
    const sitesMes = sitesSemana * 4;
    const lojasAtivas = sitesMes; // simple: 1 month of closes
    const rendaMensalPassiva = lojasAtivas * lucroPorLojaReais;
    const lucroImplantacaoMes = sitesMes * lucroImplantacaoReais;
    const total12Meses =
      rendaMensalPassiva * 12 + lucroImplantacaoMes; // implantação once + 12× mensal
    const lucroCentavos = Math.round(lucroPorLojaReais * 100);
    return {
      sitesMes,
      lojasAtivas,
      rendaMensalPassiva,
      lucroImplantacaoMes,
      total12Meses,
      lucroPorLojaReais,
      lucroImplantacaoReais,
      rendaMensalLabel: formatBRLFromCentavos(
        Math.round(rendaMensalPassiva * 100),
      ),
      implantacaoLabel: formatBRLFromCentavos(
        Math.round(lucroImplantacaoMes * 100),
      ),
      total12Label: formatBRLFromCentavos(Math.round(total12Meses * 100)),
      label: formatBRLFromCentavos(sitesMes * lucroCentavos),
      labelDom: formatBRLFromCentavos(sitesMes * lucroCentavos),
      comissaoLabel: formatBRLFromCentavos(lucroCentavos),
      comissaoLabelDom: formatBRLFromCentavos(lucroCentavos),
    };
  }, [sitesSemana, lucroPorLojaReais, lucroImplantacaoReais]);

  const concFiltered = useMemo(() => {
    const estado = foldLocal(concEstadoUf);
    const cidade =
      foldLocal(concCidade) === "brasil" ? "" : foldLocal(concCidade);
    const foco = concFiltro.trim();
    return concOportunidades.filter((o) => {
      const uf = foldLocal(`${o.cidadeUF} ${o.cidade}`);
      if (estado && !uf.includes(estado)) return false;
      if (cidade && !uf.includes(cidade)) return false;
      if (!foco) return true;
      const blob = foldLocal(
        `${o.concorrenteUrl} ${o.concorrenteNome} ${o.plataformaDetectada || ""}`,
      );
      if (foco === "anota") return blob.includes("anota");
      if (foco === "goomer") return blob.includes("goomer");
      if (foco === "cardapioweb") return blob.includes("cardapio") || blob.includes("cardapioweb");
      if (foco === "menudino_olaclick") {
        return (
          blob.includes("menudino") ||
          blob.includes("olaclick") ||
          blob.includes("ola.click")
        );
      }
      if (foco === "menudino") return blob.includes("menudino");
      if (foco === "olaclick") return blob.includes("olaclick");
      return blob.includes(foldLocal(foco));
    });
  }, [concOportunidades, concEstadoUf, concCidade, concFiltro]);

  const concContagens = useMemo(() => {
    let sem = 0;
    let com = 0;
    for (const item of concFiltered) {
      if (oportunidadeSemSite(item)) sem += 1;
      if (leadTemLinkCardapio(item)) com += 1;
    }
    return {
      sem,
      com,
      todos: concFiltered.length,
    };
  }, [concFiltered]);

  const concPorPresenca = useMemo(() => {
    const base =
      concPresenca === "sem"
        ? concFiltered.filter(oportunidadeSemSite)
        : concPresenca === "com"
          ? concFiltered.filter((item) => leadTemLinkCardapio(item))
          : concFiltered;
    const filtradoWa = concSomenteWhatsappCelular
      ? base.filter(
          (item) =>
            whatsappStatusLead(item.telefoneWhatsapp, item.whatsappStatus) ===
            "valido",
        )
      : base;
    return [...filtradoWa].sort((a, b) => {
      const linkDiff = prioridadeLinkHunter(b) - prioridadeLinkHunter(a);
      if (linkDiff) return linkDiff;
      if (!concOrdenarMigracao) return 0;
      return (
        (b.chanceMigracao ?? chanceMigracaoLead(b)) -
        (a.chanceMigracao ?? chanceMigracaoLead(a))
      );
    });
  }, [
    concFiltered,
    concPresenca,
    concOrdenarMigracao,
    concSomenteWhatsappCelular,
  ]);

  const concPagina = useMemo(() => {
    if (concPorPresenca.length <= 50) return concPorPresenca;
    return concPorPresenca.slice(0, Math.max(50, concMostrar));
  }, [concPorPresenca, concMostrar]);

  const radarContagens = useMemo(() => {
    let sem = 0;
    let com = 0;
    for (const item of radarClientes) {
      if (item.semSiteProprio || !item.websiteAtual || item.siteExpirado) sem += 1;
      if (
        leadTemLinkCardapio({
          websiteAtual: item.websiteAtual,
          semSiteProprio: item.semSiteProprio,
          siteExpirado: item.siteExpirado,
          linkVivo: item.linkVivo,
          plataformaAtiva: item.plataformaAtiva,
        })
      ) {
        com += 1;
      }
    }
    return { sem, com, todos: radarClientes.length };
  }, [radarClientes]);

  const radarPorPresenca = useMemo(() => {
    let base = radarClientes;
    if (radarPresenca === "sem") {
      base = radarClientes.filter(
        (item) => item.semSiteProprio || !item.websiteAtual || item.siteExpirado,
      );
    } else if (radarPresenca === "com") {
      base = radarClientes.filter((item) =>
        leadTemLinkCardapio({
          websiteAtual: item.websiteAtual,
          semSiteProprio: item.semSiteProprio,
          siteExpirado: item.siteExpirado,
          linkVivo: item.linkVivo,
          plataformaAtiva: item.plataformaAtiva,
        }),
      );
    }
    const filtradoWa = radarSomenteWhatsappCelular
      ? base.filter(
          (item) =>
            whatsappStatusLead(item.telefone, item.whatsappStatus) === "valido",
        )
      : base;
    return [...filtradoWa].sort(
      (a, b) => prioridadeLeadHunter(b) - prioridadeLeadHunter(a),
    );
  }, [radarClientes, radarPresenca, radarSomenteWhatsappCelular]);

  const loadMe = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) setLoading(true);
    setError(null);
    try {
      const convite = readConviteParceiroClient();
      const qs = convite ? `?convite=${encodeURIComponent(convite)}` : "";
      const res = await fetch(`/api/afiliados/me${qs}`);
      const data = (await res.json()) as MePayload;
      if (!res.ok) {
        throw new Error(data.error || "Não foi possível carregar o painel.");
      }
      setPayload(data);
      setPixTipo(data.afiliado.pix_tipo || "");
      setPixChave(data.afiliado.pix_chave || "");
      setPixTitular(data.afiliado.pix_titular || data.afiliado.nome || "");
      setPixDocumento(data.afiliado.pix_documento || "");
      setPerfilNome(data.afiliado.nome || "");
      setPerfilSobrenome(data.afiliado.sobrenome || "");
      setPerfilWhatsapp(data.afiliado.whatsapp || "");
      setPerfilCidade(data.afiliado.cidade_estado || "");
      setPerfilAvatarUrl(data.afiliado.avatar_url || "");
      setPerfilAvatarDataUrl(null);
      if (data.afiliado.codigo) {
        persistAfiliadoRefClient(data.afiliado.codigo);
        const local = readLocalVipResgates(data.afiliado.codigo);
        const server = data.vip?.resgates || [];
        const merged = mergeResgates(server, local);
        setLocalResgates(merged);
        writeLocalVipResgates(data.afiliado.codigo, merged);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao carregar.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    void fetch("/api/hunter/banco?count=1")
      .then((res) => res.json())
      .then((data: { totalSalvas?: number }) => {
        if (mounted) setHunterDbTotal(Number(data.totalSalvas || 0));
      })
      .catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("creditos_ok") === "1") setDashTab("kit");
    if (params.get("aba") === "chave-gemini") {
      setDashTab("concorrencia");
      setConcMode("hunter");
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    // Local UI audit only: /parceiros?auditShell=1 (never in production builds).
    if (
      process.env.NODE_ENV === "development" &&
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("auditShell") === "1"
    ) {
      setAuthChecked(true);
      setLoggedIn(true);
      setUserEmail("audit@local.dev");
      setUserDisplayName("Auditoria Local");
      setPayload({
        afiliado: {
          id: "audit-local",
          user_id: "audit-local",
          codigo: "PARCEIRO-AUDIT",
          email: "audit@local.dev",
          pix_tipo: "",
          pix_chave: "",
          nome: "Auditoria",
          sobrenome: "Local",
        },
        tableReady: true,
        stats: {
          sitesCriados: 0,
          emNegociacao: 0,
          vendasAtivadas: 0,
          saldoCentavos: 0,
          saldoLabel: "R$ 0,00",
          saldoDisponivelCentavos: 0,
          saldoDisponivelLabel: "R$ 0,00",
          saldoEmLiberacaoCentavos: 0,
          saldoEmLiberacaoLabel: "R$ 0,00",
          solicitadoCentavos: 0,
          solicitadoLabel: "R$ 0,00",
          comissaoPorVendaCentavos: COMISSAO_MENSAL_RECORRENTE_CENTAVOS,
          comissaoPorVendaLabel: formatBRLFromCentavos(
            COMISSAO_MENSAL_RECORRENTE_CENTAVOS,
          ),
          garantiaDias: COMISSAO_GARANTIA_DIAS,
          cdcArt49Texto: CDC_ART_49_TEXTO,
          cdcArt49ParagrafoUnico: CDC_ART_49_PARAGRAFO_UNICO,
          cdcArt49Explicacao: CDC_ART_49_EXPLICACAO_SAQUE,
        } as Stats,
        rede: {
          parceirosConvidados: 0,
          vendasRede: 0,
          ganhosRedeCentavos: 0,
          ganhosRedeLabel: "R$ 0,00",
          convidados: [],
          extrato: [],
          bonusPorVendaCentavos: BONUS_INDICACAO_CENTAVOS,
          bonusPorVendaLabel: formatBRLFromCentavos(BONUS_INDICACAO_CENTAVOS),
          bonusPct: BONUS_INDICACAO_PCT,
        },
        clientes: [],
        previas: [],
        saques: [],
        historicoComissoes: [],
        ranking: {
          periodoLabel: labelTrimestreAtual(),
          mesLabel: labelTrimestreAtual(),
          source: "real",
          badge: RANKING_PREMIACAO_BADGE,
          copy: RANKING_PREMIACAO_COPY,
          emptyState: RANKING_EMPTY_STATE_PT,
          rows: [],
          podio: PODIO_PREMIOS.map((p) => ({
            ...p,
            premioLabel: formatBRLFromCentavos(p.premioCentavos),
          })),
        },
      });
      return () => {
        mounted = false;
      };
    }
    try {
      const supabase = createSupabaseBrowserClient();
      void supabase.auth.getSession().then(({ data }) => {
        if (!mounted) return;
        const ok = Boolean(data.session);
        setLoggedIn(ok);
        setAuthChecked(true);
        setUserEmail(data.session?.user?.email || null);
        const meta = (data.session?.user?.user_metadata || {}) as Record<
          string,
          unknown
        >;
        setUserDisplayName(
          String(meta.nome || meta.full_name || meta.name || "").trim(),
        );
        if (ok) void loadMe();
      });
      const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
        if (!mounted) return;
        const ok = Boolean(session);
        setLoggedIn(ok);
        setAuthChecked(true);
        setUserEmail(session?.user?.email || null);
        const meta = (session?.user?.user_metadata || {}) as Record<
          string,
          unknown
        >;
        setUserDisplayName(
          ok
            ? String(meta.nome || meta.full_name || meta.name || "").trim()
            : "",
        );
        if (ok) void loadMe();
        else setPayload(null);
      });
      return () => {
        mounted = false;
        sub.subscription.unsubscribe();
      };
    } catch {
      setAuthChecked(true);
      setError(
        "Supabase Auth não configurado neste ambiente. Confira NEXT_PUBLIC_SUPABASE_URL.",
      );
      return () => {
        mounted = false;
      };
    }
  }, [loadMe]);

  async function logout() {
    try {
      const supabase = createSupabaseBrowserClient();
      await supabase.auth.signOut();
    } catch {
      /* ignore */
    }
    try {
      await fetch("/api/painel/logout", { method: "POST" });
    } catch {
      /* ignore */
    }
    setLoggedIn(false);
    setPayload(null);
    setUserEmail(null);
  }

  function mensagemHunterCard(
    nome: string,
    cidade: string,
    link: string,
  ): string {
    return concWaTemplate
      .replace(/\{\{nome\}\}/gi, nome)
      .replace(/\{\{cidade\}\}/gi, cidade || "sua cidade")
      .replace(/\{\{link\}\}/gi, link);
  }

  async function copyText(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      setError("Não foi possível copiar. Selecione o texto manualmente.");
    }
  }

  async function onAvatarFileChange(file: File | null) {
    if (!file) return;
    setAvatarUploading(true);
    setError(null);
    try {
      const compressed = await compressImageFile(file, {
        maxWidth: 640,
        quality: 0.82,
      });
      const dataUrl = await fileToDataUrl(compressed);
      setPerfilAvatarDataUrl(dataUrl);
      setPerfilAvatarUrl(dataUrl);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Falha ao processar a foto.",
      );
    } finally {
      setAvatarUploading(false);
    }
  }

  async function savePerfil() {
    setSavingPerfil(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/afiliados/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nome: perfilNome,
          sobrenome: perfilSobrenome,
          whatsapp: perfilWhatsapp,
          cidade_estado: perfilCidade,
          pix_tipo: pixTipo || undefined,
          pix_chave: pixChave || undefined,
          pix_titular: pixTitular,
          pix_documento: pixDocumento,
          cidade: perfilCidade,
          foto_url: perfilAvatarUrl || undefined,
          ...(perfilAvatarDataUrl
            ? { avatar_data_url: perfilAvatarDataUrl }
            : perfilAvatarUrl
              ? { avatar_url: perfilAvatarUrl }
              : { avatar_url: "" }),
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        afiliado?: AfiliadoRecord;
      };
      if (!res.ok) throw new Error(data.error || "Falha ao salvar perfil.");
      setNotice("Perfil salvo.");
      setPerfilAvatarDataUrl(null);
      if (data.afiliado) {
        setPayload((prev) =>
          prev
            ? {
                ...prev,
                afiliado: { ...prev.afiliado, ...data.afiliado },
              }
            : prev,
        );
        setPixTipo(data.afiliado.pix_tipo || "");
        setPixChave(data.afiliado.pix_chave || "");
        setPixTitular(data.afiliado.pix_titular || data.afiliado.nome || "");
        setPixDocumento(data.afiliado.pix_documento || "");
        setUserDisplayName(
          displayNomeAfiliado(data.afiliado, userDisplayName),
        );
      }
      await loadMe({ silent: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao salvar perfil.");
    } finally {
      setSavingPerfil(false);
    }
  }

  async function solicitarSaque() {
    setSaqueLoading(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/afiliados/saque", { method: "POST" });
      const data = (await res.json()) as {
        error?: string;
        status?: string;
        valor_label?: string;
      };
      if (!res.ok) throw new Error(data.error || "Falha ao solicitar transferência.");
      setNotice(
        `${data.status || "Solicitado — pagamento em até 24h"}${
          data.valor_label ? ` · ${data.valor_label}` : ""
        }`,
      );
      await loadMe();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha na transferência.");
    } finally {
      setSaqueLoading(false);
    }
  }

  function criarSiteParaCliente() {
    if (!payload?.afiliado?.codigo) return;
    persistAfiliadoRefClient(payload.afiliado.codigo);
    window.location.href = `/?ref=${encodeURIComponent(payload.afiliado.codigo)}`;
  }

  function criarLojaExpressParaCliente() {
    if (!payload?.afiliado?.codigo) return;
    persistAfiliadoRefClient(payload.afiliado.codigo);
    window.location.href = `/criar-loja?${partnerCreateQuery()}`;
  }

  function abrirPreviaDetalhada() {
    if (!payload?.afiliado?.codigo) return;
    persistAfiliadoRefClient(payload.afiliado.codigo);
    window.location.href = `/criar-loja?${partnerCreateQuery()}`;
  }

  function partnerCreateQuery() {
    const codigo = payload?.afiliado?.codigo || "";
    const qs = new URLSearchParams();
    if (codigo) qs.set("ref", codigo);
    qs.set("plano", affiliatePricing.domainType === "paid" ? "2" : "1");
    qs.set("setup", String(affiliatePricing.setupFee));
    return qs.toString();
  }

  const detalhadaLink = useMemo(() => {
    if (!payload?.afiliado?.codigo) return "";
    const origin = resolveClientAppOrigin();
    const qs = new URLSearchParams();
    qs.set("ref", payload.afiliado.codigo);
    qs.set("plano", affiliatePricing.domainType === "paid" ? "2" : "1");
    qs.set("setup", String(affiliatePricing.setupFee));
    return `${origin}/criar-loja?${qs.toString()}`;
  }, [
    payload?.afiliado?.codigo,
    affiliatePricing.domainType,
    affiliatePricing.setupFee,
  ]);

  const whatsappModosScript = useMemo(() => {
    const codigo = payload?.afiliado?.codigo || "CODIGO";
    const origin = resolveClientAppOrigin();
    const linkRapida = referralLink || `${origin}/?ref=${codigo}`;
    const linkDetalhada =
      detalhadaLink ||
      `${origin}/criar-loja?ref=${codigo}`;
    const nome = lojaNomeTrim || "sua loja";
    const cidade = previaCidade.trim() || "sua cidade";
    return `${buildWhatsAppPreviaMsg({
      nome,
      cidade,
      linkPrevia: linkRapida,
    })}

Se preferir a Prévia Detalhada (com a logo de vocês): ${linkDetalhada}`;
  }, [
    payload?.afiliado?.codigo,
    referralLink,
    detalhadaLink,
    lojaNomeTrim,
    previaCidade,
  ]);

  const previas = payload?.previas || [];
  const previaPalette =
    PALETAS_ALTA_CONVERSAO.find((p) => p.id === previaPaleta) ||
    PALETAS_ALTA_CONVERSAO[0];
  const previaBannerSuggestions = useMemo(() => {
    const pack = photosForPreviaNicho(previaNicho);
    return Array.from(
      new Set(
        [
          pack.heroUrl,
          ...pack.items.slice(0, 5).map((i) => i.photoUrl),
        ].filter(Boolean),
      ),
    ).slice(0, 6);
  }, [previaNicho]);

  function absoluteLink(path: string) {
    const origin = resolveClientAppOrigin();
    const raw = String(path || "").trim();
    if (!raw) return origin;
    if (raw.startsWith("http")) {
      if (isLocalHostUrl(raw)) {
        try {
          const u = new URL(raw);
          return `${origin}${u.pathname}${u.search}${u.hash}`;
        } catch {
          return origin;
        }
      }
      return raw;
    }
    return `${origin}${raw.startsWith("/") ? raw : `/${raw}`}`;
  }

  function editMenuLink(path: string) {
    return withEditarParam(absoluteLink(path));
  }

  function missingPreviaFields(): string[] {
    const missing: string[] = [];
    if (previaNome.trim().length < 2) missing.push("Nome da loja");
    if (previaChipId === "outro" && previaNichoOutro.trim().length < 2) {
      missing.push("Nicho (texto livre)");
    } else if (!previaNicho) {
      missing.push("Nicho");
    }
    if (previaCidade.trim().length < 2) missing.push("Cidade");
    return missing;
  }

  function alertMissingPreviaFields(): boolean {
    const missing = missingPreviaFields();
    if (!missing.length) return false;
    window.alert(
      `Preencha os campos obrigatórios antes de gerar a prévia:\n• ${missing.join("\n• ")}`,
    );
    return true;
  }

  const hunterClientKey = useCallback((c: RadarCliente, idx: number) => {
    return `${c.nome}-${c.latitude ?? "x"}-${c.longitude ?? "y"}-${idx}`;
  }, []);

  const concOppKey = useCallback(
    (opp: OportunidadeConcorrencia, idx: number) =>
      `${opp.concorrenteUrl}-${idx}`,
    [],
  );

  const filaKeyHunter = useCallback(
    (c: RadarCliente, idx: number) => `h:${hunterClientKey(c, idx)}`,
    [hunterClientKey],
  );

  const filaKeyConc = useCallback(
    (opp: OportunidadeConcorrencia, idx: number) => `c:${concOppKey(opp, idx)}`,
    [concOppKey],
  );

  function toggleFilaKey(key: string) {
    setFilaSelectedKeys((prev) => {
      if (prev.includes(key)) return prev.filter((k) => k !== key);
      if (prev.length >= FILA_TURBO_MAX) {
        setNotice(`Máximo de ${FILA_TURBO_MAX} leads na Fila Turbo.`);
        return prev;
      }
      return [...prev, key];
    });
  }

  function closeFilaModal() {
    setFilaModalOpen(false);
    setFilaQueue([]);
    setFilaIndex(0);
    setFilaMessageDraft("");
  }

  async function prepararFilaTurbo() {
    if (filaSelectedKeys.length === 0) return;
    setFilaPreparing(true);
    setError(null);
    setNotice(null);
    try {
      const leads: {
        key: string;
        source: "hunter" | "concorrencia";
        nome: string;
        cidade?: string;
        telefone?: string;
        nicho?: string;
        concorrenteUrl?: string;
      }[] = [];

      for (const sel of filaSelectedKeys) {
        if (sel.startsWith("h:")) {
          const raw = sel.slice(2);
          const idx = radarClientes.findIndex(
            (c, i) => hunterClientKey(c, i) === raw,
          );
          const c = idx >= 0 ? radarClientes[idx] : undefined;
          if (!c) continue;
          leads.push({
            key: sel,
            source: "hunter",
            nome: c.nome,
            cidade: radarCidade.trim() || undefined,
            telefone: c.telefone || undefined,
            nicho: radarNichoEfetivo || undefined,
          });
        } else if (sel.startsWith("c:")) {
          const raw = sel.slice(2);
          const idx = concOportunidades.findIndex(
            (o, i) => concOppKey(o, i) === raw,
          );
          const opp = idx >= 0 ? concOportunidades[idx] : undefined;
          if (!opp) continue;
          leads.push({
            key: sel,
            source: "concorrencia",
            nome: opp.nome,
            cidade: opp.cidade || concCidade.trim() || undefined,
            telefone: opp.telefoneWhatsapp || undefined,
            nicho: concNicho.trim() || undefined,
            concorrenteUrl: opp.concorrenteUrl,
          });
        }
      }

      if (leads.length === 0) {
        throw new Error("Nenhum lead válido na seleção.");
      }

      const res = await fetch("/api/afiliados/fila-turbo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leads,
          refCode: payload?.afiliado?.codigo,
          cidadePadrao: radarCidade.trim() || concCidade.trim() || undefined,
          nichoPadrao: radarNichoEfetivo || concNicho.trim() || undefined,
          ...pricingPayload(),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        items?: FilaTurboItem[];
        tip?: string;
        count?: number;
      };
      const okItems = (data.items || []).filter((x) => x.ok && x.message);
      if (!okItems.length) {
        throw new Error(data.error || "Falha ao preparar a Fila Turbo.");
      }
      if (data.tip) setFilaTip(data.tip);
      setFilaQueue(okItems);
      setFilaIndex(0);
      setFilaMessageDraft(okItems[0]?.message || "");
      setFilaSentKeys([]);
      setFilaModalOpen(true);
      setFilaSelectedKeys([]);
      setNotice(
        `Fila Turbo pronta · ${okItems.length} prévia${okItems.length === 1 ? "" : "s"}.`,
      );
      await loadMe();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Falha ao preparar a Fila Turbo.",
      );
    } finally {
      setFilaPreparing(false);
    }
  }

  function avancarFilaWhatsApp() {
    const current = filaQueue[filaIndex];
    if (!current) return;
    const msg = filaMessageDraft.trim() || current.message;
    const phone = current.telefone || "";
    const url = phone
      ? `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(url, "_blank", "noopener,noreferrer");
    const sentCount = filaSentKeys.includes(current.key)
      ? filaSentKeys.length
      : filaSentKeys.length + 1;
    setFilaSentKeys((prev) =>
      prev.includes(current.key) ? prev : [...prev, current.key],
    );
    const next = filaIndex + 1;
    if (next >= filaQueue.length) {
      setNotice(`Fila concluída · ${sentCount} enviada(s). ${filaTip}`);
      closeFilaModal();
      return;
    }
    setFilaIndex(next);
    setFilaMessageDraft(filaQueue[next]?.message || "");
  }

  function pricingForPreviaItem(p: PreviaListItem): AffiliatePricingSnapshot {
    return resolveAffiliateCustomPricing({
      domainType: p.domain_type || affiliatePricing.domainType,
      setupFee:
        p.setup_fee ??
        (p.setup_fee_centavos != null
          ? p.setup_fee_centavos / 100
          : affiliatePricing.setupFee),
    });
  }

  function whatsappMsgForPrevia(p: PreviaListItem) {
    return buildWhatsAppPreviaMsg({
      nome: p.nome_empresa,
      cidade: p.cidade,
      linkPrevia: absoluteLink(p.link_previa),
      pricing: pricingForPreviaItem(p),
    });
  }

  function patchPreviaListPricing(
    id: string,
    pricing: AffiliatePricingSnapshot,
  ) {
    const apply = (item: PreviaListItem): PreviaListItem =>
      item.id === id
        ? {
            ...item,
            domain_type: pricing.domainType,
            setup_fee: pricing.setupFee,
            setup_fee_centavos: pricing.setupFeeCentavos,
          }
        : item;
    setPayload((cur) =>
      cur
        ? {
            ...cur,
            previas: (cur.previas || []).map(apply),
          }
        : cur,
    );
    setLastPrevia((cur) => (cur ? apply(cur) : cur));
    setAffiliatePricing(pricing);
  }

  async function salvarValorPreviaECopiarLink(
    p: PreviaListItem,
    pricing: AffiliatePricingSnapshot,
  ): Promise<boolean> {
    try {
      const res = await fetch(
        `/api/previa/${encodeURIComponent(p.slug || p.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            domain_type: pricing.domainType,
            domainType: pricing.domainType,
            dominio_tipo: pricing.tipoDominio,
            tipo_dominio: pricing.tipoDominio,
            setup_fee: pricing.setupFee,
            setupFee: pricing.setupFee,
            setup_fee_centavos: pricing.setupFeeCentavos,
            conteudo_json: {
              domain_type: pricing.domainType,
              tipo_dominio: pricing.tipoDominio,
              setup_fee: pricing.setupFee,
              custom_monthly_price: pricing.customMonthlyPrice,
              first_month_price: pricing.firstMonthPrice,
              affiliate_setup_profit: pricing.affiliateSetupProfit,
            },
          }),
        },
      );
      const data = (await res.json()) as {
        error?: string;
        domain_type?: string;
        setup_fee?: number;
        setup_fee_centavos?: number;
      };
      if (!res.ok) {
        throw new Error(data.error || "Falha ao salvar o valor na prévia.");
      }
      const next = resolveAffiliateCustomPricing({
        domainType: data.domain_type || pricing.domainType,
        setupFee: data.setup_fee ?? pricing.setupFee,
      });
      patchPreviaListPricing(p.id, next);
      await copyText(`ativar-price-${p.id}`, absoluteLink(p.link_ativar));
      setNotice(
        `Valor salvo em ${p.nome_empresa} · link de ativação copiado.`,
      );
      return true;
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Falha ao salvar o valor na prévia.",
      );
      return false;
    }
  }

  function churnRecoveryMsg(row: AfiliadoClienteRow) {
    const empresa = row.nome_empresa || "sua loja";
    const link = absoluteLink(`/preview/${row.id}`);
    return `Oi ${empresa}! Notei que a loja ${empresa} saiu do ar. Volte agora com 1 mês grátis: reativo em 2 min, 0% por pedido — depois R$ 70/mês com hospedagem, suporte e TODAS as atualizações futuras inclusas. Link: ${link}`;
  }

  function churnRecoveryWaUrl(row: AfiliadoClienteRow) {
    return `https://wa.me/?text=${encodeURIComponent(churnRecoveryMsg(row))}`;
  }

  function isClienteChurnStatus(status: string) {
    const s = String(status || "")
      .trim()
      .toLowerCase();
    if (!s || s === "ativo") return false;
    // Qualquer status não-ativo (pendente, cancelado, churn, etc.)
    return true;
  }

  async function excluirPrevia(id: string) {
    setPreviaDeletingId(id);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/afiliados/previas", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Falha ao excluir prévia.");
      }
      setNotice("Prévia excluída.");
      setPreviaSelectedIds((prev) => prev.filter((x) => x !== id));
      if (lastPrevia?.id === id) setLastPrevia(null);
      await loadMe();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao excluir prévia.");
    } finally {
      setPreviaDeletingId(null);
    }
  }

  async function excluirPreviasSelecionadas() {
    if (previaSelectedIds.length === 0) return;
    setPreviaBatchDeleting(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/afiliados/previas", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: previaSelectedIds }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        deleted?: number;
        failed?: string[];
      };
      if (!res.ok) {
        throw new Error(data.error || "Falha ao excluir prévias.");
      }
      const deleted = data.deleted || 0;
      const failed = data.failed?.length || 0;
      setNotice(
        failed > 0
          ? `${deleted} excluída(s) · ${failed} falhou(aram).`
          : `${deleted} prévia(s) excluída(s).`,
      );
      setPreviaSelectedIds([]);
      if (lastPrevia && previaSelectedIds.includes(lastPrevia.id)) {
        setLastPrevia(null);
      }
      await loadMe();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Falha ao excluir prévias.",
      );
    } finally {
      setPreviaBatchDeleting(false);
    }
  }

  async function excluirCliente(id: string, kind: "carteira" | "churn" = "carteira") {
    if (kind === "churn") setChurnDeletingId(id);
    else setClienteDeletingId(id);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/afiliados/previas", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Falha ao remover indicado.");
      }
      setNotice("Indicado removido.");
      setClienteSelectedIds((prev) => prev.filter((x) => x !== id));
      setChurnSelectedIds((prev) => prev.filter((x) => x !== id));
      await loadMe();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Falha ao remover indicado.",
      );
    } finally {
      setClienteDeletingId(null);
      setChurnDeletingId(null);
    }
  }

  async function excluirClientesSelecionados(
    ids: string[],
    kind: "carteira" | "churn",
  ) {
    if (ids.length === 0) return;
    if (kind === "churn") setChurnBatchDeleting(true);
    else setClienteBatchDeleting(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/afiliados/previas", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        deleted?: number;
        failed?: string[];
      };
      if (!res.ok) {
        throw new Error(data.error || "Falha ao remover indicados.");
      }
      const deleted = data.deleted || 0;
      const failed = data.failed?.length || 0;
      setNotice(
        failed > 0
          ? `${deleted} removido(s) · ${failed} falhou(aram).`
          : `${deleted} indicado(s) removido(s).`,
      );
      if (kind === "churn") setChurnSelectedIds([]);
      else setClienteSelectedIds([]);
      await loadMe();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Falha ao remover indicados.",
      );
    } finally {
      setClienteBatchDeleting(false);
      setChurnBatchDeleting(false);
    }
  }

  function pricingPayload() {
    return {
      domainType: affiliatePricing.domainType,
      setupFee: affiliatePricing.setupFee,
    };
  }

  function catalogoImportadoPayload() {
    if (!menuImportado) return undefined;
    return catalogoFromImport(menuImportado).map((item) => ({
      nome: item.nome,
      preco: item.preco,
      categoria: item.categoria,
      descricao: item.descricao,
      photoUrl: item.photoUrl || item.imagemUrl || "",
      imagemUrl: item.imagemUrl || "",
      adicionais: item.adicionais || [],
    }));
  }

  async function capturarCardapioHunter(
    url: string | null | undefined,
    nicho: string,
  ): Promise<{
    extraidoAutomaticamente: boolean;
    totalItens: number;
    catalogo: {
      nome: string;
      preco: number;
      categoria: string;
      descricao: string;
    }[];
  } | null> {
    const alvo = String(url || "").trim();
    if (!alvo) return null;
    try {
      const res = await fetch("/api/hunter/extrair-cardapio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: alvo, nicho }),
      });
      const data = (await res.json()) as {
        extraidoAutomaticamente?: boolean;
        totalItens?: number;
        itens?: {
          nome?: string;
          preco?: number;
          categoria?: string;
          descricao?: string;
        }[];
      };
      const catalogo = (Array.isArray(data.itens) ? data.itens : [])
        .map((item) => ({
          nome: String(item?.nome || "").trim(),
          preco: Number(item?.preco) || 0,
          categoria: String(item?.categoria || "").trim(),
          descricao: String(item?.descricao || "").trim(),
        }))
        .filter((item) => item.nome);
      if (!catalogo.length) return null;
      return {
        extraidoAutomaticamente: Boolean(data.extraidoAutomaticamente),
        totalItens: Number(data.totalItens) || catalogo.length,
        catalogo,
      };
    } catch {
      return null;
    }
  }

  async function criarPreviaRapida(): Promise<PreviaListItem | null> {
    if (alertMissingPreviaFields()) return null;
    setPreviaCreating(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/afiliados/previas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nomeEmpresa: previaNome.trim(),
          nichoId: previaNicho,
          paletaPreset: previaPaleta,
          corPrimaria: previaPalette.primary,
          corSecundaria: previaPalette.secondary,
          whatsapp: previaWhatsapp.trim() || undefined,
          cidade: previaCidade.trim() || undefined,
          heroPhotoUrl: previaBannerUrl || undefined,
          catalogo: catalogoImportadoPayload(),
          ...pricingPayload(),
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        previa?: PreviaListItem;
      };
      if (!res.ok || !data.previa) {
        throw new Error(data.error || "Falha ao criar prévia.");
      }
      let created = data.previa;
      if (previaBannerFile && created.slug) {
        try {
          const form = new FormData();
          form.append("banner", previaBannerFile);
          const patchRes = await fetch(`/api/previa/${created.slug}`, {
            method: "PATCH",
            body: form,
          });
          if (!patchRes.ok) {
            const patchData = (await patchRes.json().catch(() => ({}))) as {
              error?: string;
            };
            throw new Error(
              patchData.error || "Prévia criada, mas o banner não foi salvo.",
            );
          }
        } catch (bannerErr) {
          setNotice(
            bannerErr instanceof Error
              ? bannerErr.message
              : "Prévia criada; banner pendente — edite a loja para enviar.",
          );
        }
      }
      setLastPrevia(created);
      setMenuImportado(null);
      setNotice(`Prévia de ${created.nome_empresa} criada.`);
      setPreviaNome("");
      setPreviaWhatsapp("");
      setPreviaCidade("");
      setPreviaBannerUrl("");
      setPreviaBannerFile(null);
      if (previaBannerPreview.startsWith("blob:")) {
        URL.revokeObjectURL(previaBannerPreview);
      }
      setPreviaBannerPreview("");
      await loadMe();
      return created;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao criar prévia.");
      return null;
    } finally {
      setPreviaCreating(false);
    }
  }

  const radarNichoEfetivo = useMemo(() => {
    const livre = radarNichoLivre.trim();
    return livre || radarNichoSelect;
  }, [radarNichoLivre, radarNichoSelect]);

  async function buscarRadarClientes() {
    setRadarLoading(true);
    setError(null);
    setNotice(null);
    setHunterSelectedKey(null);
    const nacional = radarCidade.trim().length < 2;
    const polos = RADAR_POLOS[radarPais] || [];
    const totalPoles = nacional
      ? Math.max(10, Math.min(14, polos.length || 10))
      : 1;
    let polesShown = 0;
    setRadarProgress(`Mapeando polos… 0/${totalPoles}`);
    const progressTick = window.setInterval(() => {
      polesShown = Math.min(polesShown + 1, Math.max(totalPoles - 1, 0));
      setRadarProgress(`Mapeando polos… ${polesShown}/${totalPoles}`);
    }, 2200);
    try {
      const res = await fetch("/api/afiliados/radar-clientes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pais: radarPais,
          localidade: radarCidade.trim() || undefined,
          cidade: radarCidade.trim() || undefined,
          nicho: radarNichoEfetivo,
          nacional,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        source?: string;
        clientes?: RadarCliente[];
        progress?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || "Falha no Hunter Global.");
      }
      const list = data.clientes || [];
      setRadarClientes(list);
      setRadarSource(data.source || null);
      setRadarProgress(
        data.progress || `Mapeando polos… ${totalPoles}/${totalPoles}`,
      );
      if (list.length > 0) {
        setHunterSelectedKey(hunterClientKey(list[0], 0));
      }
      setMapResizeToken((n) => n + 1);
      const paisLabel =
        RADAR_PAISES.find((p) => p.code === radarPais)?.label || radarPais;
      setNotice(
        nacional
          ? `${list.length} cliente(s) · scan nacional ${paisLabel}.`
          : `${list.length} cliente(s) em ${radarCidade.trim()}.`,
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Falha no Hunter Global.",
      );
      setRadarProgress(null);
    } finally {
      window.clearInterval(progressTick);
      setRadarLoading(false);
      window.setTimeout(() => setRadarProgress(null), 1800);
    }
  }

  const concPaisMeta = useMemo(
    () => HUNTER_PAISES.find((p) => p.code === concPais) || HUNTER_PAISES[0],
    [concPais],
  );

  async function limparHistoricoHunter() {
    setConcLimpandoHistorico(true);
    setError(null);
    try {
      const res = await fetch("/api/afiliados/hunter-historico", { method: "DELETE" });
      const data = (await res.json().catch(() => ({}))) as { error?: string; removidas?: number };
      if (!res.ok) throw new Error(data.error || "Não foi possível limpar o histórico.");
      setConcRodada(0);
      setConcRodadaChave("");
      setNotice(
        `Histórico limpo${typeof data.removidas === "number" ? ` · ${data.removidas} lojas liberadas` : ""}. A próxima caçada começa do zero.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível limpar o histórico.");
    } finally {
      setConcLimpandoHistorico(false);
    }
  }

  async function buscarHunterConcorrencia(opts?: {
    append?: boolean;
    pagina?: number;
    aoVivo?: boolean;
    cidade?: string;
    estado?: string;
  }) {
    if (concNicho.trim().length < 2) {
      setError("Informe o nicho para o scan nacional.");
      return;
    }
    const cidadeBusca = (opts?.cidade ?? concCidade).trim();
    const append = Boolean(opts?.append);
    const nextOffset = append ? concOffset + 50 : 0;
    const chaveRodada = `${concPais}|${cidadeBusca.toLowerCase()}|${concNicho.trim().toLowerCase()}|${concFiltro}`;
    const rodadaEnvio = chaveRodada === concRodadaChave ? concRodada : 0;
    setConcLoading(true);
    setError(null);
    setNotice(null);
    setConcDiagnostico(null);
    setConcProgress(
      append ? "Buscando mais no mapa…" : "Lendo estabelecimentos no mapa aberto…",
    );
    const progressTick = window.setInterval(() => {
      setConcProgress((prev) =>
        prev?.includes("Classificando")
          ? "Lendo estabelecimentos no mapa aberto…"
          : "Classificando sites e contatos…",
      );
    }, 2200);
    try {
      const res = await fetch("/api/afiliados/hunter-concorrencia", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pais: concPais,
          cidade: cidadeBusca || undefined,
          estado: concEstadoUf.trim() || undefined,
          nicho: concNicho.trim(),
          concorrente: concFiltro.trim() || undefined,
          offset: nextOffset,
          rodada: rodadaEnvio,
          incluirVistas: concIncluirVistas,
        }),
      });
      let data: {
        error?: string;
        code?: string;
        source?: string;
        ok?: boolean;
        nacional?: boolean;
        paginacao?: PaginacaoNacionalDados | null;
        rodada?: number;
        diagnostico?: string | null;
        meta?: {
          serperAtiva?: boolean;
          fonteUsada?: string;
          totalBruto?: number;
          erroExterno?: string | null;
        };
        debug_info?: {
          fonte?: "overpass" | "web_search" | "radar_global";
          total_bruto?: number;
          filtradas_historico?: number;
        };
        oportunidades?: OportunidadeConcorrencia[];
        results?: OportunidadeConcorrencia[];
        leads?: OportunidadeConcorrencia[];
        kpis?: HunterConcorrenciaKpis;
        novasSalvas?: number;
        totalBanco?: number;
        saveError?: string | null;
      };
      try {
        data = (await res.json()) as typeof data;
      } catch {
        throw new Error(
          "A busca do Modo Hunter não retornou uma resposta válida. Tente novamente.",
        );
      }
      const incoming =
        data.oportunidades || data.results || data.leads || [];
      if (!res.ok && !data.saveError) {
        throw new Error(
          data.error ||
            data.diagnostico ||
            "A busca do Modo Hunter não devolveu lojas.",
        );
      }
      if (typeof data.rodada === "number") {
        setConcRodada(data.rodada + 1);
        setConcRodadaChave(chaveRodada);
      }
      if (incoming.length === 0) {
        const aviso =
          data.meta?.erroExterno ||
          data.diagnostico ||
          data.error ||
          "Nenhuma loja encontrada ao vivo para este filtro agora. Tente ampliar o nicho ou buscar outra cidade.";
        setConcDiagnostico(aviso);
        if (!append) setConcOportunidades([]);
        setConcKpis({
          lojasEncontradas: 0,
          economiaTotalMes: 0,
          ticketMedioEconomia: 0,
          plataformas: 0,
          pais: concPais,
          paisLabel: concPaisMeta.label,
        });
        setConcProgress(null);
        return;
      }
      if (data.diagnostico) setConcDiagnostico(data.diagnostico);
      const seen = new Set<string>();
      const merged: OportunidadeConcorrencia[] = [];
      const base = append ? concOportunidades : [];
      for (const item of [...base, ...incoming]) {
        if (!item?.nome) continue;
        const concorrenteUrl =
          item.concorrenteUrl ||
          normalizarUrlConcorrente("", item.nome, item.cidade || "", item.concorrenteNome || "");
        const pronto = { ...item, concorrenteUrl };
        const key = `${pronto.nome.toLowerCase()}|${String(pronto.cidadeUF || pronto.cidade || "").toLowerCase()}|${pronto.concorrenteUrl.toLowerCase()}`;
        if (seen.has(key)) continue;
        seen.add(key);
        merged.push(pronto);
      }
      if (merged.length === 0) {
        if (!append) {
          setConcOportunidades([]);
          setConcKpis({
            lojasEncontradas: 0,
            economiaTotalMes: 0,
            ticketMedioEconomia: 0,
            plataformas: 0,
            pais: concPais,
            paisLabel: concPaisMeta.label,
          });
          setConcDiagnostico(
            "Nenhuma loja encontrada ao vivo para este filtro agora. Tente ampliar o nicho ou buscar outra cidade.",
          );
        }
        return;
      }
      setConcOportunidades(
        merged.map((item) => ({
          ...item,
          economiaEstimadaMes: valorEconomiaHunter(item),
        })),
      );
      if (!append) {
        setConcMostrar(merged.length > 50 ? 50 : merged.length);
      }
      setConcOffset(nextOffset);
      setConcSource(data.source || null);
      setConcKpis(
        data.kpis
          ? {
              ...data.kpis,
              lojasEncontradas: merged.length,
            }
          : null,
      );
      const paisLabel = concPaisMeta.label;
      setConcProgress(`Concluído · ${merged.length} loja(s) concorrentes`);
      if (data.saveError) {
        setError(`Erro ao gravar no banco: ${data.saveError}`);
        setNotice(null);
      } else {
        setNotice(
          merged.length > 0
            ? `${merged.length} loja(s) concorrentes em ${paisLabel}. O acervo do Banco de Dados do Modo Hunter foi atualizado.`
            : "Nenhuma loja encontrada ao vivo para este filtro agora. Tente ampliar o nicho ou buscar outra cidade.",
        );
      }
      setHunterDbTotal((prev) =>
        typeof data.totalBanco === "number"
          ? data.totalBanco
          : prev + Number(data.novasSalvas || 0),
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Falha no Hunter na Concorrência.",
      );
      setConcProgress(null);
    } finally {
      window.clearInterval(progressTick);
      setConcLoading(false);
      window.setTimeout(() => setConcProgress(null), 2200);
    }
  }

  async function lerTotalHunterDb(): Promise<number> {
    try {
      const res = await fetch("/api/hunter/banco?count=1");
      const data = (await res.json()) as { totalSalvas?: number };
      const total = Number(data.totalSalvas || 0);
      setHunterDbTotal(total);
      return total;
    } catch {
      return hunterDbTotal;
    }
  }

  async function esperarAutoScan(ms: number) {
    const fim = Date.now() + ms;
    while (Date.now() < fim) {
      if (autoScanPararRef.current) return;
      await new Promise((resolve) => window.setTimeout(resolve, 150));
    }
  }

  async function iniciarAutoScanBrasil() {
    if (autoScanRunning || concLoading) return;
    const nichoAuto =
      concNichoChipId === "todos"
        ? { label: "Todos os Nichos", query: "Todos os Nichos" }
        : {
            label: hunterProdutoNichoById(concNichoChipId)?.label || concNicho,
            query: concNicho.trim() || "Todos os Nichos",
          };
    const fila = montarFilaAutoScan(autoScanEscopo, autoScanLimite, nichoAuto);
    if (fila.length === 0) return;
    const continuo = autoScanLimite === "continuo";
    const limiteSessao = continuo
      ? Number.POSITIVE_INFINITY
      : Math.max(1, Math.floor(Number(autoScanLimite) || 1));
    let inicioOffset = lerOffsetAutoScan(autoScanEscopo, fila.length);
    autoScanPararRef.current = false;
    autoScanPausaRef.current = false;
    setAutoScanPaused(false);
    setAutoScanRunning(true);
    setError(null);
    setNotice(null);
    const inicioTotal = await lerTotalHunterDb();
    let novas = 0;
    let totalAtual = inicioTotal;
    let ciclo = 1;
    let falhasConsecutivas = 0;
    let processadas = 0;
    const textoProgresso = (indice: number, cidade: string, uf: string) =>
      `Varrendo ${cidade}/${uf} (${indice + 1}/${fila.length}${continuo ? ` · ciclo ${ciclo}` : ""}) · +${novas.toLocaleString("pt-BR")} lojas novas salvas · Total no banco: ${totalAtual.toLocaleString("pt-BR")}`;
    const falhaTemporariaOsm = (status: number, texto: string) => {
      const blob = texto.toLowerCase();
      return (
        status === 429 ||
        status === 502 ||
        status === 504 ||
        /timeout|timed out|não respondeu|nao respondeu|estourou o tempo|http 429|http 502|http 504|ocupado|falhou neste espelho|resposta inválida/.test(
          blob,
        )
      );
    };
    try {
      while (!autoScanPararRef.current) {
        for (let i = inicioOffset; i < fila.length; i += 1) {
          if (autoScanPararRef.current) break;
          if (processadas >= limiteSessao) break;
          while (autoScanPausaRef.current && !autoScanPararRef.current) {
            setAutoScanProgress(
              `Pausado · ${fila[i].cidade}/${fila[i].uf} (${i + 1}/${fila.length}${continuo ? ` · ciclo ${ciclo}` : ""}) · +${novas.toLocaleString("pt-BR")} lojas novas salvas · Total no banco: ${totalAtual.toLocaleString("pt-BR")}`,
            );
            await esperarAutoScan(250);
          }
          if (autoScanPararRef.current) break;
          const rodada = fila[i];
          salvarOffsetAutoScan(autoScanEscopo, i);
          setAutoScanPct(Math.round((i / fila.length) * 100));
          setAutoScanProgress(textoProgresso(i, rodada.cidade, rodada.uf));
          let temporaria = false;
          let novasCidade = 0;
          let brutosOsmCidade = 0;
          let saveErrorCidade = "";
          let totalBancoCidade: number | null = null;
          try {
            const res = await fetch("/api/afiliados/hunter-concorrencia", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                pais: "BR",
                cidade: rodada.cidade,
                estado: rodada.uf,
                nicho: rodada.query,
                incluirVistas: true,
                rodada: continuo ? ciclo - 1 : 0,
              }),
            });
            const data = (await res.json().catch(() => ({}))) as {
              error?: string;
              diagnostico?: string;
              oportunidades?: unknown[];
              results?: unknown[];
              leads?: unknown[];
              lojas?: unknown[];
              novasSalvas?: number;
              totalBanco?: number;
              saveError?: string | null;
              brutosOsm?: number;
              filtradas?: number;
              jaExistiam?: number;
              meta?: { erroExterno?: string | null; totalBruto?: number };
            };
            novasCidade = Math.max(0, Number(data.novasSalvas || 0));
            brutosOsmCidade = Math.max(
              0,
              Number(data.brutosOsm || data.meta?.totalBruto || 0),
            );
            if (typeof data.totalBanco === "number") {
              totalBancoCidade = data.totalBanco;
            }
            saveErrorCidade = String(data.saveError || "").trim();
            const aviso = [data.error, data.diagnostico, data.meta?.erroExterno]
              .filter(Boolean)
              .join(" ");
            const lojasRodada =
              data.lojas || data.oportunidades || data.results || data.leads || [];
            if (saveErrorCidade) {
              temporaria = false;
            } else if (
              (!res.ok || (lojasRodada.length === 0 && Boolean(data.meta?.erroExterno))) &&
              falhaTemporariaOsm(res.status, aviso)
            ) {
              temporaria = true;
            } else if (!res.ok) {
              throw new Error(
                data.error ||
                  data.diagnostico ||
                  "O Auto-Scan parou porque a busca do Hunter falhou.",
              );
            }
          } catch (err) {
            const mensagem = err instanceof Error ? err.message : "";
            if (falhaTemporariaOsm(0, mensagem) || /fetch|network|timeout/i.test(mensagem)) {
              temporaria = true;
            } else {
              throw err;
            }
          }
          if (temporaria) {
            falhasConsecutivas += 1;
            setAutoScanProgress(
              `Servidor OSM ocupado em ${rodada.cidade}/${rodada.uf} — pulando para próxima cidade em 3s...`,
            );
            if (falhasConsecutivas >= 5) {
              throw new Error(
                "O Auto-Scan parou após 5 falhas consecutivas do OpenStreetMap. Tente de novo em instantes.",
              );
            }
            salvarOffsetAutoScan(autoScanEscopo, i + 1);
            processadas += 1;
            await esperarAutoScan(3000);
            continue;
          }
          falhasConsecutivas = 0;
          processadas += 1;
          salvarOffsetAutoScan(autoScanEscopo, i + 1);
          novas += novasCidade;
          totalAtual = totalBancoCidade ?? totalAtual + novasCidade;
          setHunterDbTotal(totalAtual);
          setAutoScanPct(Math.round(((i + 1) / fila.length) * 100));
          if (saveErrorCidade) {
            const alerta = `Erro ao gravar no banco: ${saveErrorCidade}`;
            setError(alerta);
            setAutoScanProgress(alerta);
          } else {
            setAutoScanProgress(
              `${rodada.cidade}/${rodada.uf}: ${brutosOsmCidade.toLocaleString("pt-BR")} no OSM · ${novasCidade.toLocaleString("pt-BR")} novas salvas · Total no banco: ${totalAtual.toLocaleString("pt-BR")}`,
            );
          }
          if ((i < fila.length - 1 || continuo) && !autoScanPararRef.current) {
            await esperarAutoScan(2200);
          }
        }
        if (processadas >= limiteSessao || autoScanPararRef.current) break;
        if (!continuo) break;
        inicioOffset = 0;
        salvarOffsetAutoScan(autoScanEscopo, 0);
        ciclo += 1;
      }
      const totalFinal = Math.max(await lerTotalHunterDb(), totalAtual);
      novas = Math.max(novas, Math.max(0, totalFinal - inicioTotal));
      setHunterDbTotal(totalFinal);
      if (!autoScanPararRef.current && lerOffsetAutoScan(autoScanEscopo, fila.length) === 0) {
        salvarOffsetAutoScan(autoScanEscopo, 0);
      }
      setNotice(
        autoScanPararRef.current
          ? `Auto-Scan interrompido. +${novas} lojas novas no Banco de Dados do Modo Hunter (${totalFinal}).`
          : `Auto-Scan concluído. +${novas} lojas novas no Banco de Dados do Modo Hunter (${totalFinal}).`,
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Falha no Auto-Scan do Modo Hunter.",
      );
    } finally {
      setAutoScanRunning(false);
      setAutoScanPaused(false);
      autoScanPausaRef.current = false;
      autoScanPararRef.current = false;
      setAutoScanProgress(null);
      setAutoScanPct(0);
    }
  }

  async function criarSiteModeloOpp(
    opp: {
      nome?: string;
      cidade?: string;
      telefoneWhatsapp?: string;
      nicho?: string;
      concorrenteUrl?: string;
    },
    key: string,
  ) {
    setConcCloneKey(key);
    setError(null);
    setNotice("Capturando cardápio real da loja e montando prévia 4K...");
    setHunterCapture(null);
    setCloneStep(1);
    const stepTimer = window.setTimeout(() => setCloneStep(2), 900);
    try {
      const nichoId = parseNichoPreviaId(opp.nicho || concNicho.trim());
      const nicheMeta = NICHOS_PREVIA.find((n) => n.id === nichoId);
      const palette =
        PALETAS_ALTA_CONVERSAO.find((p) => p.id === nicheMeta?.paletaPreset) ||
        PALETAS_ALTA_CONVERSAO[0];
      const urlCaptura =
        String(hunterUrlOverride[key] || "").trim() ||
        String(opp.concorrenteUrl || "").trim();
      const captured = await capturarCardapioHunter(urlCaptura, nichoId);
      const catalogoManual = catalogoImportadoPayload();
      const catalogo =
        captured?.extraidoAutomaticamente && captured.catalogo.length
          ? captured.catalogo
          : catalogoManual || captured?.catalogo;
      const extraidoAutomaticamente = Boolean(
        captured?.extraidoAutomaticamente && captured.catalogo.length,
      );
      const totalItens =
        (extraidoAutomaticamente ? captured?.totalItens : 0) ||
        catalogo?.length ||
        contarItensImportados(menuImportado) ||
        nicheMeta?.catalogo?.length ||
        5;
      setCloneStep(2);
      const res = await fetch("/api/afiliados/previas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nomeEmpresa: String(opp.nome || "").trim() || "Loja Modelo",
          nichoId,
          paletaPreset: palette?.id,
          corPrimaria: palette?.primary,
          corSecundaria: palette?.secondary,
          whatsapp: opp.telefoneWhatsapp || undefined,
          cidade: opp.cidade || concCidade.trim() || undefined,
          catalogo,
          ...pricingPayload(),
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        previa?: PreviaListItem;
      };
      if (!res.ok || !data.previa) {
        throw new Error(data.error || "Falha ao criar site modelo.");
      }
      const previa = data.previa;
      setLastPrevia(previa);
      const previewUrl = absoluteLink(previa.link_previa);
      const msg = concWaTemplate
        .replace(/\{\{nome\}\}/gi, previa.nome_empresa)
        .replace(
          /\{\{cidade\}\}/gi,
          String(previa.cidade || opp.cidade || concCidade || "sua cidade"),
        )
        .replace(/\{\{link\}\}/gi, previewUrl);
      const phone = waDigits(opp.telefoneWhatsapp || "");
      const whatsappLink = phone
        ? `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`
        : `https://wa.me/?text=${encodeURIComponent(msg)}`;
      setCloneStep(3);
      setMenuImportado(null);
      setHunterCapture({
        extraidoAutomaticamente,
        totalItens,
      });
      setHunterPreviewByKey((atual) => ({ ...atual, [key]: previewUrl }));
      setCloneModal({
        previewUrl,
        whatsappLink,
        itensExtraidosCount: totalItens,
        nomeEmpresa: previa.nome_empresa,
        extraidoAutomaticamente,
        importSummary: {
          fonte: extraidoAutomaticamente ? "cardapio-real" : "template-nicho",
          comFotoReal: 0,
          comFotoGerada: extraidoAutomaticamente
            ? 0
            : nicheMeta?.catalogo?.length || 5,
          bannerOk: true,
          grounded: false,
        },
      });
      setNotice(
        extraidoAutomaticamente
          ? `Cardápio real importado automaticamente (${totalItens} itens)`
          : `Prévia pronta com itens do nicho. Suba um print do cardápio para importar o menu real.`,
      );
      await loadMe();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Falha ao criar site modelo.",
      );
      setCloneStep(0);
    } finally {
      window.clearTimeout(stepTimer);
      setConcCloneKey(null);
      window.setTimeout(() => setCloneStep(0), 1600);
    }
  }

  async function gerarPreviaEChamarWhatsapp(
    cliente: RadarCliente,
    key: string,
  ) {
    setRadarActionKey(key);
    setError(null);
    setNotice("Capturando cardápio real da loja e montando prévia 4K...");
    setHunterCapture(null);
    try {
      const { previa, extraidoAutomaticamente, totalItens } =
        await criarPreviaDeRadar(cliente, key);
      setLastPrevia(previa);
      setHunterPreviewByKey((atual) => ({
        ...atual,
        [key]: absoluteLink(previa.link_previa),
      }));
      const msg = whatsappMsgForPrevia(previa);
      await copyText(`hunter-cta-${key}`, msg);
      const phone = waDigits(cliente.telefone);
      const url = phone
        ? `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`
        : `https://wa.me/?text=${encodeURIComponent(msg)}`;
      window.open(url, "_blank", "noopener,noreferrer");
      setNotice(
        extraidoAutomaticamente
          ? `Cardápio real importado automaticamente (${totalItens} itens)`
          : `Prévia criada · mensagem copiada · WhatsApp aberto.`,
      );
      await loadMe();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Falha ao gerar prévia / WhatsApp.",
      );
    } finally {
      setRadarActionKey(null);
    }
  }

  async function gerarMaterialEstudio() {
    setEstudioLoading(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/afiliados/mentor-ia", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "estudio",
          materialType: estudioMaterial,
          nomeLoja: estudioNome.trim(),
          nicho: estudioNicho.trim(),
          cidade: estudioCidade.trim(),
          customPrompt: estudioCustom.trim() || undefined,
          refCode: payload?.afiliado?.codigo,
          appOrigin: resolveClientAppOrigin(),
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        reply?: string;
      };
      if (!res.ok && !data.reply) {
        throw new Error(data.error || "Falha no Estúdio IA.");
      }
      const reply = String(data.reply || "").trim();
      if (!reply) {
        throw new Error(data.error || "Resposta vazia do Estúdio IA.");
      }
      setEstudioReply(aplicarCodigoParceiro(reply));
      setNotice("Material gerado.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha no Estúdio IA.");
    } finally {
      setEstudioLoading(false);
    }
  }

  function waDigits(phone: string): string {
    const d = phone.replace(/\D/g, "");
    if (!d) return "";
    return d.startsWith("55") ? d : `55${d}`;
  }

  async function criarPreviaDeRadar(
    cliente: RadarCliente,
    key?: string,
  ): Promise<{
    previa: PreviaListItem;
    extraidoAutomaticamente: boolean;
    totalItens: number;
  }> {
    const nichoId = parseNichoPreviaId(radarNichoEfetivo);
    const palette =
      PALETAS_ALTA_CONVERSAO.find(
        (p) =>
          p.id ===
          (NICHOS_PREVIA.find((n) => n.id === nichoId)?.paletaPreset ||
            "vermelho_apetite"),
      ) || PALETAS_ALTA_CONVERSAO[0];

    const urlCaptura =
      String((key && hunterUrlOverride[key]) || "").trim() ||
      String(cliente.websiteAtual || "").trim();
    const captured = await capturarCardapioHunter(urlCaptura, nichoId);
    const catalogoManual = catalogoImportadoPayload();
    const catalogo =
      captured?.extraidoAutomaticamente && captured.catalogo.length
        ? captured.catalogo
        : catalogoManual || captured?.catalogo;
    const extraidoAutomaticamente = Boolean(
      captured?.extraidoAutomaticamente && captured.catalogo.length,
    );
    const totalItens =
      captured?.totalItens ||
      catalogo?.length ||
      contarItensImportados(menuImportado) ||
      0;
    setHunterCapture({
      extraidoAutomaticamente,
      totalItens,
    });

    const res = await fetch("/api/afiliados/previas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nomeEmpresa: cliente.nome,
        nichoId,
        paletaPreset: palette.id,
        corPrimaria: palette.primary,
        corSecundaria: palette.secondary,
        whatsapp: cliente.telefone || undefined,
        cidade: radarCidade.trim() || undefined,
        catalogo,
        ...pricingPayload(),
      }),
    });
    const data = (await res.json()) as {
      error?: string;
      previa?: PreviaListItem;
    };
    if (!res.ok || !data.previa) {
      throw new Error(data.error || "Falha ao criar prévia.");
    }
    return {
      previa: data.previa,
      extraidoAutomaticamente,
      totalItens,
    };
  }

  async function gerarPreviaRadar(cliente: RadarCliente, key: string) {
    setRadarActionKey(key);
    setError(null);
    setNotice("Capturando cardápio real da loja e montando prévia 4K...");
    setHunterCapture(null);
    try {
      const { previa, extraidoAutomaticamente, totalItens } =
        await criarPreviaDeRadar(cliente, key);
      setLastPrevia(previa);
      setHunterPreviewByKey((atual) => ({
        ...atual,
        [key]: absoluteLink(previa.link_previa),
      }));
      setNotice(
        extraidoAutomaticamente
          ? `Cardápio real importado automaticamente (${totalItens} itens)`
          : `Prévia de ${previa.nome_empresa} criada.`,
      );
      await loadMe();
      setDashTab("previas");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao criar prévia.");
    } finally {
      setRadarActionKey(null);
    }
  }

  async function chamarWhatsappRadar(cliente: RadarCliente, key: string) {
    setRadarActionKey(key);
    setError(null);
    setNotice("Capturando cardápio real da loja e montando prévia 4K...");
    setHunterCapture(null);
    try {
      const { previa, extraidoAutomaticamente, totalItens } =
        await criarPreviaDeRadar(cliente, key);
      setLastPrevia(previa);
      setHunterPreviewByKey((atual) => ({
        ...atual,
        [key]: absoluteLink(previa.link_previa),
      }));
      const msg = whatsappMsgForPrevia(previa);
      await copyText(`radar-wa-${key}`, msg);
      const phone = waDigits(cliente.telefone);
      const url = phone
        ? `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`
        : `https://wa.me/?text=${encodeURIComponent(msg)}`;
      window.open(url, "_blank", "noopener,noreferrer");
      setNotice(
        extraidoAutomaticamente
          ? `Cardápio real importado automaticamente (${totalItens} itens)`
          : `Prévia criada · mensagem copiada · WhatsApp aberto.`,
      );
      await loadMe();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Falha ao chamar no WhatsApp.",
      );
    } finally {
      setRadarActionKey(null);
    }
  }

  const headerDisplayName = displayNomeAfiliado(
    payload?.afiliado,
    userDisplayName ||
      (userEmail || payload?.afiliado?.email || "").split("@")[0] ||
      "Parceiro",
  );
  const headerAvatar =
    perfilAvatarUrl || payload?.afiliado?.avatar_url || "";
  const headerVipNivel = (payload?.vip?.nivel?.id || 1) as VipNivelId;
  const primeiroNomeParceiro = (() => {
    const bruto = String(payload?.afiliado?.nome || perfilNome || "").trim();
    const primeiro = bruto.split(/\s+/).filter(Boolean)[0] || "";
    return primeiro || "Parceiro MYN";
  })();
  const linkOficialParceiro =
    referralLink ||
    (payload?.afiliado?.codigo
      ? `https://mynewstore.com.br/?ref=${encodeURIComponent(payload.afiliado.codigo)}`
      : "https://mynewstore.com.br");
  const copysCampeas = buildCopysCampeas({
    nomeParceiro: primeiroNomeParceiro,
    nomeLoja: copyLeadNome,
    linkPrevia: copyLeadLink,
    linkParceiro: linkOficialParceiro,
  });

  const trailing = loggedIn ? (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={() => setCopysModalAberto(true)}
        aria-label="Copys Campeãs"
        className="inline-flex h-8 shrink-0 items-center rounded-full bg-zinc-950 px-2.5 text-[11px] font-semibold text-white sm:h-9 sm:px-3 sm:text-[12px]"
      >
        Copys Campeãs
      </button>
      <button
        type="button"
        onClick={() => setDashTab("ganhos")}
        className="hidden max-w-[10rem] truncate text-[12px] font-medium text-zinc-700 transition hover:text-zinc-900 lg:inline"
      >
        {headerDisplayName}
      </button>
      <VipEvolutionBadge
        variant="header"
        nivel={headerVipNivel}
        onClick={() => setDashTab("ranking")}
      />
      <button
        type="button"
        onClick={() => setDashTab("ganhos")}
        aria-label="Meus Ganhos & Saque Pix"
        className="inline-flex size-8 items-center justify-center overflow-hidden rounded-full bg-[#F5F5F7] text-[11px] font-semibold text-zinc-900 ring-1 ring-zinc-200/80"
      >
        {headerAvatar ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={headerAvatar} alt="" className="size-full object-cover" />
        ) : (
          iniciaisNome(headerDisplayName)
        )}
      </button>
      <button
        type="button"
        onClick={() => void logout()}
        className="inline-flex h-9 items-center gap-1.5 rounded-full px-2.5 text-[13px] font-medium text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 sm:px-3"
      >
        <LogOut className="size-3.5" strokeWidth={1.5} aria-hidden />
        <span className="hidden sm:inline">Sair</span>
      </button>
    </div>
  ) : null;

  const header = (
    <VitrineShellHeader active="afiliados" trailing={trailing} />
  );

  if (!authChecked) {
    return (
      <>
        {header}
        <main className={vt.main} aria-busy="true" aria-label="Carregando parceiros">
          <div className="space-y-3">
            <div className={`${vt.skeleton} h-8 w-48`} />
            <div className={`${vt.skeleton} h-4 w-72 max-w-full`} />
          </div>
          <div className="grid items-stretch gap-3 sm:grid-cols-3">
            <div className={`${vt.skeleton} h-28`} />
            <div className={`${vt.skeleton} h-28`} />
            <div className={`${vt.skeleton} h-28`} />
          </div>
          <div className={`${vt.skeleton} h-12 w-full`} />
          <div className="grid items-stretch gap-4 lg:grid-cols-2">
            <div className={`${vt.skeleton} h-56`} />
            <div className={`${vt.skeleton} h-56`} />
          </div>
        </main>
      </>
    );
  }

  if (!loggedIn) {
    return (
      <>
        {header}
        <main className={vt.main}>
          <div>
            <span className={vt.glassBadge}>MYN Partners</span>
            <h1 className={`mt-4 ${vt.title}`}>Parceiros</h1>
            <p className={`mt-2 max-w-xl ${vt.subtitle}`}>
              Criar Conta de Parceiro ou Entrar — VIP, Pix e vendas ficam
              vinculados à sua conta.
            </p>
            <p className="mt-3 max-w-xl text-[13px] leading-relaxed text-zinc-500">
              Depois do login: Estúdio IA e Treinamento &amp; Scripts (6 scripts),
              prévias com mídias 4K e Indique Parceiros {BONUS_INDICACAO_PCT}%.
              O botão I.A Assistente (canto inferior) já responde agora.
            </p>
          </div>
          <div className={`${vt.card} mx-auto w-full max-w-md`}>
            <ClientAuthPanel
              variant="parceiro"
              initialMode="criar"
              showModeSwitch
              nextPath="/parceiros"
              title="MYN Partners"
              subtitle="Prefira Continuar com Google. Seu código PARCEIRO-XXXX é gerado ao entrar."
              onAuthenticated={() => {
                setLoggedIn(true);
                void loadMe();
              }}
            />
          </div>
        </main>
        <div className="pointer-events-none fixed bottom-6 right-4 z-40 flex flex-col-reverse items-end gap-2 sm:right-6">
          <MentorIAPartnersWidget />
        </div>
      </>
    );
  }

  const stats = payload?.stats;
  const codigo = payload?.afiliado?.codigo || "…";
  const estrategiasEstudio = buildEstrategiasEstudio(
    payload?.afiliado?.codigo || "",
  );
  const estrategiasVisiveis =
    estudioFiltro === "todos"
      ? estrategiasEstudio
      : estrategiasEstudio.filter((item) => item.grupo === estudioFiltro);
  const modulosTreinamento = buildTreinamentoModulos(
    payload?.afiliado?.codigo || "",
  );
  const scriptsVenda = buildScriptsVenda(payload?.afiliado?.codigo || "");

  function toggleChecklist(id: string) {
    setChecklistFeitos((prev) => {
      const next = prev.includes(id)
        ? prev.filter((item) => item !== id)
        : [...prev, id];
      try {
        localStorage.setItem("myn-checklist-24h", JSON.stringify(next));
      } catch {
        /* storage cheio ou bloqueado */
      }
      return next;
    });
  }

  function abrirPassoChecklist(acao: ChecklistAcao) {
    if (acao === "whatsapp") {
      const texto = scriptsVenda[1]?.texto || scriptsVenda[0]?.texto || "";
      window.open(
        `https://wa.me/?text=${encodeURIComponent(texto)}`,
        "_blank",
        "noopener,noreferrer",
      );
      return;
    }
    goSection(acao);
  }

  function aplicarCodigoParceiro(text: string) {
    const code = payload?.afiliado?.codigo?.trim() || "";
    if (!code) return text;
    return text
      .replaceAll("SEU_CODIGO", code)
      .replaceAll("ref=CODIGO", `ref=${code}`)
      .replaceAll("convite=CODIGO", `convite=${code}`);
  }
  const pixChaveSalva = String(payload?.afiliado?.pix_chave || "").trim();
  const pixSalva = Boolean(pixChaveSalva);
  const pixChaveMascarada = maskPixChave(pixChaveSalva);
  const saldoDisponivelCentavos =
    stats?.saldoDisponivelCentavos ?? stats?.saldoCentavos ?? 0;
  const saldoEmLiberacaoCentavos = stats?.saldoEmLiberacaoCentavos ?? 0;
  const saldoOk = saldoDisponivelCentavos > 0;
  const podeSacar = Boolean(stats && saldoOk && pixSalva);
  const comissaoLabel =
    stats?.comissaoPorVendaLabel || formatBRLFromCentavos(comissaoAtual);
  const cdcArt49Texto = stats?.cdcArt49Texto || CDC_ART_49_TEXTO;
  const cdcArt49Paragrafo =
    stats?.cdcArt49ParagrafoUnico || CDC_ART_49_PARAGRAFO_UNICO;
  const cdcArt49Explicacao =
    stats?.cdcArt49Explicacao || CDC_ART_49_EXPLICACAO_SAQUE;
  const garantiaDias = stats?.garantiaDias || COMISSAO_GARANTIA_DIAS;
  const historicoComissoes = payload?.historicoComissoes || [];
  const timeline = buildTimeline(
    payload?.clientes || [],
    payload?.saques || [],
    comissaoAtual,
    comissaoLabel,
  );

  const vipNiveis = payload?.vip?.niveis || [...VIP_NIVEIS];
  const vendasAtivadas = stats?.vendasAtivadas ?? 0;
  const serverResgates = payload?.vip?.resgates || [];
  const allResgates = mergeResgates(serverResgates, localResgates);
  const resgatados = new Set(allResgates.map((r) => r.nivel));
  const nivelAtual = payload?.vip?.nivel || vipNiveis[0];
  const proximo = payload?.vip?.proximo ?? null;
  const progressoPct = payload?.vip?.progressoPct ?? 0;
  const ranking = payload?.ranking;
  const rankingRows = ranking?.rows || [];
  const podioMeta =
    ranking?.podio ||
    PODIO_PREMIOS.map((p) => ({
      ...p,
      premioLabel: formatBRLFromCentavos(p.premioCentavos),
    }));

  let saqueHint = "";
  if (!pixSalva) {
    saqueHint = "Cadastre sua chave Pix em Meu Perfil & Configurações.";
  } else if (!saldoOk) {
    saqueHint = "Chave Pix pronta · Aguardando saldo disponível > R$ 0,00";
  }


  const activeSectionLabel =
    DASH_TABS.find((t) => t.id === dashTab)?.label || "Parceiros";

  function goSection(id: DashTab) {
    setDashTab(id);
    if (id === "hunter") setMapResizeToken((n) => n + 1);
  }

  const sidebarNav = (
    <nav aria-label="Seções do portal" className="flex flex-col gap-1 p-3">
      {DASH_TABS.map((t) => {
        const active = dashTab === t.id;
        const Icon = t.Icon;
        return (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={active}
            title={t.label}
            onClick={() => goSection(t.id)}
            className={`group flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[13px] font-semibold tracking-tight transition ${
              active
                ? "bg-zinc-950 text-white shadow-sm"
                : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
            }`}
          >
            <Icon3D icon={Icon} active={active} size="sm" />
            <span className="min-w-0 leading-snug">{t.label}</span>
          </button>
        );
      })}
    </nav>
  );

  return (
    <>
      {header}
      <div className="relative isolate min-h-[calc(100vh-4rem)] lg:flex">
        {/* Desktop fixed left sidebar */}
        <aside className="fixed bottom-0 left-0 top-16 z-30 hidden w-64 shrink-0 flex-col border-r border-zinc-200/70 bg-white/75 backdrop-blur-2xl lg:flex">
          <div className="border-b border-zinc-200/70 px-4 py-4">
            <div className="flex flex-wrap items-center gap-2">
              <VitrineLogo size="sm" href={false} className="text-zinc-500" />
              <span className={`${vt.glassBadge} !px-2 !py-0.5 !text-[10px] uppercase tracking-[0.14em]`}>
                Partners
              </span>
            </div>
            <p className="mt-2 truncate text-[14px] font-semibold tracking-tight text-zinc-900">
              {headerDisplayName}
            </p>
            <p className="mt-0.5 font-mono text-[11px] text-zinc-500">{codigo}</p>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">{sidebarNav}</div>
          <div className="border-t border-zinc-200/70 p-3">
            <button
              type="button"
              onClick={() => void loadMe()}
              disabled={loading}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-zinc-200/80 bg-white/80 text-[13px] font-medium tracking-tight text-zinc-700 backdrop-blur-sm hover:bg-zinc-50 disabled:opacity-40"
            >
              <RefreshCw
                className={`size-3.5 ${loading ? "animate-spin" : ""}`}
                strokeWidth={1.75}
                aria-hidden
              />
              Atualizar
            </button>
          </div>
        </aside>

        {/* Work area */}
        <main className="min-w-0 flex-1 lg:pl-64">
          <div className="mx-auto max-w-7xl space-y-6 px-5 py-6 pb-28 sm:px-8 sm:py-8 lg:px-10 lg:pb-10">
            <div className="flex flex-wrap items-start justify-between gap-3 lg:hidden">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <VitrineLogo size="sm" href={false} className="text-zinc-500" />
                  <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-400">
                    Partners
                  </span>
                </div>
                <h1 className="mt-1 inline-flex items-center gap-2 text-[20px] font-semibold tracking-tight text-zinc-900">
                  <Icon3D
                    icon={DASH_TABS.find((t) => t.id === dashTab)?.Icon || LayoutDashboard}
                    variant="emerald"
                  />
                  {activeSectionLabel}
                </h1>
                {dashTab === "kit" ? (
                  <p className="mt-1 max-w-xl text-[13px] leading-relaxed text-zinc-500">
                    Crie imagens, templates e roteiros de vídeo em 4K pelo chat com IA ou baixe nossos modelos prontos de alta conversão.
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => void loadMe()}
                disabled={loading}
                className={btnGhost}
              >
                <RefreshCw
                  className={`size-4 ${loading ? "animate-spin" : ""}`}
                  strokeWidth={1.5}
                  aria-hidden
                />
                Atualizar
              </button>
            </div>

            <div className="hidden lg:block">
              <h1 className="inline-flex items-center gap-2 text-[22px] font-semibold tracking-tight text-zinc-900 sm:text-[26px]">
                <Icon3D
                  icon={DASH_TABS.find((t) => t.id === dashTab)?.Icon || LayoutDashboard}
                  variant="emerald"
                  size="lg"
                />
                {activeSectionLabel}
              </h1>
              <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-zinc-500 sm:text-[14px]">
                {dashTab === "kit"
                  ? "Crie imagens, templates e roteiros de vídeo em 4K pelo chat com IA ou baixe nossos modelos prontos de alta conversão."
                  : dashTab === "visao"
                    ? "Código, patente e os números reais da sua operação."
                    : dashTab === "criar"
                      ? "Uma oferta no topo vale para a prévia manual e para o estúdio."
                      : dashTab === "estudio"
                        ? "Textos com o seu código e a oferta de implantação R$ 0."
                        : "R$\u00a070/mês (hospedagem, suporte e todas as atualizações) · afiliado R$\u00a020 eterno · VIP 1–7"}
              </p>
            </div>

            {payload?.warning && (
              <p className={`${card} p-6 text-[14px] leading-relaxed text-zinc-500 sm:p-8`}>
                {payload.warning}
              </p>
            )}
            {error && (
              <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-[14px] text-red-700">
                {error}
              </p>
            )}
            {notice && (
              <p className="rounded-2xl border border-zinc-200 bg-white px-4 py-3 text-[14px] text-zinc-700 shadow-[0_2px_20px_rgba(0,0,0,0.03)]">
                {notice}
              </p>
            )}

            {loading && !payload ? (
              <div className="space-y-8" aria-busy="true" aria-label="Carregando painel">
                <div className="grid items-stretch gap-3 sm:grid-cols-3">
                  <div className={`${vt.skeleton} h-28`} />
                  <div className={`${vt.skeleton} h-28`} />
                  <div className={`${vt.skeleton} h-28`} />
                </div>
                <div className="grid items-stretch gap-4 lg:grid-cols-2">
                  <div className={`${vt.skeleton} h-52`} />
                  <div className={`${vt.skeleton} h-52`} />
                </div>
              </div>
            ) : (
              <>
            {/* SECTION: Visão Geral & Calculadora */}
            {dashTab === "visao" ? (
              <section className="min-w-0 space-y-4 overflow-x-hidden">
                <div className={`${card} p-5 sm:p-6`}>
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-zinc-200 bg-white py-1.5 pl-3.5 pr-1.5">
                        <span className="truncate font-mono text-[13px] font-semibold tracking-wide text-zinc-900 sm:text-[14px]">
                          {codigo}
                        </span>
                        <button
                          type="button"
                          onClick={() => void copyText("codigo", codigo)}
                          className="inline-flex h-9 shrink-0 items-center gap-1 rounded-full bg-[#18181B] px-3 text-[13px] font-medium text-white"
                        >
                          {copiedKey === "codigo" ? (
                            <Check className="size-3.5" strokeWidth={1.5} aria-hidden />
                          ) : (
                            <Copy className="size-3.5" strokeWidth={1.5} aria-hidden />
                          )}
                          {copiedKey === "codigo" ? "Copiado" : "Copiar"}
                        </button>
                      </div>
                      <span
                        className="inline-flex items-center rounded-full px-3 py-1.5 text-[12px] font-semibold text-white"
                        style={{ background: vipBannerStyle(nivelAtual.id).accent }}
                      >
                        {vipDisplayName(nivelAtual)} · {vipBannerStyle(nivelAtual.id).label}
                      </span>
                    </div>
                    <div className="w-full min-w-0 sm:max-w-[240px]">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-zinc-500">
                        <span>Próxima patente</span>
                        <span className="truncate text-zinc-800">
                          {proximo ? vipDisplayName(proximo) : "Topo"}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-100">
                        <div
                          className="h-full rounded-full bg-[#18181B] transition-[width] duration-700 ease-out"
                          style={{ width: `${proximo ? progressoPct : 100}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid min-w-0 grid-cols-2 items-stretch gap-3 lg:grid-cols-4">
                  <div className={`${card} flex h-full flex-col justify-between p-4 sm:p-5`}>
                    <p className={`${labelMuted} inline-flex items-center gap-2`}>
                      <Icon3D icon={Store} size="sm" />
                      Lojas Ativas
                    </p>
                    <p className={`mt-2 text-[26px] font-semibold tabular-nums leading-none sm:text-[28px] ${titleTight}`}>
                      {stats?.vendasAtivadas ?? 0}
                    </p>
                    <p className="mt-2 text-[12px] text-zinc-500">
                      {stats?.emNegociacao ?? 0} em negociação
                    </p>
                  </div>
                  <div className={`${card} flex h-full flex-col justify-between p-4 sm:p-5`}>
                    <p className={`${labelMuted} inline-flex items-center gap-2`}>
                      <Icon3D icon={Wallet} size="sm" variant="emerald" />
                      Renda Mensal Passiva
                    </p>
                    <p className="mt-2 text-[22px] font-semibold tabular-nums leading-none text-emerald-800 sm:text-[26px]">
                      {formatBRLFromCentavos(
                        (stats?.vendasAtivadas ?? 0) *
                          COMISSAO_MENSAL_RECORRENTE_REAIS *
                          100,
                      )}
                    </p>
                    <p className="mt-2 text-[12px] text-zinc-500">
                      {stats?.vendasAtivadas ?? 0} lojas × R$&nbsp;20,00/mês
                    </p>
                  </div>
                  <div className={`${card} flex h-full flex-col justify-between gap-3 p-4 sm:p-5`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className={`${labelMuted} inline-flex items-center gap-2`}>
                          <Icon3D icon={Wallet} size="sm" variant="amber" />
                          Saldo Pix Disponível
                        </p>
                        <p className="mt-2 text-[22px] font-semibold tabular-nums leading-none text-emerald-800 sm:text-[26px]">
                          {stats?.saldoDisponivelLabel ||
                            stats?.saldoLabel ||
                            "R$ 0,00"}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={saqueLoading || !podeSacar}
                        onClick={() => void solicitarSaque()}
                        className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-[#18181B] px-3 text-[12px] font-medium text-white disabled:opacity-40"
                      >
                        {saqueLoading ? (
                          <Loader2 className="size-3.5 animate-spin" strokeWidth={1.5} aria-hidden />
                        ) : (
                          <Wallet className="size-3.5" strokeWidth={1.5} aria-hidden />
                        )}
                        Sacar
                      </button>
                    </div>
                    <p className="text-[11px] leading-relaxed text-zinc-500">
                      {saldoEmLiberacaoCentavos > 0
                        ? `${stats?.saldoEmLiberacaoLabel} em liberação`
                        : saqueHint || "Pix na conta, após a trava de 7 dias"}
                    </p>
                  </div>
                  <div className={`${card} flex h-full flex-col justify-between p-4 sm:p-5`}>
                    <div>
                      <p className={labelMuted}>Meta do Dia</p>
                      <p className={`mt-2 text-[15px] font-semibold leading-snug ${titleTight}`}>
                        Feche a próxima loja hoje
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => goSection("concorrencia")}
                      className="mt-3 text-left text-[13px] font-semibold text-zinc-900 underline-offset-2 hover:underline"
                    >
                      Abrir Hunter & Fila Turbo →
                    </button>
                  </div>
                </div>

                <div className={`${card} min-w-0 p-5 sm:p-6`}>
                  <h3 className={`text-[17px] font-semibold ${titleTight}`}>
                    Calculadora de lucro
                  </h3>
                  <div className="mt-5 grid min-w-0 items-start gap-5 lg:grid-cols-2">
                    <div className="min-w-0 space-y-4">
                      <AffiliatePricingSelector
                        value={{
                          domainType: affiliatePricing.domainType,
                          setupFee: affiliatePricing.setupFee,
                        }}
                        onChange={setAffiliatePricing}
                      />
                      <label className="block space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className={labelMuted}>Lojas fechadas / semana</span>
                          <span className="text-[14px] font-semibold tabular-nums text-zinc-900">
                            {sitesSemana}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={1}
                          max={15}
                          step={1}
                          value={sitesSemana}
                          onChange={(e) => setSitesSemana(Number(e.target.value))}
                          className="h-2 w-full cursor-pointer appearance-none rounded-full bg-zinc-200 accent-zinc-900"
                        />
                      </label>
                      <div className="min-w-0">
                        <p className={labelMuted}>Link de indicação com esta oferta</p>
                        <div className="mt-2 flex min-w-0 flex-col gap-2">
                          <input
                            readOnly
                            value={detalhadaLink || `${OFFICIAL_APP_URL}/`}
                            className={`${inputApple} min-w-0 font-mono text-[13px]`}
                            aria-label="Link de indicação com a oferta selecionada"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              void copyText(
                                "link-oferta",
                                detalhadaLink || OFFICIAL_APP_URL,
                              )
                            }
                            className={`${btnGhost} w-full sm:w-auto`}
                          >
                            {copiedKey === "link-oferta"
                              ? "Copiado"
                              : "Copiar Link com Essa Oferta"}
                          </button>
                        </div>
                      </div>
                      <AffiliatePriceAnchorCard
                        chosenSetupFee={affiliatePricing.setupFee}
                        domainType={affiliatePricing.domainType}
                      />
                    </div>
                    <div className="grid min-w-0 gap-3">
                      <div className="rounded-2xl border border-zinc-200/80 bg-[#FAFAFA] p-4">
                        <p className={labelMuted}>Lucro implantação / mês</p>
                        <p className={`mt-2 text-[22px] font-semibold tabular-nums ${titleTight}`}>
                          {ganhosMes.implantacaoLabel}
                        </p>
                        <p className="mt-1 text-[12px] text-zinc-500">
                          {ganhosMes.sitesMes} lojas ×{" "}
                          {formatBRLFromCentavos(
                            Math.round(lucroImplantacaoReais * 100),
                          )}
                        </p>
                      </div>
                      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
                        <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-emerald-800">
                          Renda Mensal Passiva
                        </p>
                        <p className="mt-2 text-[28px] font-semibold tabular-nums leading-none text-emerald-900">
                          {ganhosMes.rendaMensalLabel}
                        </p>
                        <p className="mt-2 text-[13px] text-emerald-800/80">
                          {ganhosMes.lojasAtivas} lojas neste ritmo × R$&nbsp;
                          {COMISSAO_MENSAL_RECORRENTE_REAIS},00/mês
                        </p>
                      </div>
                      <div className="rounded-2xl bg-[#18181B] p-5 text-white">
                        <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-white/60">
                          Total 12 Meses
                        </p>
                        <p className="mt-2 text-[28px] font-semibold tabular-nums leading-none">
                          {ganhosMes.total12Label}
                        </p>
                        <p className="mt-2 text-[13px] text-white/60">
                          Implantação do ritmo + 12× a renda passiva
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className={`${card} p-5 sm:p-6`}>
                  <h2 className={`text-[17px] font-semibold ${titleTight}`}>
                    Plano em 3 passos até{" "}
                    {formatBRLFromCentavos(
                      Math.round(50 * lucroPorLojaReais * 100),
                    )}
                    /mês
                  </h2>
                  <p className="mt-1 text-[13px] text-zinc-500">
                    50 lojas ativas × R$&nbsp;{COMISSAO_MENSAL_RECORRENTE_REAIS},00/mês
                  </p>
                  <ol className="mt-4 grid items-stretch gap-3 lg:grid-cols-3">
                    {[
                      {
                        n: "1",
                        title: "Gere prévias no Hunter",
                        body: "Use Concorrência ou Mapa Global, marque leads e dispare a Fila Turbo no WhatsApp.",
                        cta: () => goSection("concorrencia"),
                        ctaLabel: "Abrir Hunter",
                      },
                      {
                        n: "2",
                        title: "Feche com Test Drive + upload de fotos",
                        body: `Mostre a prévia, ajuste o cardápio com fotos enviadas e publique a loja oficial (${formatBRLFromCentavos(affiliatePricing.monthlyCentavos)}/mês).`,
                        cta: () => goSection("treinamento"),
                        ctaLabel: "Ver treinamento",
                      },
                      {
                        n: "3",
                        title: `Receba R$ ${COMISSAO_MENSAL_RECORRENTE_REAIS},00 eternos e saque Pix`,
                        body: "A implantação entra no dia do fechamento. Os R$ 20,00 de cada loja entram quando a mensalidade começa, após 30 dias.",
                        cta: () => goSection("ganhos"),
                        ctaLabel: "Meus ganhos",
                      },
                    ].map((step) => (
                      <li
                        key={step.n}
                        className="flex h-full flex-col rounded-2xl border border-zinc-200/80 bg-[#FAFAFA] p-4"
                      >
                        <span className="flex size-8 items-center justify-center rounded-full bg-zinc-900 text-[12px] font-semibold text-white">
                          {step.n}
                        </span>
                        <p className="mt-3 text-[14px] font-semibold text-zinc-900">
                          {step.title}
                        </p>
                        <p className="mt-1 flex-1 text-[13px] leading-relaxed text-zinc-500">
                          {step.body}
                        </p>
                        <button
                          type="button"
                          onClick={step.cta}
                          className="mt-3 text-left text-[13px] font-semibold text-zinc-900 underline-offset-2 hover:underline"
                        >
                          {step.ctaLabel} →
                        </button>
                      </li>
                    ))}
                  </ol>
                </div>
              </section>
            ) : null}

            {/* TAB: Criar & Prospectar */}
            {dashTab === "criar" ? (
              <section className="mx-auto w-full min-w-0 max-w-3xl space-y-4">
                <AffiliatePricingSelector
                  value={{
                    domainType: affiliatePricing.domainType,
                    setupFee: affiliatePricing.setupFee,
                  }}
                  onChange={setAffiliatePricing}
                />
                <div className={`${card} min-w-0 break-words p-5 sm:p-6`}>
                  <h2 className={`text-[18px] font-semibold ${titleTight}`}>
                    Criar Prévia Manual
                  </h2>
                  <p className="mt-1 text-[13px] leading-relaxed text-zinc-500">
                    Nome, nicho e cidade. O banner 4K acompanha o nicho.
                  </p>
                  <div className="mt-4">
                    <ImportarCardapioButton
                      dropzone
                      nicho={previaNicho}
                      label="Subir Print ou PDF do Cardápio (A IA monta tudo sozinha)"
                      onImported={(menu) => {
                        setMenuImportado(menu);
                        if (menu.nomeLoja && !previaNome.trim()) {
                          setPreviaNome(menu.nomeLoja);
                        }
                      }}
                    />
                    {menuImportado ? (
                      <p className="mt-2 text-[12px] font-medium text-emerald-700">
                        A próxima prévia usa {contarItensImportados(menuImportado)} itens importados.
                      </p>
                    ) : null}
                  </div>

                  <div className="mt-5 space-y-3">
                    <label className="block text-[13px] text-zinc-500">
                      Nome da loja
                      <input
                        value={previaNome}
                        onChange={(e) => setPreviaNome(e.target.value)}
                        placeholder="Ex.: Burger do Zé"
                        className={`mt-1.5 ${inputApple}`}
                      />
                    </label>
                    <div>
                      <p className="text-[13px] text-zinc-500">Nicho</p>
                      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                        {MANUAL_PREVIEW_NICHES.map((item) => {
                          const selected = previaChipId === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              aria-pressed={selected}
                              onClick={() => {
                                setPreviaChipId(item.id);
                                if (item.id === "outro") {
                                  setPreviaNicho(
                                    parseNichoPreviaId(previaNichoOutro || "loja"),
                                  );
                                } else {
                                  setPreviaNicho(item.id);
                                  setPreviaNichoOutro("");
                                }
                                if (!previaBannerFile) setPreviaBannerUrl("");
                              }}
                              className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-3 py-2 text-[13px] font-semibold leading-snug transition ${
                                selected
                                  ? "bg-[#18181B] text-white"
                                  : "bg-[#F5F5F7] text-zinc-800 hover:bg-zinc-200"
                              }`}
                            >
                              {item.label}
                            </button>
                          );
                        })}
                      </div>
                      {previaChipId === "outro" ? (
                        <input
                          value={previaNichoOutro}
                          onChange={(e) => {
                            setPreviaNichoOutro(e.target.value);
                            setPreviaNicho(
                              parseNichoPreviaId(e.target.value || "loja"),
                            );
                          }}
                          placeholder="Digite o nicho (ex.: spa, podologia…)"
                          className={`mt-2 ${inputApple}`}
                        />
                      ) : null}
                    </div>
                    <label className="block text-[13px] font-medium text-zinc-700">
                      Cidade *
                      <input
                        value={previaCidade}
                        onChange={(e) => setPreviaCidade(e.target.value)}
                        placeholder="Ex.: Campinas, SP"
                        className={`mt-1.5 ${inputApple}`}
                        autoComplete="address-level2"
                      />
                    </label>
                  </div>

                  <div className="mt-5 rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-4">
                    <p className="text-[13px] font-semibold text-zinc-900">
                      Banner de Capa da Loja
                    </p>
                    <p className="mt-1 text-[12px] leading-relaxed text-zinc-700">
                      Envie uma imagem ou escolha um banner 4K do nicho antes de
                      gerar a prévia.
                    </p>
                    <button
                      type="button"
                      disabled={previaCreating}
                      onClick={() =>
                        document.getElementById("previa-banner-upload")?.click()
                      }
                      className="relative mt-3 flex aspect-[16/9] w-full items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-zinc-300 bg-white transition hover:border-zinc-900"
                    >
                      {previaBannerPreview || previaBannerUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={previaBannerPreview || previaBannerUrl}
                          alt="Banner escolhido"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-zinc-800">
                          <ImagePlus className="size-4" aria-hidden />
                          Enviar banner
                        </span>
                      )}
                    </button>
                    <input
                      id="previa-banner-upload"
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      disabled={previaCreating}
                      onChange={async (e) => {
                        const file = e.target.files?.[0] || null;
                        e.target.value = "";
                        if (!file) return;
                        try {
                          const compressed = await compressImageFile(file, {
                            maxWidth: 1600,
                          });
                          if (previaBannerPreview.startsWith("blob:")) {
                            URL.revokeObjectURL(previaBannerPreview);
                          }
                          setPreviaBannerFile(compressed);
                          setPreviaBannerUrl("");
                          setPreviaBannerPreview(
                            URL.createObjectURL(compressed),
                          );
                        } catch (err) {
                          setError(
                            err instanceof Error
                              ? err.message
                              : "Não foi possível ler o banner.",
                          );
                        }
                      }}
                    />
                    {previaBannerSuggestions.length > 0 ? (
                      <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
                        {previaBannerSuggestions.map((url) => {
                          const active =
                            !previaBannerFile && previaBannerUrl === url;
                          return (
                            <button
                              key={url}
                              type="button"
                              disabled={previaCreating}
                              onClick={() => {
                                if (previaBannerPreview.startsWith("blob:")) {
                                  URL.revokeObjectURL(previaBannerPreview);
                                }
                                setPreviaBannerFile(null);
                                setPreviaBannerPreview("");
                                setPreviaBannerUrl(url);
                              }}
                              className={`aspect-[4/3] overflow-hidden rounded-lg border-2 ${
                                active
                                  ? "border-zinc-900 ring-2 ring-zinc-900/15"
                                  : "border-zinc-200 hover:border-zinc-400"
                              }`}
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={url}
                                alt=""
                                className="h-full w-full object-cover"
                              />
                            </button>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>

                  <button
                    type="button"
                    disabled={previaCreating}
                    onClick={() => {
                      if (alertMissingPreviaFields()) return;
                      void criarPreviaRapida();
                    }}
                    className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-zinc-950 px-5 py-3.5 text-[15px] font-semibold text-white shadow-lg transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {previaCreating ? (
                      <Loader2
                        className="size-4 animate-spin"
                        strokeWidth={1.5}
                        aria-hidden
                      />
                    ) : (
                      <Wand2 className="size-4" strokeWidth={1.5} aria-hidden />
                    )}
                    Gerar Prévia
                  </button>

                {lastPrevia ? (
                  <div className="mt-5 rounded-3xl border border-emerald-200 bg-emerald-50 p-4 sm:p-5">
                    <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-emerald-800">
                      Prévia pronta
                    </p>
                    <p className={`mt-1 text-[18px] font-semibold ${titleTight}`}>
                      {lastPrevia.nome_empresa}
                    </p>
                    <div className="mt-4 grid gap-2 sm:grid-cols-3">
                      <Link
                        href={lastPrevia.link_previa}
                        target="_blank"
                        className="inline-flex min-h-11 min-w-0 items-center justify-center whitespace-normal rounded-full bg-white px-3 text-center text-[13px] font-semibold leading-snug text-zinc-950"
                      >
                        Ver Prévia 4K
                      </Link>
                      <a
                        href={`https://wa.me/?text=${encodeURIComponent(
                          whatsappMsgForPrevia(lastPrevia),
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-11 min-w-0 items-center justify-center whitespace-normal rounded-full bg-[#18181B] px-3 text-center text-[13px] font-semibold leading-snug text-white"
                      >
                        Mandar no WhatsApp com Script
                      </a>
                      <button
                        type="button"
                        onClick={() =>
                          void copyText(
                            "previa-pronta",
                            absoluteLink(lastPrevia.link_previa),
                          )
                        }
                        className="inline-flex min-h-11 min-w-0 items-center justify-center whitespace-normal rounded-full border border-zinc-300 bg-white px-3 text-center text-[13px] font-semibold leading-snug text-zinc-950"
                      >
                        {copiedKey === "previa-pronta"
                          ? "Link copiado"
                          : "Copiar Link"}
                      </button>
                    </div>
                  </div>
                ) : null}
                </div>

                <div className={`${card} min-w-0 break-words p-5 sm:p-6`}>
                  <h2 className={`text-[18px] font-semibold ${titleTight}`}>
                    Link Estúdio &quot;Modele com as Próprias Mãos&quot;
                  </h2>
                  <p className="mt-1 text-[13px] text-zinc-500">
                    Ativação desta oferta:{" "}
                    {affiliatePricing.setupFee <= 0
                      ? "R$ 0 Grátis"
                      : formatBRLFromCentavos(affiliatePricing.setupFeeCentavos)}
                    {" · "}
                    {affiliatePricing.domainType === "paid"
                      ? "Domínio .com.br"
                      : "Subdomínio"}
                  </p>
                  <label className="mt-4 block text-[13px] text-zinc-500">
                    Nome do lead (opcional)
                    <input
                      value={studioLeadNome}
                      onChange={(e) => setStudioLeadNome(e.target.value)}
                      placeholder="Ex.: Burger do Zé"
                      className={`mt-1.5 ${inputApple}`}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const codigo = payload?.afiliado?.codigo || "";
                      if (!codigo) return;
                      const qs = new URLSearchParams();
                      qs.set("modo", "studio");
                      qs.set("ref", codigo);
                      qs.set("preco", String(affiliatePricing.setupFee));
                      qs.set(
                        "plano",
                        affiliatePricing.domainType === "paid" ? "2" : "1",
                      );
                      const nome = studioLeadNome.trim() || previaNome.trim();
                      if (nome) qs.set("nome", nome);
                      if (previaChipId !== "outro" && previaNicho) {
                        qs.set("nicho", previaNicho);
                      }
                      void copyText(
                        "studio-link",
                        `${resolveClientAppOrigin()}/criar-loja?${qs.toString()}`,
                      );
                    }}
                    className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-zinc-950 px-5 py-3.5 text-[15px] font-semibold text-white transition hover:bg-zinc-800"
                  >
                    {copiedKey === "studio-link"
                      ? "Link do estúdio copiado"
                      : "Copiar Link Direto de Estúdio"}
                  </button>
                </div>
              </section>
            ) : null}

            {/* TAB: Hunter Global */}
            {dashTab === "hunter" ? (
              <section className="space-y-4">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {(
                    [
                      {
                        id: "oferta" as const,
                        label: `Oferta: R$ ${Number(affiliatePricing.setupFee) === 0 ? "0 Grátis" : Number(affiliatePricing.setupFee).toLocaleString("pt-BR")} + R$ 70/mês · Editar`,
                      },
                      {
                        id: "whatsapp" as const,
                        label: "Template WhatsApp · Editar",
                      },
                      {
                        id: "cardapio" as const,
                        label: menuImportado
                          ? `Cardápio: ${contarItensImportados(menuImportado)} itens · Editar`
                          : "Importar Cardápio Manual (Foto/PDF)",
                      },
                    ] as const
                  ).map((gaveta) => (
                    <button
                      key={`global-${gaveta.id}`}
                      type="button"
                      onClick={() =>
                        setHunterDrawer((atual) =>
                          atual === gaveta.id ? null : gaveta.id,
                        )
                      }
                      className={`min-h-11 w-full whitespace-normal rounded-full px-3 py-2 text-center text-[12px] font-semibold leading-snug ${
                        hunterDrawer === gaveta.id
                          ? "bg-[#18181B] text-white"
                          : "bg-white text-zinc-800 ring-1 ring-zinc-200"
                      }`}
                    >
                      {gaveta.label}
                    </button>
                  ))}
                </div>
                {hunterDrawer === "oferta" ? (
                  lastPrevia ? (
                    <LowTicketPricingConfigurator
                      value={{
                        domainType:
                          lastPrevia.domain_type || affiliatePricing.domainType,
                        setupFee:
                          lastPrevia.setup_fee ?? affiliatePricing.setupFee,
                      }}
                      onChange={setAffiliatePricing}
                      onSaveAndCopy={(pricing) =>
                        salvarValorPreviaECopiarLink(lastPrevia, pricing)
                      }
                    />
                  ) : (
                    <LowTicketPricingConfigurator
                      value={{
                        domainType: affiliatePricing.domainType,
                        setupFee: affiliatePricing.setupFee,
                      }}
                      onChange={setAffiliatePricing}
                      compact
                    />
                  )
                ) : null}
                {hunterDrawer === "whatsapp" ? (
                  <textarea
                    value={concWaTemplate}
                    onChange={(e) => {
                      setConcWaTemplateCustom(true);
                      setConcWaTemplate(e.target.value);
                    }}
                    rows={4}
                    className={`${inputApple} min-h-[96px] resize-y`}
                  />
                ) : null}
                {hunterDrawer === "cardapio" ? (
                  <ImportarCardapioButton
                    nicho={concNicho || previaNicho}
                    prominent={false}
                    label="Importar Cardápio Manual (Foto/PDF)"
                    onImported={(menu) => {
                      setMenuImportado(menu);
                      if (menu.nomeLoja && !previaNome.trim()) {
                        setPreviaNome(menu.nomeLoja);
                      }
                    }}
                  />
                ) : null}
                <div className={`${card} p-6 sm:p-8`}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="inline-flex items-center gap-1.5 text-[12px] font-medium text-zinc-500">
                        <Radar className="size-3.5" strokeWidth={1.5} aria-hidden />
                        Busca global
                      </p>
                      <h2 className={`mt-1.5 text-[18px] font-semibold ${titleTight}`}>
                        Hunter Global
                      </h2>
                      <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-zinc-500">
                        Qualquer cidade ou país. Pins esmeralda = sem site próprio
                        (alta chance). Grafite = já tem site.
                      </p>
                    </div>
                    {radarSource ? (
                      <span className="rounded-full bg-[#F5F5F7] px-2.5 py-1 text-[11px] font-medium text-zinc-500">
                        {radarSource === "google_places"
                          ? "Google Places"
                          : radarSource === "overpass_gemini"
                            ? "OSM + Gemini"
                            : "Gemini"}
                      </span>
                    ) : null}
                  </div>

                  <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <label className="block text-[13px] text-zinc-500">
                      País
                      <select
                        value={radarPais}
                        onChange={(e) =>
                          setRadarPais(e.target.value as RadarPaisCode)
                        }
                        className={`mt-1.5 ${inputApple}`}
                      >
                        {RADAR_PAISES.map((p) => (
                          <option key={p.code} value={p.code}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-[13px] text-zinc-500">
                      Cidade / bairro
                      <input
                        value={radarCidade}
                        onChange={(e) => setRadarCidade(e.target.value)}
                        placeholder="Vazio = nacional"
                        className={`mt-1.5 ${inputApple}`}
                        autoComplete="address-level2"
                      />
                    </label>
                    <label className="block text-[13px] text-zinc-500">
                      Nicho
                      <select
                        value={radarNichoSelect}
                        onChange={(e) =>
                          setRadarNichoSelect(e.target.value as NichoPreviaId)
                        }
                        className={`mt-1.5 ${inputApple}`}
                      >
                        {NICHOS_PREVIA.map((n) => (
                          <option key={n.id} value={n.id}>
                            {n.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-[13px] text-zinc-500">
                      Nicho livre
                      <input
                        value={radarNichoLivre}
                        onChange={(e) => setRadarNichoLivre(e.target.value)}
                        placeholder="Opcional"
                        className={`mt-1.5 ${inputApple}`}
                      />
                    </label>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200/80 bg-white px-3 py-1 text-[12px] font-medium text-zinc-700">
                      <span className="size-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
                      Sem site (neon emerald)
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200/80 bg-white px-3 py-1 text-[12px] font-medium text-zinc-700">
                      <span className="size-2 rounded-full bg-zinc-300 shadow-[0_0_8px_rgba(229,231,235,0.9)]" />
                      Já tem site (neon silver)
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={radarLoading || !radarNichoEfetivo}
                    onClick={() => void buscarRadarClientes()}
                    className={`mt-4 ${btnDark} disabled:opacity-50`}
                  >
                    {radarLoading ? (
                      <Loader2 className="size-4 animate-spin" strokeWidth={1.5} aria-hidden />
                    ) : (
                      <Radar className="size-4" strokeWidth={1.5} aria-hidden />
                    )}
                    {radarLoading
                      ? "Buscando…"
                      : radarCidade.trim()
                        ? "Buscar na cidade"
                        : "Scan nacional no mapa"}
                  </button>

                  {radarProgress ? (
                    <div
                      className="mt-3 flex items-center gap-2 rounded-xl border border-zinc-200/80 bg-[#F5F5F7] px-3.5 py-2.5 text-[13px] text-zinc-700"
                      role="status"
                      aria-live="polite"
                    >
                      {radarLoading ? (
                        <Loader2
                          className="size-3.5 shrink-0 animate-spin text-zinc-500"
                          strokeWidth={1.5}
                          aria-hidden
                        />
                      ) : (
                        <Radar
                          className="size-3.5 shrink-0 text-zinc-500"
                          strokeWidth={1.5}
                          aria-hidden
                        />
                      )}
                      <span className="font-medium">{radarProgress}</span>
                    </div>
                  ) : null}
                </div>

                {radarClientes.length > 0 ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-3">
                      {(
                        [
                          {
                            id: "todos" as const,
                            label: `Todos (${radarContagens.todos})`,
                          },
                          {
                            id: "com" as const,
                            label: `Com Link de Cardápio (Clonagem 1-Clique) (${radarContagens.com})`,
                          },
                          {
                            id: "sem" as const,
                            label: `Sem Site (${radarContagens.sem})`,
                          },
                        ] as const
                      ).map((filtro) => {
                        const ativo = radarPresenca === filtro.id;
                        return (
                          <button
                            key={filtro.id}
                            type="button"
                            onClick={() => setRadarPresenca(filtro.id)}
                            className={`min-h-11 w-full whitespace-normal rounded-full px-3 py-2 text-center text-[13px] font-semibold leading-snug ${
                              ativo
                                ? "bg-[#18181B] text-white"
                                : "bg-white text-zinc-800 ring-1 ring-zinc-200"
                            }`}
                          >
                            {filtro.label}
                          </button>
                        );
                      })}
                    </div>
                    <label className="inline-flex min-h-11 items-center gap-2 text-[13px] font-medium text-zinc-800">
                      <input
                        type="checkbox"
                        checked={radarSomenteWhatsappCelular}
                        onChange={(e) =>
                          setRadarSomenteWhatsappCelular(e.target.checked)
                        }
                        className="size-4 rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900/20"
                      />
                      Somente com WhatsApp Celular
                    </label>
                  <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
                    <ul className="max-h-[640px] space-y-3 overflow-y-auto lg:col-span-5">
                      {radarPorPresenca.map((c) => {
                        const idx = radarClientes.findIndex(
                          (item) =>
                            item.nome === c.nome &&
                            item.endereco === c.endereco &&
                            item.telefone === c.telefone,
                        );
                        const key = hunterClientKey(c, idx >= 0 ? idx : 0);
                        const filaKey = filaKeyHunter(c, idx >= 0 ? idx : 0);
                        const busy = radarActionKey === key;
                        const selected = hunterSelectedKey === key;
                        const inFila = filaSelectedKeys.includes(filaKey);
                        const semSite = Boolean(
                          c.semSiteProprio || !c.websiteAtual || c.siteExpirado,
                        );
                        const urlManual = String(
                          hunterUrlOverride[key] || "",
                        ).trim();
                        const urlOriginal = urlManual
                          ? urlManual.startsWith("http")
                            ? urlManual
                            : `https://${urlManual}`
                          : semSite
                            ? ""
                            : String(c.websiteAtual || "");
                        const dominio = dominioLeadCardapio(urlOriginal);
                        const previaPronta = hunterPreviewByKey[key];
                        return (
                          <li key={key}>
                            <div
                              className={`${card} w-full min-w-0 break-words p-5 text-left transition sm:p-6 ${
                                selected
                                  ? "ring-2 ring-[#18181B] ring-offset-2"
                                  : "hover:bg-zinc-50"
                              }`}
                            >
                              <div className="flex items-start gap-3">
                                <label
                                  className="mt-0.5 flex shrink-0 cursor-pointer items-center"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <input
                                    type="checkbox"
                                    checked={inFila}
                                    onChange={() => toggleFilaKey(filaKey)}
                                    className="size-4 rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900/20"
                                    aria-label={`Selecionar ${c.nome} para Fila Turbo`}
                                  />
                                </label>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setHunterSelectedKey(key);
                                    setLojaNome(c.nome);
                                    if (radarCidade.trim()) {
                                      setPreviaCidade(radarCidade.trim());
                                    }
                                  }}
                                  className="min-w-0 flex-1 text-left"
                                >
                              <div className="flex flex-wrap items-center gap-2">
                                <p className={`text-[14px] font-semibold ${titleTight}`}>
                                  {c.nome}
                                </p>
                                {c.siteExpirado ? (
                                  <span className="inline-flex items-center rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-800">
                                    Site Expirado / Fora do Ar
                                  </span>
                                ) : c.semSiteProprio ? (
                                  <span className="inline-flex items-center rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                                    Alta Chance
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center rounded-full bg-zinc-200/80 px-2 py-0.5 text-[11px] font-semibold text-zinc-600">
                                    Com site
                                  </span>
                                )}
                                {whatsappStatusLead(
                                  c.telefone,
                                  c.whatsappStatus,
                                ) === "valido" ? (
                                  <span className="inline-flex items-center rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                                    WhatsApp Celular Verificado
                                  </span>
                                ) : whatsappStatusLead(
                                    c.telefone,
                                    c.whatsappStatus,
                                  ) === "fixo" ? (
                                  <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                                    Telefone Fixo (Pode não ter WhatsApp)
                                  </span>
                                ) : null}
                                {c.rating != null ? (
                                  <span className="text-[11px] tabular-nums text-zinc-500">
                                    {c.rating.toFixed(1)}
                                  </span>
                                ) : null}
                              </div>
                              {c.endereco ? (
                                <p className="mt-1 flex items-start gap-1 text-[12px] text-zinc-500">
                                  <MapPin
                                    className="mt-0.5 size-3 shrink-0"
                                    strokeWidth={1.5}
                                    aria-hidden
                                  />
                                  <span>{c.endereco}</span>
                                </p>
                              ) : null}
                              {c.telefone ? (
                                <p className="mt-0.5 text-[12px] tabular-nums text-zinc-500">
                                  {c.telefone}
                                </p>
                              ) : null}
                              {dominio ? (
                                <p className="mt-0.5 truncate text-[11px] font-medium text-zinc-500">
                                  {dominio}
                                </p>
                              ) : (
                                <p className="mt-0.5 text-[11px] font-medium text-zinc-500">
                                  Sem site
                                </p>
                              )}
                              <p className="mt-1 text-[12px] font-semibold text-emerald-700">
                                {textoEconomiaHunter({
                                  websiteAtual: c.websiteAtual,
                                  semSiteProprio: c.semSiteProprio,
                                })}
                              </p>
                                </button>
                              </div>
                              {whatsappStatusLead(
                                c.telefone,
                                c.whatsappStatus,
                              ) === "valido" ? (
                                <a
                                  href={`https://wa.me/${c.telefone.replace(/\D/g, "")}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className={`mt-2 ${btnGhost} h-auto min-h-11 w-full whitespace-normal px-4 py-3 text-center`}
                                >
                                  Enviar no WhatsApp
                                </a>
                              ) : (
                                <a
                                  href={buscaWhatsappInstagram(
                                    c.nome,
                                    radarCidade.trim(),
                                  )}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className={`mt-2 ${btnGhost} h-auto min-h-11 w-full whitespace-normal px-4 py-3 text-center`}
                                >
                                  Buscar WhatsApp no Instagram
                                </a>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  void copyText(
                                    `radar-copy-${key}`,
                                    mensagemHunterCard(
                                      c.nome,
                                      radarCidade.trim() || c.endereco,
                                      hunterPreviewByKey[key] ||
                                        urlOriginal ||
                                        buscaCardapioGoogle(
                                          c.nome,
                                          radarCidade.trim(),
                                        ),
                                    ),
                                  )
                                }
                                className={`${btnGhost} h-auto min-h-11 w-full whitespace-normal px-4 py-3`}
                              >
                                {copiedKey === `radar-copy-${key}`
                                  ? "Mensagem copiada"
                                  : "Copiar Mensagem"}
                              </button>
                              {semSite ? (
                                <div className="mt-2 space-y-2">
                                  <a
                                    href={buscaCardapioGoogle(
                                      c.nome,
                                      radarCidade.trim(),
                                    )}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className={`${btnGhost} h-auto min-h-11 w-full whitespace-normal px-4 py-3 text-center`}
                                  >
                                    Buscar Cardápio no Google
                                  </a>
                                  <input
                                    type="url"
                                    value={hunterUrlOverride[key] || ""}
                                    onChange={(e) =>
                                      setHunterUrlOverride((atual) => ({
                                        ...atual,
                                        [key]: e.target.value,
                                      }))
                                    }
                                    placeholder="Colar link do cardápio (Instagram/iFood/Linktree)"
                                    className={`${inputApple} h-11 text-[13px]`}
                                  />
                                </div>
                              ) : null}
                              <div className="mt-2 grid grid-cols-1 gap-2">
                                {urlOriginal ? (
                                  <a
                                    href={urlOriginal}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className={`${btnDark} h-auto min-h-11 w-full whitespace-normal px-4 py-3 text-center`}
                                  >
                                    Abrir Loja Original
                                  </a>
                                ) : null}
                                {previaPronta ? (
                                  <a
                                    href={previaPronta}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className={`${btnGhost} h-auto min-h-11 w-full whitespace-normal px-4 py-3 text-center`}
                                  >
                                    Abrir Prévia 4K
                                  </a>
                                ) : null}
                              <button
                                type="button"
                                disabled={busy || Boolean(radarActionKey)}
                                onClick={() =>
                                  void gerarPreviaEChamarWhatsapp(c, key)
                                }
                                className={`w-full ${btnBlue} disabled:opacity-50`}
                              >
                                {busy ? (
                                  <Loader2
                                    className="size-3.5 animate-spin"
                                    strokeWidth={1.5}
                                    aria-hidden
                                  />
                                ) : (
                                  <Zap className="size-3.5" strokeWidth={1.5} aria-hidden />
                                )}
                                {busy
                                  ? "Capturando cardápio real da loja e montando prévia 4K..."
                                  : "Gerar Prévia 4K"}
                              </button>
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                    <div className="min-w-0 lg:col-span-7">
                      <HunterGlobalMap
                        clientes={radarClientes}
                        selectedKey={hunterSelectedKey}
                        resizeToken={mapResizeToken}
                        onSelect={(key) => {
                          setHunterSelectedKey(key);
                          const idx = radarClientes.findIndex(
                            (c, i) => hunterClientKey(c, i) === key,
                          );
                          const hit =
                            idx >= 0 ? radarClientes[idx] : undefined;
                          if (hit) {
                            setLojaNome(hit.nome);
                            if (radarCidade.trim()) {
                              setPreviaCidade(radarCidade.trim());
                            }
                          }
                        }}
                        clientKey={hunterClientKey}
                      />
                    </div>
                  </div>
                  </div>
                ) : (
                  <div
                    className={`${card} flex min-h-[240px] flex-col items-center justify-center gap-2 p-10 text-center`}
                  >
                    <MapPin className="size-6 text-zinc-400" strokeWidth={1.5} aria-hidden />
                    <p className="text-[14px] font-medium text-zinc-700">
                      País + nicho · cidade vazia = scan nacional
                    </p>
                    <p className="max-w-md text-[13px] text-zinc-500">
                      Pins SVG · esmeralda sem site · grafite com site · Fila Turbo.
                    </p>
                  </div>
                )}
              </section>
            ) : null}

            {/* TAB: Hunter na Concorrência */}
            {dashTab === "concorrencia" ? (
              <section className="space-y-4">
                <HunterModeSwitch
                  mode={concMode}
                  totalSalvas={hunterDbTotal}
                  onChange={setConcMode}
                />
                {concMode === "banco" ? (
                  <HunterDatabasePanel
                    onTotal={setHunterDbTotal}
                    previewBusyUrl={
                      concCloneKey?.startsWith("db:")
                        ? concCloneKey.slice(3)
                        : concCloneKey
                    }
                    copiedUrl={
                      copiedKey?.startsWith("hunter-db-")
                        ? copiedKey.replace("hunter-db-", "")
                        : null
                    }
                    onPreview={(lead: HunterLeadSalvo) => {
                      void criarSiteModeloOpp(
                        {
                          nome: lead.nome,
                          cidade: lead.cidade,
                          telefoneWhatsapp: lead.whatsapp,
                          nicho: lead.nicho || concNicho,
                          concorrenteUrl: lead.url,
                        },
                        `db:${lead.url}`,
                      );
                    }}
                    onCopy={(lead: HunterLeadSalvo) => {
                      void copyText(
                        `hunter-db-${lead.url}`,
                        mensagemHunterCard(
                          lead.nome,
                          lead.cidade || concCidade,
                          hunterPreviewByKey[`db:${lead.url}`] || lead.url,
                        ),
                      );
                    }}
                  />
                ) : null}
                {concMode === "hunter" ? (
                <>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {(
                    [
                      {
                        id: "oferta" as const,
                        label: `Oferta: R$ ${Number(affiliatePricing.setupFee) === 0 ? "0 Grátis" : Number(affiliatePricing.setupFee).toLocaleString("pt-BR")} + R$ 70/mês · Editar`,
                      },
                      {
                        id: "whatsapp" as const,
                        label: "Template WhatsApp · Editar",
                      },
                      {
                        id: "cardapio" as const,
                        label: menuImportado
                          ? `Cardápio: ${contarItensImportados(menuImportado)} itens · Editar`
                          : "Importar Cardápio Manual (Foto/PDF)",
                      },
                    ] as const
                  ).map((gaveta) => (
                    <button
                      key={gaveta.id}
                      type="button"
                      onClick={() =>
                        setHunterDrawer((atual) =>
                          atual === gaveta.id ? null : gaveta.id,
                        )
                      }
                      className={`min-h-11 w-full whitespace-normal rounded-full px-3 py-2 text-center text-[12px] font-semibold leading-snug ${
                        hunterDrawer === gaveta.id
                          ? "bg-[#18181B] text-white"
                          : "bg-white text-zinc-800 ring-1 ring-zinc-200"
                      }`}
                    >
                      {gaveta.label}
                    </button>
                  ))}
                </div>
                {hunterDrawer === "oferta" ? (
                  lastPrevia ? (
                    <LowTicketPricingConfigurator
                      value={{
                        domainType:
                          lastPrevia.domain_type || affiliatePricing.domainType,
                        setupFee:
                          lastPrevia.setup_fee ?? affiliatePricing.setupFee,
                      }}
                      onChange={setAffiliatePricing}
                      onSaveAndCopy={(pricing) =>
                        salvarValorPreviaECopiarLink(lastPrevia, pricing)
                      }
                    />
                  ) : (
                    <LowTicketPricingConfigurator
                      value={{
                        domainType: affiliatePricing.domainType,
                        setupFee: affiliatePricing.setupFee,
                      }}
                      onChange={setAffiliatePricing}
                      compact
                    />
                  )
                ) : null}
                {hunterDrawer === "whatsapp" ? (
                  <label className="block text-[13px] text-zinc-500">
                    Template WhatsApp (use {"{{nome}}"}, {"{{cidade}}"}, {"{{link}}"})
                    <textarea
                      value={concWaTemplate}
                      onChange={(e) => {
                        setConcWaTemplateCustom(true);
                        setConcWaTemplate(e.target.value);
                      }}
                      rows={4}
                      className={`mt-1.5 ${inputApple} min-h-[96px] resize-y`}
                    />
                  </label>
                ) : null}
                {hunterDrawer === "cardapio" ? (
                  <div className="rounded-2xl border border-zinc-200 bg-white p-3">
                    <ImportarCardapioButton
                      nicho={concNicho || previaNicho}
                      prominent={false}
                      label="Importar Cardápio Manual (Foto/PDF)"
                      onImported={(menu) => {
                        setMenuImportado(menu);
                        if (menu.nomeLoja && !previaNome.trim()) {
                          setPreviaNome(menu.nomeLoja);
                        }
                      }}
                    />
                    {menuImportado ? (
                      <p className="mt-2 text-[12px] font-medium text-emerald-700">
                        {contarItensImportados(menuImportado)} itens prontos para a próxima prévia.
                      </p>
                    ) : null}
                  </div>
                ) : null}
                {lastPrevia ? (
                  <div className="flex flex-wrap items-center gap-2">
                    {hunterCapture?.extraidoAutomaticamente ? (
                      <p className="inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-[12px] font-semibold text-emerald-800">
                        Cardápio real importado automaticamente (
                        {hunterCapture.totalItens} itens)
                      </p>
                    ) : null}
                    <a
                      href={absoluteLink(lastPrevia.link_previa)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`${btnGhost} max-w-full truncate`}
                    >
                      {absoluteLink(lastPrevia.link_previa)}
                    </a>
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(
                        whatsappMsgForPrevia(lastPrevia),
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={btnBlue}
                    >
                      Enviar no WhatsApp
                    </a>
                  </div>
                ) : null}

                <div className={`${card} p-4 sm:p-5`}>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
                    <label className="block text-[12px] text-zinc-500">
                      Cidade
                      <input
                        value={concCidade}
                        onChange={(e) => setConcCidade(e.target.value)}
                        placeholder="Bauru, Campinas…"
                        list="hunter-cidades-sugestao"
                        className={`mt-1 ${inputApple}`}
                        autoComplete="address-level2"
                      />
                      <datalist id="hunter-cidades-sugestao">
                        {HUNTER_CIDADES_SUGESTAO.map((cidade) => (
                          <option key={cidade} value={cidade} />
                        ))}
                      </datalist>
                    </label>
                    <label className="block text-[12px] text-zinc-500">
                      UF
                      <select
                        value={concEstadoUf}
                        onChange={(e) => setConcEstadoUf(e.target.value)}
                        className={`mt-1 ${inputApple}`}
                      >
                        <option value="">Todos</option>
                        {UFS_FILTRO.map((uf) => (
                          <option key={uf} value={uf}>
                            {uf}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-[12px] text-zinc-500">
                      Nicho
                      <select
                        value={concNichoChipId}
                        onChange={(e) => {
                          const id = e.target.value;
                          setConcNichoChipId(id);
                          if (id === "todos") {
                            setConcNicho("Todos os Nichos");
                            return;
                          }
                          const chip = hunterProdutoNichoById(id);
                          setConcNicho(chip ? chip.hunterQuery : id);
                        }}
                        className={`mt-1 ${inputApple}`}
                      >
                        <option value="todos">
                          Todos os Nichos (Cidade Completa - Máxima Velocidade)
                        </option>
                        {HUNTER_PRODUTO_NICHOS.map((chip) => (
                          <option key={chip.id} value={chip.id}>
                            {chip.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-[12px] text-zinc-500">
                      Concorrente
                      <select
                        value={concFiltro}
                        onChange={(e) => setConcFiltro(e.target.value)}
                        className={`mt-1 ${inputApple}`}
                      >
                        <option value="">Todos os Concorrentes</option>
                        <option value="anota">Anota AI</option>
                        <option value="goomer">Goomer</option>
                        <option value="cardapioweb">Cardápio Web</option>
                        <option value="menudino_olaclick">MenuDino / OlaClick</option>
                        <option value="ifood">iFood</option>
                      </select>
                    </label>
                    <div className="flex items-end">
                      <button
                        type="button"
                        disabled={
                          concLoading ||
                          autoScanRunning ||
                          concNicho.trim().length < 2
                        }
                        onClick={() => void buscarHunterConcorrencia()}
                        className={`${btnDark} w-full disabled:opacity-50`}
                      >
                        {concLoading ? (
                          <Loader2
                            className="size-4 animate-spin"
                            strokeWidth={1.5}
                            aria-hidden
                          />
                        ) : (
                          <Radar
                            className="size-4"
                            strokeWidth={1.5}
                            aria-hidden
                          />
                        )}
                        {concLoading
                          ? "Escaneando…"
                          : "Buscar Lojas (Scan Profundo)"}
                      </button>
                    </div>
                  </div>
                  <div className="mt-3 space-y-3 rounded-xl border border-zinc-200/80 bg-[#F5F5F7] p-3.5">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="text-[13px] font-semibold text-zinc-800">
                          Auto-Scan Brasil · OpenStreetMap 100% Gratuito & Ilimitado (Zero Créditos)
                        </p>
                        <p className="text-[12px] text-zinc-500">
                          {AVISO_MOTOR_OSM} Uma consulta por cidade puxa todas as lojas de comida e bebida de uma vez.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={concLoading || autoScanRunning}
                        onClick={() => void iniciarAutoScanBrasil()}
                        className={`${btnDark} disabled:opacity-50`}
                      >
                        {autoScanRunning ? (
                          <Loader2
                            className="size-4 animate-spin"
                            strokeWidth={1.5}
                            aria-hidden
                          />
                        ) : (
                          <Store
                            className="size-4"
                            strokeWidth={1.5}
                            aria-hidden
                          />
                        )}
                        {autoScanRunning
                          ? "Auto-Scan em andamento…"
                          : "Encher Banco (Auto-Scan Brasil)"}
                      </button>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <label className="block text-[12px] text-zinc-500">
                        Escopo
                        <select
                          value={autoScanEscopo}
                          disabled={autoScanRunning}
                          onChange={(e) =>
                            setAutoScanEscopo(e.target.value as AutoScanEscopo)
                          }
                          className={`mt-1 ${inputApple}`}
                        >
                          <option value="completo">
                            Brasil Completo (260+ Cidades · Capitais + Interiores)
                          </option>
                          <option value="interiores">
                            Interiores Fortes (230+ Cidades SP/Sul/Sudeste/CO/NE)
                          </option>
                          <option value="capitais">
                            Somente Capitais (27 Capitais do Brasil)
                          </option>
                          <option value="sp">
                            Estado de São Paulo Completo (75+ Cidades SP)
                          </option>
                        </select>
                      </label>
                      <label className="block text-[12px] text-zinc-500">
                        Limite de buscas
                        <select
                          value={autoScanLimite}
                          disabled={autoScanRunning}
                          onChange={(e) => {
                            const valor = e.target.value;
                            setAutoScanLimite(
                              valor === "continuo"
                                ? "continuo"
                                : (Number(valor) as 30 | 100 | 300),
                            );
                          }}
                          className={`mt-1 ${inputApple}`}
                        >
                          <option value={30}>30 buscas</option>
                          <option value={100}>100 buscas</option>
                          <option value={300}>300 buscas</option>
                          <option value="continuo">
                            Modo Contínuo (Ilimitado até Pausar)
                          </option>
                        </select>
                      </label>
                    </div>
                    {autoScanRunning || autoScanProgress ? (
                      <div className="space-y-2" role="status" aria-live="polite">
                        <div className="h-2 overflow-hidden rounded-full bg-white ring-1 ring-zinc-200">
                          <div
                            className="h-full rounded-full bg-[#18181B] transition-[width]"
                            style={{ width: `${autoScanPct}%` }}
                          />
                        </div>
                        <p
                          className={
                            autoScanProgress?.startsWith("Erro ao gravar no banco:")
                              ? "rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[13px] font-medium text-red-700"
                              : "text-[13px] text-zinc-700"
                          }
                        >
                          {autoScanProgress}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              const proximo = !autoScanPausaRef.current;
                              autoScanPausaRef.current = proximo;
                              setAutoScanPaused(proximo);
                            }}
                            className={btnGhost}
                          >
                            {autoScanPaused ? "Retomar Scan" : "Pausar / Parar Scan"}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              autoScanPararRef.current = true;
                              autoScanPausaRef.current = false;
                              setAutoScanPaused(false);
                            }}
                            className={btnGhost}
                          >
                            Parar Scan
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {HUNTER_CIDADES_SUGESTAO.map((cidade) => (
                      <button
                        key={cidade}
                        type="button"
                        onClick={() => {
                          setConcCidade(cidade);
                          setConcPais("BR");
                        }}
                        className={`inline-flex min-h-9 items-center rounded-full px-2.5 text-[11px] font-medium ${
                          concCidade === cidade
                            ? "bg-[#18181B] text-white"
                            : "bg-white text-zinc-700 ring-1 ring-zinc-200"
                        }`}
                      >
                        {cidade}
                      </button>
                    ))}
                  </div>

                  {concProgress || cloneStep > 0 ? (
                    <div
                      className="mt-3 space-y-2 rounded-xl border border-zinc-200/80 bg-[#F5F5F7] px-3.5 py-2.5 text-[13px] text-zinc-700"
                      role="status"
                      aria-live="polite"
                    >
                      {concProgress ? (
                        <div className="flex items-center gap-2">
                          {concLoading ? (
                            <Loader2
                              className="size-3.5 shrink-0 animate-spin text-zinc-500"
                              strokeWidth={1.5}
                              aria-hidden
                            />
                          ) : (
                            <Radar
                              className="size-3.5 shrink-0 text-zinc-500"
                              strokeWidth={1.5}
                              aria-hidden
                            />
                          )}
                          <span className="font-medium">{concProgress}</span>
                        </div>
                      ) : null}
                      {cloneStep > 0 ? (
                        <div className="space-y-2">
                          <p className="font-medium">
                            Capturando cardápio real da loja e montando prévia 4K...
                          </p>
                        <div className="flex flex-wrap items-center gap-2">
                          {[
                            { n: 1 as const, label: "1 · Capturando cardápio" },
                            { n: 2 as const, label: "2 · Montando prévia 4K" },
                            { n: 3 as const, label: "3 · Prévia pronta" },
                          ].map((s) => (
                            <span
                              key={s.n}
                              className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                                cloneStep >= s.n
                                  ? "bg-[#18181B] text-white"
                                  : "bg-white text-zinc-500"
                              }`}
                            >
                              {s.label}
                            </span>
                          ))}
                        </div>
                        </div>
                      ) : null}
                    </div>
                  ) : null}

                  {concDiagnostico ? (
                    <p
                      role="status"
                      className="mt-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-[13px] font-medium leading-relaxed text-amber-950"
                    >
                      {concDiagnostico}
                    </p>
                  ) : null}
                  {error ? (
                    <p
                      role="alert"
                      className="mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] font-medium leading-relaxed text-red-700"
                    >
                      {error}
                    </p>
                  ) : null}

                </div>

                {concFiltered.length > 0 ? (
                  <>
                  <div className="flex flex-col gap-3">
                    <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-3">
                      {(
                        [
                          {
                            id: "todos" as const,
                            label: `Todos (${concContagens.todos})`,
                          },
                          {
                            id: "com" as const,
                            label: `Com Link de Cardápio (Clonagem 1-Clique) (${concContagens.com})`,
                          },
                          {
                            id: "sem" as const,
                            label: `Sem Site (${concContagens.sem})`,
                          },
                        ] as const
                      ).map((filtro) => {
                        const ativo = concPresenca === filtro.id;
                        return (
                          <button
                            key={filtro.id}
                            type="button"
                            onClick={() => {
                              setConcPresenca(filtro.id);
                              setConcMostrar(50);
                            }}
                            className={`min-h-11 w-full whitespace-normal rounded-full px-3 py-2 text-center text-[13px] font-semibold leading-snug ${
                              ativo
                                ? "bg-[#18181B] text-white"
                                : "bg-white text-zinc-800 ring-1 ring-zinc-200"
                            }`}
                          >
                            {filtro.label}
                          </button>
                        );
                      })}
                    </div>
                    <label className="inline-flex min-h-11 items-center gap-2 text-[13px] font-medium text-zinc-800">
                      <input
                        type="checkbox"
                        checked={concSomenteWhatsappCelular}
                        onChange={(e) =>
                          setConcSomenteWhatsappCelular(e.target.checked)
                        }
                        className="size-4 rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900/20"
                      />
                      Somente com WhatsApp Celular
                    </label>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[14px] font-semibold text-zinc-950">
                        Exibindo {concPagina.length} de {concPorPresenca.length} lojas encontradas
                      </p>
                      <button
                        type="button"
                        onClick={() => setConcOrdenarMigracao((atual) => !atual)}
                        className={`min-h-11 rounded-full px-3 text-[12px] font-semibold ${
                          concOrdenarMigracao
                            ? "bg-emerald-600 text-white"
                            : "bg-white text-zinc-800 ring-1 ring-zinc-200"
                        }`}
                      >
                        Ordenar por Maior % de Migração
                      </button>
                    </div>
                    {concPorPresenca.length > 50 && concPagina.length < concPorPresenca.length ? (
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setConcMostrar((atual) =>
                              Math.min(concPorPresenca.length, Math.max(50, atual) + 30),
                            )
                          }
                          className={btnGhost}
                        >
                          Carregar mais 30 lojas
                        </button>
                        <button
                          type="button"
                          onClick={() => setConcMostrar(concPorPresenca.length)}
                          className={btnGhost}
                        >
                          Mostrar todas
                        </button>
                      </div>
                    ) : null}
                  </div>
                  <ul className="grid gap-3 sm:grid-cols-2">
                    {concPagina.map((opp, idx) => {
                      const key = concOppKey(opp, idx);
                      const filaKey = filaKeyConc(opp, idx);
                      const busy = concCloneKey === key;
                      const inFila = filaSelectedKeys.includes(filaKey);
                      const urlLoja = normalizarUrlConcorrente(
                        opp.concorrenteUrl,
                        opp.nome,
                        opp.cidade,
                        opp.concorrenteNome,
                      );
                      return (
                        <li key={key} className={`${card} p-5 sm:p-6`}>
                          <div className="flex items-start gap-3">
                            <label className="mt-0.5 flex shrink-0 cursor-pointer items-center">
                              <input
                                type="checkbox"
                                checked={inFila}
                                onChange={() => toggleFilaKey(filaKey)}
                                className="size-4 rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900/20"
                                aria-label={`Selecionar ${opp.nome} para Fila Turbo`}
                              />
                            </label>
                            <div className="min-w-0 flex-1">
                          {(() => {
                            const chance =
                              opp.chanceMigracao ?? chanceMigracaoLead(opp);
                            const alta = chance >= 80;
                            return (
                              <div className="mb-3">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span
                                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                      alta
                                        ? "bg-emerald-100 text-emerald-800"
                                        : "bg-amber-100 text-amber-900"
                                    }`}
                                  >
                                    {chance}% chance de migrar
                                  </span>
                                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                                    {textoEconomiaHunter(opp)}
                                  </span>
                                  <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-semibold text-zinc-800">
                                    Migração 1 Clique
                                  </span>
                                </div>
                                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-100">
                                  <div
                                    className={`h-full rounded-full ${alta ? "bg-emerald-500" : "bg-amber-400"}`}
                                    style={{ width: `${chance}%` }}
                                  />
                                </div>
                              </div>
                            );
                          })()}
                          <div className="flex flex-wrap items-center gap-2">
                            <p
                              className={`text-[14px] font-semibold ${titleTight}`}
                            >
                              {opp.nome}
                            </p>
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                              {`Concorrente: ${opp.plataformaDetectada || opp.concorrenteNome} · ${
                                tipoEconomiaHunter(opp) === "mensalidade"
                                  ? "Economia ~R$ 150–300/mês"
                                  : "Economia ~R$ 700+/mês"
                              }`}
                            </span>
                            {opp.jaExibida ? (
                              <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-500">
                                Já exibida antes
                              </span>
                            ) : null}
                            {opp.siteExpirado ? (
                              <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-800">
                                Site Expirado / Fora do Ar
                              </span>
                            ) : null}
                            {whatsappStatusLead(
                              opp.telefoneWhatsapp,
                              opp.whatsappStatus,
                            ) === "valido" ? (
                              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                                WhatsApp Celular Verificado
                              </span>
                            ) : whatsappStatusLead(
                                opp.telefoneWhatsapp,
                                opp.whatsappStatus,
                              ) === "fixo" ? (
                              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                                Telefone Fixo (Pode não ter WhatsApp)
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-1 text-[12px] text-zinc-500">
                            {opp.cidadeUF || opp.cidade}
                            {opp.pais ? ` · ${opp.pais}` : ""}
                            {opp.telefoneWhatsapp
                              ? ` · ${opp.telefoneWhatsapp}`
                              : ""}
                          </p>
                          <p className="mt-2 text-[12px] leading-relaxed text-zinc-600">
                            {opp.motivoOportunidade}
                          </p>
                          <p className="mt-2 text-[13px] font-semibold tabular-nums text-emerald-700">
                            {textoEconomiaHunter(opp)}
                          </p>
                          {(() => {
                            const urlManual = String(
                              hunterUrlOverride[key] || "",
                            ).trim();
                            const urlOriginal = urlManual
                              ? urlManual.startsWith("http")
                                ? urlManual
                                : `https://${urlManual}`
                              : oportunidadeSemSite(opp)
                                ? ""
                                : urlLoja;
                            const dominio = dominioLeadCardapio(urlOriginal);
                            return (
                              <>
                                {dominio ? (
                                  <p className="mt-1 truncate text-[12px] font-medium text-zinc-600">
                                    {(() => {
                                      try {
                                        const parsed = new URL(
                                          urlOriginal.startsWith("http")
                                            ? urlOriginal
                                            : `https://${urlOriginal}`,
                                        );
                                        return `${parsed.hostname.replace(/^www\./, "")}${parsed.pathname.replace(/\/$/, "")}`;
                                      } catch {
                                        return dominio;
                                      }
                                    })()}
                                  </p>
                                ) : (
                                  <p className="mt-1 text-[12px] font-medium text-zinc-500">
                                    Sem site
                                  </p>
                                )}
                                {(oportunidadeSemSite(opp) || opp.siteExpirado) &&
                                !urlManual ? (
                                  <div className="mt-2 space-y-2">
                                    <a
                                      href={buscaCardapioGoogle(
                                        opp.nome,
                                        opp.cidade,
                                      )}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className={`${btnGhost} h-auto min-h-11 w-full whitespace-normal px-4 py-3 text-center`}
                                    >
                                      Buscar Cardápio no Google
                                    </a>
                                    <input
                                      type="url"
                                      value={hunterUrlOverride[key] || ""}
                                      onChange={(e) =>
                                        setHunterUrlOverride((atual) => ({
                                          ...atual,
                                          [key]: e.target.value,
                                        }))
                                      }
                                      placeholder="Colar link do cardápio (Instagram/iFood/Linktree)"
                                      className={`${inputApple} h-11 text-[13px]`}
                                    />
                                  </div>
                                ) : oportunidadeSemSite(opp) ? (
                                  <input
                                    type="url"
                                    value={hunterUrlOverride[key] || ""}
                                    onChange={(e) =>
                                      setHunterUrlOverride((atual) => ({
                                        ...atual,
                                        [key]: e.target.value,
                                      }))
                                    }
                                    placeholder="Colar link do cardápio (Instagram/iFood/Linktree)"
                                    className={`mt-2 ${inputApple} h-11 text-[13px]`}
                                  />
                                ) : null}
                              </>
                            );
                          })()}
                          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                            {(() => {
                              const urlManual = String(
                                hunterUrlOverride[key] || "",
                              ).trim();
                              const urlOriginal = urlManual
                                ? urlManual.startsWith("http")
                                  ? urlManual
                                  : `https://${urlManual}`
                                : oportunidadeSemSite(opp)
                                  ? ""
                                  : urlLoja;
                              const previaPronta = hunterPreviewByKey[key];
                              return (
                                <>
                                  {urlOriginal ? (
                                    <a
                                      href={urlOriginal}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className={`${btnDark} h-auto min-h-11 w-full whitespace-normal px-4 py-3 text-center`}
                                    >
                                      Abrir Loja Original
                                    </a>
                                  ) : null}
                                  {previaPronta ? (
                                    <a
                                      href={previaPronta}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className={`${btnGhost} h-auto min-h-11 w-full whitespace-normal px-4 py-3 text-center`}
                                    >
                                      Abrir Prévia 4K
                                    </a>
                                  ) : null}
                                </>
                              );
                            })()}
                            <button
                              type="button"
                              disabled={busy || Boolean(concCloneKey)}
                              onClick={() => {
                                if (!inFila) toggleFilaKey(filaKey);
                                void criarSiteModeloOpp(opp, key);
                              }}
                              className={`${btnBlue} h-auto min-h-11 w-full whitespace-normal px-4 py-3 disabled:opacity-50`}
                            >
                              {busy ? (
                                <Loader2
                                  className="size-3.5 animate-spin"
                                  strokeWidth={1.5}
                                  aria-hidden
                                />
                              ) : (
                                <Zap
                                  className="size-3.5"
                                  strokeWidth={1.5}
                                  aria-hidden
                                />
                              )}
                              {busy
                                ? "Capturando cardápio real da loja e montando prévia 4K..."
                                : "Gerar Prévia 4K"}
                            </button>
                            {whatsappStatusLead(
                              opp.telefoneWhatsapp,
                              opp.whatsappStatus,
                            ) === "valido" ? (
                              <a
                                href={`https://wa.me/${opp.telefoneWhatsapp}?text=${encodeURIComponent(
                                  oportunidadeSemSite(opp)
                                    ? concWaTemplate
                                        .replace(/\{\{nome\}\}/gi, opp.nome)
                                        .replace(
                                          /\{\{cidade\}\}/gi,
                                          opp.cidade || "",
                                        )
                                        .replace(/\{\{link\}\}/gi, urlLoja)
                                    : scriptMigracao(opp),
                                )}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={`${btnGhost} h-auto min-h-11 w-full whitespace-normal px-4 py-3 text-center sm:col-span-2`}
                              >
                                Enviar no WhatsApp
                              </a>
                            ) : whatsappStatusLead(
                                opp.telefoneWhatsapp,
                                opp.whatsappStatus,
                              ) === "fixo" ? (
                              <a
                                href={buscaWhatsappInstagram(
                                  opp.nome,
                                  opp.cidade,
                                )}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={`${btnGhost} h-auto min-h-11 w-full whitespace-normal px-4 py-3 text-center sm:col-span-2`}
                              >
                                Buscar WhatsApp no Instagram
                              </a>
                            ) : (
                              <a
                                href={buscaWhatsappInstagram(
                                  opp.nome,
                                  opp.cidade,
                                )}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={`${btnGhost} h-auto min-h-11 w-full whitespace-normal px-4 py-3 text-center sm:col-span-2`}
                              >
                                Buscar WhatsApp no Instagram
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                void copyText(
                                  `hunter-copy-${key}`,
                                  mensagemHunterCard(
                                    opp.nome,
                                    opp.cidade || concCidade,
                                    hunterPreviewByKey[key] || urlLoja,
                                  ),
                                )
                              }
                              className={`${btnGhost} h-auto min-h-11 w-full whitespace-normal px-4 py-3 sm:col-span-2`}
                            >
                              {copiedKey === `hunter-copy-${key}`
                                ? "Mensagem copiada"
                                : "Copiar Mensagem"}
                            </button>
                          </div>
                          {cloneModal &&
                          concCloneKey === null &&
                          cloneModal.nomeEmpresa === opp.nome ? (
                            <a
                              href={editMenuLink(cloneModal.previewUrl)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={`mt-2 w-full ${btnGhost}`}
                            >
                              Editar Cardápio
                            </a>
                          ) : null}
                          <span className="mt-2 inline-flex items-center rounded-full bg-zinc-100 px-2.5 py-1 text-[11px] font-semibold text-zinc-700">
                            {concNichoChipId === "todos"
                              ? "Todos os Nichos"
                              : hunterProdutoNichoById(concNichoChipId)?.label ||
                                concNicho ||
                                "Nicho"}
                          </span>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                  {concPorPresenca.length > 50 && concPagina.length < concPorPresenca.length ? (
                    <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          setConcMostrar((atual) =>
                            Math.min(concPorPresenca.length, Math.max(50, atual) + 30),
                          )
                        }
                        className={btnGhost}
                      >
                        Carregar mais 30 lojas
                      </button>
                      <button
                        type="button"
                        onClick={() => setConcMostrar(concPorPresenca.length)}
                        className={btnGhost}
                      >
                        Mostrar todas
                      </button>
                    </div>
                  ) : null}
                  </>
                ) : (
                  <div
                    className={`${card} flex min-h-[200px] flex-col items-center justify-center gap-2 p-10 text-center`}
                  >
                    <Store
                      className="size-6 text-zinc-400"
                      strokeWidth={1.5}
                      aria-hidden
                    />
                    <p className="text-[14px] font-medium text-zinc-700">
                      {concDiagnostico || "Escolha cidade, UF e nicho e rode o scan profundo"}
                    </p>
                    {concDiagnostico ? null : (
                      <p className="max-w-md text-[13px] text-zinc-500">
                        Escolha o nicho, rode o scan e toque em Clonar / Fila Turbo.
                      </p>
                    )}
                  </div>
                )}

                {cloneModal ? (
                  <div
                    className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center"
                    role="dialog"
                    aria-modal="true"
                    aria-label="Site modelo pronto"
                  >
                    <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-[12px] font-medium text-zinc-500">
                            Prévia pronta · R$ 70/mês (hospedagem + suporte + updates)
                          </p>
                          <h3
                            className={`mt-1 text-[17px] font-semibold ${titleTight}`}
                          >
                            {cloneModal.nomeEmpresa}
                          </h3>
                          {cloneModal.extraidoAutomaticamente ? (
                            <p className="mt-2 inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-[12px] font-semibold text-emerald-800">
                              Cardápio real importado automaticamente (
                              {cloneModal.itensExtraidosCount} itens)
                            </p>
                          ) : (
                            <p className="mt-1 text-[13px] text-zinc-500">
                              {cloneModal.itensExtraidosCount} itens do template
                              de nicho · edite na prévia ou suba um print do
                              cardápio.
                            </p>
                          )}
                          {cloneModal.importSummary ? (
                            <ul className="mt-2 space-y-0.5 text-[12px] text-zinc-600">
                              <li>
                                Fonte:{" "}
                                <span className="font-medium text-zinc-800">
                                  {cloneModal.importSummary.fonte || "mix"}
                                </span>
                                {cloneModal.importSummary.grounded
                                  ? " · googleSearch"
                                  : ""}
                              </li>
                              <li>
                                Fotos reais:{" "}
                                {cloneModal.importSummary.comFotoReal ?? 0} ·
                                geradas/pack:{" "}
                                {cloneModal.importSummary.comFotoGerada ?? 0}
                              </li>
                              <li>
                                Banner:{" "}
                                {cloneModal.importSummary.bannerOk
                                  ? "ok"
                                  : "fallback nicho"}
                              </li>
                            </ul>
                          ) : null}
                        </div>
                        <button
                          type="button"
                          onClick={() => setCloneModal(null)}
                          className={btnGhost}
                          aria-label="Fechar"
                        >
                          <X className="size-4" strokeWidth={1.5} aria-hidden />
                        </button>
                      </div>
                      <a
                        href={cloneModal.previewUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-4 block truncate text-[13px] font-medium text-zinc-800 underline-offset-2 hover:underline"
                      >
                        {cloneModal.previewUrl}
                      </a>
                      {lastPrevia ? (
                        <div className="mt-4">
                          <LowTicketPricingConfigurator
                            compact
                            value={{
                              domainType:
                                lastPrevia.domain_type ||
                                affiliatePricing.domainType,
                              setupFee:
                                lastPrevia.setup_fee ??
                                affiliatePricing.setupFee,
                            }}
                            onChange={setAffiliatePricing}
                            onSaveAndCopy={(pricing) =>
                              salvarValorPreviaECopiarLink(lastPrevia, pricing)
                            }
                          />
                        </div>
                      ) : null}
                      <div className="mt-5 flex flex-wrap gap-2">
                        <a
                          href={cloneModal.whatsappLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={btnBlue}
                        >
                          <MessageCircle
                            className="size-4"
                            strokeWidth={1.5}
                            aria-hidden
                          />
                          Enviar no WhatsApp
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            void copyText(
                              "clone-wa",
                              decodeURIComponent(
                                cloneModal.whatsappLink.split("text=")[1] ||
                                  cloneModal.previewUrl,
                              ),
                            )
                          }
                          className={btnGhost}
                        >
                          <Copy
                            className="size-4"
                            strokeWidth={1.5}
                            aria-hidden
                          />
                          Copiar mensagem
                        </button>
                        <a
                          href={editMenuLink(cloneModal.previewUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={btnGhost}
                        >
                          <Eye
                            className="size-4"
                            strokeWidth={1.5}
                            aria-hidden
                          />
                          Editar Cardápio
                        </a>
                      </div>
                    </div>
                  </div>
                ) : null}
                </>
                ) : null}
              </section>
            ) : null}

            {/* TAB: Estúdio IA */}
            {dashTab === "estudio" ? (
              <section className="space-y-6">
                <div className={`${card} p-6 sm:p-8`}>
                  <p className="inline-flex items-center gap-1.5 text-[12px] font-medium text-zinc-500">
                    <Wand2 className="size-3.5" strokeWidth={1.5} aria-hidden />
                    Estúdio IA · Gemini
                  </p>
                  <h2 className={`mt-1.5 text-[18px] font-semibold ${titleTight}`}>
                    Gerar material de venda
                  </h2>
                  <p className="mt-1 text-[13px] leading-relaxed text-zinc-500">
                    O texto já sai com o seu link.
                  </p>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {ESTUDIO_MATERIAL_TYPES.map((t) => {
                      const active = estudioMaterial === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setEstudioMaterial(t.id)}
                          className={`max-w-full whitespace-normal rounded-full px-3.5 py-2 text-left text-[12px] font-semibold leading-snug transition ${
                            active
                              ? "bg-[#18181B] text-white"
                              : "bg-[#F5F5F7] text-zinc-600 hover:text-zinc-900"
                          }`}
                          title={t.hint}
                        >
                          {t.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-4 grid gap-3 sm:grid-cols-3">
                    <label className="block text-[13px] text-zinc-500">
                      Nome loja
                      <input
                        value={estudioNome}
                        onChange={(e) => setEstudioNome(e.target.value)}
                        placeholder="Ex.: Cantina da Praça"
                        className={`mt-1.5 ${inputApple}`}
                      />
                    </label>
                    <label className="block text-[13px] text-zinc-500">
                      Nicho
                      <input
                        value={estudioNicho}
                        onChange={(e) => setEstudioNicho(e.target.value)}
                        placeholder="Ex.: restaurante"
                        className={`mt-1.5 ${inputApple}`}
                      />
                    </label>
                    <label className="block text-[13px] text-zinc-500">
                      Cidade
                      <input
                        value={estudioCidade}
                        onChange={(e) => setEstudioCidade(e.target.value)}
                        placeholder="Ex.: Curitiba"
                        className={`mt-1.5 ${inputApple}`}
                      />
                    </label>
                  </div>

                  {estudioMaterial === "prompt_custom" ? (
                    <label className="mt-3 block text-[13px] text-zinc-500">
                      Prompt livre
                      <textarea
                        value={estudioCustom}
                        onChange={(e) => setEstudioCustom(e.target.value)}
                        rows={3}
                        placeholder="Descreva o material que precisa…"
                        className={`mt-1.5 min-h-[88px] resize-y ${inputApple}`}
                      />
                    </label>
                  ) : null}

                  <button
                    type="button"
                    disabled={
                      estudioLoading ||
                      (estudioMaterial === "prompt_custom" &&
                        !estudioCustom.trim())
                    }
                    onClick={() => void gerarMaterialEstudio()}
                    className={`mt-4 ${btnDark} disabled:opacity-50`}
                  >
                    {estudioLoading ? (
                      <Loader2 className="size-4 animate-spin" strokeWidth={1.5} aria-hidden />
                    ) : (
                      <Wand2 className="size-4" strokeWidth={1.5} aria-hidden />
                    )}
                    {estudioLoading ? "Gerando…" : "Gerar com IA"}
                  </button>

                  {estudioReply ? (
                    <div className="mt-4 space-y-3">
                      <div className="max-h-64 overflow-y-auto rounded-2xl bg-[#F5F5F7] px-4 py-3 text-[13px] leading-relaxed whitespace-pre-wrap text-zinc-700">
                        {estudioReply}
                      </div>
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <button
                          type="button"
                          onClick={() =>
                            void copyText(
                              "estudio-reply",
                              aplicarCodigoParceiro(estudioReply),
                            )
                          }
                          className={`flex-1 ${btnGhost}`}
                        >
                          {copiedKey === "estudio-reply" ? (
                            <Check className="size-4" strokeWidth={1.5} aria-hidden />
                          ) : (
                            <Copy className="size-4" strokeWidth={1.5} aria-hidden />
                          )}
                          {copiedKey === "estudio-reply" ? "Copiado" : "Copiar"}
                        </button>
                        <a
                          href={`https://wa.me/?text=${encodeURIComponent(aplicarCodigoParceiro(estudioReply))}`}
                          target="_blank"
                          rel="noreferrer"
                          className={`min-w-0 flex-1 whitespace-normal ${btnBlue}`}
                        >
                          <MessageCircle className="size-4" strokeWidth={1.5} aria-hidden />
                          Enviar no WhatsApp
                        </a>
                      </div>
                    </div>
                  ) : null}
                </div>

                <div className="min-w-0">
                  <h2 className={`text-[18px] font-semibold ${titleTight}`}>
                    Playbooks e scripts
                  </h2>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {(
                      [
                        ["todos", "Todos"],
                        ["whatsapp", "WhatsApp & Fechamento"],
                        ["tiktok", "TikTok & Reels"],
                        ["recrutar", "Recrutar Parceiros"],
                      ] as const
                    ).map(([id, label]) => {
                      const active = estudioFiltro === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setEstudioFiltro(id)}
                          className={`max-w-full whitespace-normal rounded-full px-3.5 py-2 text-left text-[12px] font-semibold leading-snug ${
                            active
                              ? "bg-[#18181B] text-white"
                              : "bg-white text-zinc-700 ring-1 ring-zinc-200"
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-4 grid min-w-0 grid-cols-1 items-stretch gap-3 md:grid-cols-2">
                    {estrategiasVisiveis.map((cardItem) => (
                      <div
                        key={cardItem.id}
                        className={`${card} flex h-full flex-col justify-between gap-4 p-6 sm:p-8`}
                      >
                        <div>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className={`text-[15px] font-semibold ${titleTight}`}>
                              {cardItem.titulo}
                            </h3>
                            <span className="rounded-full bg-[#F5F5F7] px-2.5 py-1 text-[11px] font-medium text-zinc-500">
                              {cardItem.resumo}
                            </span>
                          </div>
                          <p className="mt-3 max-h-64 overflow-y-auto text-[13px] leading-relaxed whitespace-pre-wrap text-zinc-600">
                            {cardItem.texto}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            void copyText(`estrat-${cardItem.id}`, cardItem.texto)
                          }
                          className={btnGhost}
                        >
                          {copiedKey === `estrat-${cardItem.id}` ? (
                            <Check className="size-4" strokeWidth={1.5} aria-hidden />
                          ) : (
                            <Copy className="size-4" strokeWidth={1.5} aria-hidden />
                          )}
                          {copiedKey === `estrat-${cardItem.id}`
                            ? "Copiado"
                            : "Copiar"}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            ) : null}

            {/* TAB: Meus Ganhos & Saque Pix (finance only) */}
            {dashTab === "ganhos" ? (
              <section className="space-y-4">
                <p className="rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-[13px] leading-relaxed text-sky-950">
                  Taxa Bancária: É descontado automaticamente {Math.round(STRIPE_TAXA_OPERACIONAL * 100)}% sobre o valor das vendas de implantação referente à tarifa de processamento bancário da Stripe. O valor exibido no seu saldo já é 100% líquido para saque.
                </p>
                <div className="grid items-stretch gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div className={`${card} flex h-full flex-col justify-between p-6 sm:p-8`}>
                    <p className={labelMuted}>Saldo disponível</p>
                    <p className={`mt-2 text-[28px] font-semibold tabular-nums text-emerald-800 ${titleTight}`}>
                      {stats?.saldoDisponivelLabel ||
                        stats?.saldoLabel ||
                        "R$ 0,00"}
                    </p>
                    <p className="mt-2 text-[12px] text-zinc-500">
                      Liberado para saque Pix
                    </p>
                  </div>
                  <div className={`${card} flex h-full flex-col justify-between p-6 sm:p-8`}>
                    <p className={labelMuted}>Em liberação</p>
                    <p className={`mt-2 text-[28px] font-semibold tabular-nums text-amber-800 ${titleTight}`}>
                      {stats?.saldoEmLiberacaoLabel || "R$ 0,00"}
                    </p>
                    <p className="mt-2 text-[12px] text-zinc-500">
                      Trava de {garantiaDias} dias (CDC Art. 49)
                    </p>
                  </div>
                  <div className={`${card} flex h-full flex-col justify-between p-6 sm:p-8`}>
                    <p className={labelMuted}>Comissão / loja</p>
                    <p className={`mt-2 text-[28px] font-semibold tabular-nums ${titleTight}`}>
                      {formatBRLFromCentavos(COMISSAO_MENSAL_RECORRENTE_CENTAVOS)}
                    </p>
                    <p className="mt-2 text-[12px] text-zinc-500">
                      Eterna enquanto a loja renovar no Stripe (R$ 70/mês)
                    </p>
                  </div>
                  <div className={`${card} flex h-full flex-col justify-between gap-3 p-6 sm:p-8`}>
                    <div>
                      <p className={labelMuted}>Saque Pix</p>
                      <p className="mt-1 text-[13px] text-zinc-500">
                        {pixSalva
                          ? `Chave Pix ativa: ${pixChaveMascarada}`
                          : "Cadastre a chave em Perfil & Configurações"}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={saqueLoading || !podeSacar}
                      onClick={() => void solicitarSaque()}
                      className={`${btnDark} disabled:opacity-40`}
                    >
                      {saqueLoading ? (
                        <Loader2 className="size-4 animate-spin" strokeWidth={1.5} aria-hidden />
                      ) : (
                        <Wallet className="size-4" strokeWidth={1.5} aria-hidden />
                      )}
                      Solicitar saque Pix
                    </button>
                    {saqueHint ? (
                      <p className="text-[12px] text-zinc-500">{saqueHint}</p>
                    ) : null}
                  </div>
                </div>

                <div className={`${card} space-y-3 p-6 sm:p-8`}>
                  <h2 className={`text-[16px] font-semibold ${titleTight}`}>
                    Carteira · trava legal de {garantiaDias} dias
                  </h2>
                  <p className="text-[13px] leading-relaxed text-zinc-700">
                    {cdcArt49Texto}
                  </p>
                  <p className="text-[13px] leading-relaxed text-zinc-600">
                    {cdcArt49Paragrafo}
                  </p>
                  <p className="text-[12px] leading-relaxed text-zinc-500">
                    {cdcArt49Explicacao}
                  </p>
                </div>

                {historicoComissoes.length > 0 ? (
                  <div className={`${card} p-6 sm:p-8`}>
                    <h2 className={`text-[16px] font-semibold ${titleTight}`}>
                      Histórico de comissões recorrentes
                    </h2>
                    <p className={`mt-1 ${labelMuted}`}>
                      Âmbar = em liberação (countdown) · Verde = disponível para saque
                    </p>
                    <ul className="mt-4 space-y-2">
                      {historicoComissoes.slice(0, 24).map((item) => (
                        <li
                          key={item.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-black/[0.04] px-3.5 py-2.5"
                        >
                          <div className="min-w-0">
                            <p className="text-[14px] font-medium tabular-nums text-zinc-900">
                              {formatBRLFromCentavos(item.valor_centavos)}
                            </p>
                            <p className="mt-0.5 text-[12px] text-zinc-500">
                              {item.created_at
                                ? new Date(item.created_at).toLocaleDateString(
                                    "pt-BR",
                                  )
                                : "—"}
                              {item.site_id ? ` · loja ${item.site_id.slice(0, 8)}` : ""}
                            </p>
                            {item.taxa_stripe_centavos ? (
                              <p className="mt-0.5 text-[12px] text-zinc-500">
                                Bruto {formatBRLFromCentavos(item.valor_bruto_centavos || item.valor_centavos)} − {Math.round(STRIPE_TAXA_OPERACIONAL * 100)}% taxa bancária {formatBRLFromCentavos(item.taxa_stripe_centavos)}
                              </p>
                            ) : null}
                          </div>
                          <span
                            className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium ${historyBadgeClass[item.badge_tone]}`}
                          >
                            {item.badge_label}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                <div className={`${card} min-w-0 break-words p-6 sm:p-8`}>
                  <p className={labelMuted}>Link ?ref= · comissão R$ 20/mês eterno</p>
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                    <input
                      readOnly
                      value={referralLink}
                      className={`${inputApple} min-w-0 font-mono text-[13px]`}
                      aria-label="Link de indicação"
                    />
                    <button
                      type="button"
                      onClick={() => void copyText("link-comissao", referralLink)}
                      className={btnGhost}
                    >
                      {copiedKey === "link-comissao" ? (
                        <Check className="size-4" strokeWidth={1.5} aria-hidden />
                      ) : (
                        <Copy className="size-4" strokeWidth={1.5} aria-hidden />
                      )}
                      {copiedKey === "link-comissao" ? "Copiado" : "Copiar"}
                    </button>
                  </div>
                </div>
                <div className={`${card} p-6 sm:p-8`}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="inline-flex items-center gap-1.5 text-[12px] font-medium text-zinc-500">
                        <Share2 className="size-3.5" strokeWidth={1.5} aria-hidden />
                        Rede · 1 nível
                      </p>
                      <h3 className={`mt-1.5 text-[18px] font-semibold ${titleTight}`}>
                        Indique Parceiros ({BONUS_INDICACAO_PCT}%)
                      </h3>
                      <p className="mt-1 max-w-xl text-[13px] leading-relaxed text-zinc-500">
                        {BONUS_INDICACAO_PCT}% sobre o ganho líquido do indicado ·
                        trava de {COMISSAO_GARANTIA_DIAS} dias (CDC Art. 49).
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => goSection("indique")}
                      className={btnDark}
                    >
                      Abrir Indique Parceiros
                    </button>
                  </div>
                  <div className="mt-4 grid items-stretch gap-3 sm:grid-cols-3">
                    <div className="rounded-2xl border border-zinc-200/80 bg-[#F5F5F7]/60 px-4 py-3">
                      <p className={labelMuted}>Parceiros</p>
                      <p className={`mt-1 text-[22px] font-semibold tabular-nums ${titleTight}`}>
                        {payload?.rede?.parceirosConvidados ?? 0}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-zinc-200/80 bg-[#F5F5F7]/60 px-4 py-3">
                      <p className={labelMuted}>Vendas da rede</p>
                      <p className={`mt-1 text-[22px] font-semibold tabular-nums ${titleTight}`}>
                        {payload?.rede?.vendasRede ?? 0}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-zinc-200/80 bg-[#F5F5F7]/60 px-4 py-3">
                      <p className={labelMuted}>Ganhos rede</p>
                      <p className={`mt-1 text-[22px] font-semibold tabular-nums ${titleTight}`}>
                        {payload?.rede?.ganhosRedeLabel ||
                          payload?.stats?.ganhosRedeLabel ||
                          "R$ 0,00"}
                      </p>
                    </div>
                  </div>
                </div>

                {(payload?.rede?.extrato || []).length > 0 ? (
                  <div className={`${card} overflow-hidden`}>
                    <div className="border-b border-zinc-200/80 px-5 py-4">
                      <h3 className={`text-[16px] font-semibold ${titleTight}`}>
                        Extrato da rede
                      </h3>
                    </div>
                    <ul className="divide-y divide-zinc-100">
                      {(payload?.rede?.extrato || []).slice(0, 12).map((e, i) => (
                        <li
                          key={`${e.created_at}-${i}`}
                          className="flex items-start justify-between gap-3 px-5 py-3.5"
                        >
                          <div>
                            <p className="text-[14px] font-medium text-zinc-900">
                              {e.descricao}
                            </p>
                            <p className="mt-0.5 text-[12px] tabular-nums text-zinc-500">
                              {new Date(e.created_at).toLocaleString("pt-BR")}
                            </p>
                          </div>
                          <p
                            className={`shrink-0 text-right text-[14px] font-semibold tabular-nums ${
                              e.valor_centavos >= 0
                                ? "text-zinc-900"
                                : "text-zinc-500"
                            }`}
                          >
                            {e.valor_centavos >= 0 ? "+" : ""}
                            {formatBRLFromCentavos(e.valor_centavos)}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </section>
            ) : null}

            {/* TAB: Minhas Prévias & Clientes */}
            {dashTab === "previas" ? (
              <section className="space-y-4">
                <div className="grid items-stretch gap-3 sm:grid-cols-2">
                  <div className={`${card} flex h-full flex-col justify-between p-6 sm:p-8`}>
                    <p className={labelMuted}>Lojas online</p>
                    <p className={`mt-2 text-[28px] font-semibold tabular-nums ${titleTight}`}>
                      {(payload?.clientes || []).filter(
                        (c) => c.status_pagamento === "ativo",
                      ).length}
                    </p>
                    <p className="mt-2 text-[12px] text-zinc-500">
                      Indicados com status ativo
                    </p>
                  </div>
                  <div className={`${card} flex h-full flex-col justify-between p-6 sm:p-8`}>
                    <p className={labelMuted}>Prévias abertas</p>
                    <p className={`mt-2 text-[28px] font-semibold tabular-nums ${titleTight}`}>
                      {previas.length}
                    </p>
                    <p className="mt-2 text-[12px] text-zinc-500">
                      Status PREVIEW · comissão e ref preservados
                    </p>
                  </div>
                </div>

                <div className={`${card} overflow-hidden`}>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.06] px-5 py-3.5">
                    <div>
                      <p className={`text-[16px] font-semibold ${titleTight}`}>
                        Minhas Prévias
                      </p>
                      <p className="mt-0.5 text-[12px] text-zinc-500">
                        Selecionar, abrir, copiar ou excluir em lote
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {previas.length > 0 ? (
                        <>
                          <label className="inline-flex items-center gap-1.5 text-[12px] font-medium text-zinc-600">
                            <input
                              type="checkbox"
                              checked={
                                previaSelectedIds.length > 0 &&
                                previaSelectedIds.length === previas.length
                              }
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setPreviaSelectedIds(previas.map((p) => p.id));
                                } else {
                                  setPreviaSelectedIds([]);
                                }
                              }}
                              className="size-3.5 rounded border-zinc-300"
                            />
                            Selecionar todas
                          </label>
                          <button
                            type="button"
                            disabled={
                              previaSelectedIds.length === 0 ||
                              previaBatchDeleting
                            }
                            onClick={() => void excluirPreviasSelecionadas()}
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-red-200 px-3 text-[12px] font-medium text-red-700 hover:bg-red-50 disabled:opacity-40"
                          >
                            {previaBatchDeleting ? (
                              <Loader2
                                className="size-3.5 animate-spin"
                                strokeWidth={1.5}
                                aria-hidden
                              />
                            ) : (
                              <Trash2
                                className="size-3.5"
                                strokeWidth={1.5}
                                aria-hidden
                              />
                            )}
                            Excluir ({previaSelectedIds.length})
                          </button>
                        </>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => {
                          setLastPrevia(null);
                          setPreviaModalOpen(true);
                        }}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#18181B] px-3.5 text-[13px] font-medium text-white"
                      >
                        <Plus className="size-3.5" strokeWidth={1.5} aria-hidden />
                        Nova prévia
                      </button>
                    </div>
                  </div>
                  {previas.length === 0 ? (
                    <p className="px-5 py-8 text-center text-[14px] text-zinc-500">
                      Nenhuma prévia ainda. Monte em segundos e envie no WhatsApp.
                    </p>
                  ) : (
                    <ul className="divide-y divide-black/[0.04]">
                      {previas.map((p) => {
                        const cardPricing = pricingForPreviaItem(p);
                        return (
                        <li
                          key={p.id}
                          className="flex flex-col gap-3 px-4 py-3.5"
                        >
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={previaSelectedIds.includes(p.id)}
                                onChange={(e) => {
                                  setPreviaSelectedIds((prev) =>
                                    e.target.checked
                                      ? [...prev, p.id]
                                      : prev.filter((x) => x !== p.id),
                                  );
                                }}
                                aria-label={`Selecionar ${p.nome_empresa}`}
                                className="size-3.5 shrink-0 rounded border-zinc-300"
                              />
                              <span
                                className="size-2.5 shrink-0 rounded-full"
                                style={{ background: p.corPrimaria || "#18181B" }}
                                aria-hidden
                              />
                              <p className="truncate font-medium text-zinc-900">
                                {p.nome_empresa}
                              </p>
                            </div>
                            <p className="mt-1 text-[12px] text-zinc-500">
                              {p.nichoLabel}
                              {p.cidade ? ` · ${p.cidade}` : ""} · {p.created_label}
                              {" · "}
                              {cardPricing.domainType === "free"
                                ? cardPricing.setupFee <= 0
                                  ? "R$0 Grátis"
                                  : formatBRLFromCentavos(
                                      cardPricing.setupFeeCentavos,
                                    )
                                : Math.round(cardPricing.setupFee * 100) === 5000
                                  ? "R$50 domínio incluso"
                                  : formatBRLFromCentavos(
                                      cardPricing.setupFeeCentavos,
                                    )}
                            </p>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                void copyText(
                                  `previa-${p.id}`,
                                  absoluteLink(p.link_previa),
                                )
                              }
                              className="inline-flex min-h-9 items-center gap-1 rounded-full border border-zinc-200 px-3 text-[12px] font-medium text-zinc-700"
                            >
                              {copiedKey === `previa-${p.id}` ? (
                                <Check className="size-3.5" strokeWidth={1.5} aria-hidden />
                              ) : (
                                <Copy className="size-3.5" strokeWidth={1.5} aria-hidden />
                              )}
                              Copiar link
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void copyText(
                                  `wa-${p.id}`,
                                  whatsappMsgForPrevia(p),
                                )
                              }
                              className="inline-flex min-h-9 items-center gap-1 rounded-full border border-zinc-200 px-3 text-[12px] font-medium text-zinc-700"
                            >
                              {copiedKey === `wa-${p.id}` ? (
                                <Check className="size-3.5" strokeWidth={1.5} aria-hidden />
                              ) : (
                                <MessageCircle className="size-3.5" strokeWidth={1.5} aria-hidden />
                              )}
                              Copiar WhatsApp
                            </button>
                            <Link
                              href={p.link_previa}
                              target="_blank"
                              className="inline-flex min-h-9 items-center gap-1 rounded-full border border-zinc-200 px-3 text-[12px] font-medium text-zinc-700"
                            >
                              <Eye className="size-3.5" strokeWidth={1.5} aria-hidden />
                              Visualizar
                            </Link>
                            <a
                              href={editMenuLink(p.link_previa)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex min-h-9 items-center gap-1 rounded-full border border-zinc-200 px-3 text-[12px] font-medium text-zinc-700"
                            >
                              Editar Cardápio
                            </a>
                            <Link
                              href={p.link_wizard}
                              className="inline-flex min-h-9 items-center gap-1 rounded-full bg-zinc-900 px-3 text-[12px] font-medium text-white"
                            >
                              Preencher passo a passo
                            </Link>
                            <button
                              type="button"
                              onClick={() =>
                                void copyText(
                                  `ativar-${p.id}`,
                                  absoluteLink(p.link_ativar),
                                )
                              }
                              className="inline-flex min-h-9 items-center gap-1 rounded-full border border-zinc-200 px-3 text-[12px] font-medium text-zinc-700"
                            >
                              {copiedKey === `ativar-${p.id}` ? (
                                <Check className="size-3.5" strokeWidth={1.5} aria-hidden />
                              ) : (
                                <ExternalLink className="size-3.5" strokeWidth={1.5} aria-hidden />
                              )}
                              Enviar link cliente finalizar
                            </button>
                            <button
                              type="button"
                              disabled={previaDeletingId === p.id}
                              onClick={() => void excluirPrevia(p.id)}
                              aria-label={`Excluir prévia ${p.nome_empresa}`}
                              className="inline-flex min-h-9 items-center gap-1 rounded-full border border-zinc-200 px-3 text-[12px] font-medium text-zinc-700 hover:border-red-200 hover:text-red-700 disabled:opacity-40"
                            >
                              {previaDeletingId === p.id ? (
                                <Loader2 className="size-3.5 animate-spin" strokeWidth={1.5} aria-hidden />
                              ) : (
                                <Trash2 className="size-3.5" strokeWidth={1.5} aria-hidden />
                              )}
                              Excluir
                            </button>
                          </div>
                          </div>
                          <LowTicketPricingConfigurator
                            compact
                            value={{
                              domainType: cardPricing.domainType,
                              setupFee: cardPricing.setupFee,
                            }}
                            onSaveAndCopy={(pricing) =>
                              salvarValorPreviaECopiarLink(p, pricing)
                            }
                          />
                        </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                <div className={`${card} overflow-hidden`}>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.06] px-5 py-3.5">
                    <p className={`text-[16px] font-semibold ${titleTight}`}>
                      Carteira de indicados
                    </p>
                    <button
                      type="button"
                      disabled={
                        clienteSelectedIds.length === 0 || clienteBatchDeleting
                      }
                      onClick={() =>
                        void excluirClientesSelecionados(
                          clienteSelectedIds,
                          "carteira",
                        )
                      }
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-zinc-200 px-3 text-[12px] font-medium text-zinc-700 hover:border-red-200 hover:text-red-700 disabled:opacity-40"
                    >
                      {clienteBatchDeleting ? (
                        <Loader2
                          className="size-3.5 animate-spin"
                          strokeWidth={1.5}
                          aria-hidden
                        />
                      ) : (
                        <Trash2
                          className="size-3.5"
                          strokeWidth={1.5}
                          aria-hidden
                        />
                      )}
                      Remover ({clienteSelectedIds.length})
                    </button>
                  </div>
                  <div className={vt.tableWrap}>
                    <table className="min-w-full text-left text-[14px]">
                      <thead>
                        <tr className="border-b border-black/[0.06] text-[12px] font-medium text-zinc-500">
                          <th className="px-5 py-3 text-left">
                            <input
                              type="checkbox"
                              aria-label="Selecionar todos os indicados"
                              checked={
                                (payload?.clientes || []).length > 0 &&
                                clienteSelectedIds.length ===
                                  (payload?.clientes || []).length
                              }
                              onChange={(e) => {
                                const rows = payload?.clientes || [];
                                setClienteSelectedIds(
                                  e.target.checked
                                    ? rows.map((r) => r.id)
                                    : [],
                                );
                              }}
                            />
                          </th>
                          <th className="px-5 py-3 text-left">Empresa</th>
                          <th className="px-5 py-3 text-left">Domínio</th>
                          <th className="px-5 py-3 text-left">Status</th>
                          <th className="px-5 py-3 text-left">Preview</th>
                          <th className="px-5 py-3 text-left">Ações</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(payload?.clientes || []).length === 0 ? (
                          <tr>
                            <td
                              colSpan={6}
                              className="px-5 py-8 text-center text-zinc-500"
                            >
                              Nenhum indicado ainda. Use o WhatsApp ou crie a prévia.
                            </td>
                          </tr>
                        ) : (
                          payload!.clientes.map((row) => (
                            <tr
                              key={row.id}
                              className="border-b border-black/[0.04] text-zinc-900"
                            >
                              <td className="px-5 py-3.5">
                                <input
                                  type="checkbox"
                                  aria-label={`Selecionar ${row.nome_empresa}`}
                                  checked={clienteSelectedIds.includes(row.id)}
                                  onChange={(e) => {
                                    setClienteSelectedIds((prev) =>
                                      e.target.checked
                                        ? [...prev, row.id]
                                        : prev.filter((x) => x !== row.id),
                                    );
                                  }}
                                />
                              </td>
                              <td className="px-5 py-3.5 font-medium">
                                {row.nome_empresa}
                              </td>
                              <td className="px-5 py-3.5 text-zinc-500">
                                {row.dominio}
                              </td>
                              <td className="px-5 py-3.5">
                                <span
                                  className={`text-[13px] ${
                                    row.status_pagamento === "ativo"
                                      ? "text-zinc-900"
                                      : "text-zinc-500"
                                  }`}
                                >
                                  {statusClienteLabel(row, comissaoLabel)}
                                </span>
                              </td>
                              <td className="px-5 py-3.5">
                                <Link
                                  href={`/preview/${row.id}`}
                                  className="text-zinc-900 underline-offset-2 hover:underline"
                                >
                                  Abrir
                                </Link>
                              </td>
                              <td className="px-5 py-3.5">
                                <button
                                  type="button"
                                  disabled={clienteDeletingId === row.id}
                                  onClick={() =>
                                    void excluirCliente(row.id, "carteira")
                                  }
                                  className="inline-flex min-h-8 items-center gap-1 rounded-full border border-zinc-200 px-2.5 text-[12px] font-medium text-zinc-700 hover:border-red-200 hover:text-red-700 disabled:opacity-40"
                                >
                                  {clienteDeletingId === row.id ? (
                                    <Loader2
                                      className="size-3.5 animate-spin"
                                      strokeWidth={1.5}
                                      aria-hidden
                                    />
                                  ) : (
                                    <Trash2
                                      className="size-3.5"
                                      strokeWidth={1.5}
                                      aria-hidden
                                    />
                                  )}
                                  Remover
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className={`${card} overflow-hidden`}>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.06] px-5 py-3.5">
                    <div>
                      <p className={`text-[16px] font-semibold ${titleTight}`}>
                        Sites Cancelados
                      </p>
                      <p className="mt-0.5 text-[12px] text-zinc-500">
                        WhatsApp com 1 mês grátis · depois R$ 70 (hospedagem + suporte + updates)
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={
                        churnSelectedIds.length === 0 || churnBatchDeleting
                      }
                      onClick={() =>
                        void excluirClientesSelecionados(
                          churnSelectedIds,
                          "churn",
                        )
                      }
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-zinc-200 px-3 text-[12px] font-medium text-zinc-700 hover:border-red-200 hover:text-red-700 disabled:opacity-40"
                    >
                      {churnBatchDeleting ? (
                        <Loader2
                          className="size-3.5 animate-spin"
                          strokeWidth={1.5}
                          aria-hidden
                        />
                      ) : (
                        <Trash2
                          className="size-3.5"
                          strokeWidth={1.5}
                          aria-hidden
                        />
                      )}
                      Remover ({churnSelectedIds.length})
                    </button>
                  </div>
                  {(() => {
                    const churnRows = (payload?.clientes || []).filter((row) =>
                      isClienteChurnStatus(row.status_pagamento),
                    );
                    if (churnRows.length === 0) {
                      return (
                        <p className="px-5 py-8 text-center text-[14px] text-zinc-500">
                          Nenhuma loja pendente ou cancelada para recuperar.
                        </p>
                      );
                    }
                    return (
                      <ul className="divide-y divide-black/[0.04]">
                        {churnRows.map((row) => (
                          <li
                            key={`churn-${row.id}`}
                            className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="flex min-w-0 items-start gap-3">
                              <input
                                type="checkbox"
                                className="mt-1"
                                aria-label={`Selecionar ${row.nome_empresa}`}
                                checked={churnSelectedIds.includes(row.id)}
                                onChange={(e) => {
                                  setChurnSelectedIds((prev) =>
                                    e.target.checked
                                      ? [...prev, row.id]
                                      : prev.filter((x) => x !== row.id),
                                  );
                                }}
                              />
                              <div className="min-w-0">
                                <p className="truncate font-medium text-zinc-900">
                                  {row.nome_empresa}
                                </p>
                                <p className="mt-1 text-[12px] text-zinc-500">
                                  {row.dominio || "sem domínio"} ·{" "}
                                  {statusClienteLabel(row, comissaoLabel)}
                                </p>
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <a
                                href={churnRecoveryWaUrl(row)}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#18181B] px-3.5 text-[12px] font-medium text-white"
                              >
                                <MessageCircle className="size-3.5" strokeWidth={1.5} aria-hidden />
                                WhatsApp · 1 mês grátis
                              </a>
                              <button
                                type="button"
                                disabled={churnDeletingId === row.id}
                                onClick={() =>
                                  void excluirCliente(row.id, "churn")
                                }
                                className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-zinc-200 px-3 text-[12px] font-medium text-zinc-700 hover:border-red-200 hover:text-red-700 disabled:opacity-40"
                              >
                                {churnDeletingId === row.id ? (
                                  <Loader2
                                    className="size-3.5 animate-spin"
                                    strokeWidth={1.5}
                                    aria-hidden
                                  />
                                ) : (
                                  <Trash2
                                    className="size-3.5"
                                    strokeWidth={1.5}
                                    aria-hidden
                                  />
                                )}
                                Remover
                              </button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    );
                  })()}
                </div>
              </section>
            ) : null}

            {/* SECTION: Ranking Top 10 & VIP */}
            {dashTab === "ranking" ? (
              <section className="space-y-4">
                <div className="grid items-stretch gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-7">
                  {vipNiveis.map((nivel) => {
                    const unlocked = vendasAtivadas >= nivel.minVendas;
                    const current = nivel.id === nivelAtual.id;
                    const claimed = resgatados.has(nivel.id);
                    const faixa =
                      nivel.maxVendas == null
                        ? `${nivel.minVendas}+`
                        : nivel.id === 1
                          ? "0–4"
                          : `${nivel.minVendas}–${nivel.maxVendas - 1}`;
                    const pct = nivelProgressPct(
                      nivel,
                      vendasAtivadas,
                      nivelAtual.id,
                    );
                    return (
                      <div
                        key={nivel.id}
                        className={`relative flex h-full flex-col justify-between overflow-hidden rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8 ${
                          current ? "border-zinc-400" : ""
                        }`}
                      >
                        <div className="flex items-start justify-between gap-1">
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <VipEvolutionBadge
                                variant="badge"
                                nivel={nivel}
                                compact
                              />
                              {current ? (
                                <span className="rounded-full border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-[10px] font-medium text-zinc-600">
                                  Atual
                                </span>
                              ) : null}
                            </div>
                            <p className="mt-2 text-[11px] text-zinc-500">
                              {nivel.metal}
                            </p>
                          </div>
                          {claimed ? (
                            <span className="rounded-full border border-zinc-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-zinc-600">
                              Resgatado
                            </span>
                          ) : unlocked ? (
                            <span className="rounded-full border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-[10px] font-medium text-zinc-700">
                              Ativo
                            </span>
                          ) : null}
                        </div>
                        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-zinc-100">
                          <div
                            className="h-full rounded-full bg-zinc-800 transition-[width] duration-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <dl className="mt-3 space-y-1.5 text-[12px]">
                          <div className="flex justify-between gap-1">
                            <dt className="text-zinc-500">Contas</dt>
                            <dd className="tabular-nums text-zinc-900">{faixa}</dd>
                          </div>
                          <div className="flex justify-between gap-1">
                            <dt className="text-zinc-500">Conquista</dt>
                            <dd className="text-right font-medium text-zinc-900">
                              {nivel.recompensa}
                            </dd>
                          </div>
                        </dl>
                        <p className="mt-2 flex-1 text-[11px] leading-relaxed text-zinc-500">
                          Status visual. Sem bônus em dinheiro.
                        </p>
                      </div>
                    );
                  })}
                </div>

                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2
                      className={`flex items-center gap-2 text-[18px] font-semibold ${titleTight}`}
                    >
                      <Icon3D icon={Trophy} size="sm" variant="amber" />
                      Ranking Top 10
                    </h2>
                    <span className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[11px] font-medium tracking-wide text-zinc-700">
                      {ranking?.badge || RANKING_PREMIACAO_BADGE}
                    </span>
                  </div>
                  <p className={`mt-1 ${labelMuted}`}>
                    {ranking?.periodoLabel ||
                      ranking?.mesLabel ||
                      "Este trimestre"}
                  </p>
                  <p className={`mt-1 ${labelMuted}`}>
                    {ranking?.copy || RANKING_PREMIACAO_COPY}
                  </p>
                </div>

                <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white">
                  <div className="grid grid-cols-3 gap-px border-b border-zinc-200 bg-zinc-100">
                    {podioMeta.map((p) => (
                      <div key={p.posicao} className="bg-white px-3 py-3 text-center">
                        <p className="text-[11px] font-medium text-zinc-500">
                          {p.posicao}º
                        </p>
                        <p className="mt-1 text-[15px] font-semibold tabular-nums tracking-tight text-zinc-900">
                          {p.premioLabel ||
                            formatBRLFromCentavos(p.premioCentavos)}
                        </p>
                      </div>
                    ))}
                  </div>
                  <div className="sm:hidden">
                    {rankingRows.length === 0 ? (
                      <p className="px-4 py-10 text-center text-[14px] text-zinc-500">
                        {ranking?.emptyState || RANKING_EMPTY_STATE_PT}
                      </p>
                    ) : (
                      <ul className="divide-y divide-zinc-100">
                        {rankingRows.map((row) => (
                          <li
                            key={`m-${row.posicao}-${row.codigo}`}
                            className={`px-4 py-3 ${row.isYou ? "bg-zinc-50" : "bg-white"}`}
                          >
                            <p className="text-[15px] font-semibold text-zinc-900">
                              #{row.posicao} {row.nome}
                              {row.isYou ? (
                                <span className="ml-1.5 text-[12px] font-medium">você</span>
                              ) : null}
                            </p>
                            <p className="text-[13px] text-zinc-500">{row.cidade}</p>
                            <div className="mt-2">
                              <VipEvolutionBadge
                                variant="badge"
                                nivel={row.vipNivel}
                                compact
                              />
                            </div>
                            <p className="mt-2 text-[13px] text-zinc-900">
                              Contas {row.sitesVendidos}
                            </p>
                            <p className="text-[13px] font-semibold tabular-nums text-zinc-900">
                              Volume {row.faturamentoLabel}
                            </p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div className="hidden overflow-x-auto sm:block">
                    <table className="min-w-full text-left text-[14px]">
                      <thead>
                        <tr className="border-b border-zinc-200 text-[12px] font-medium text-zinc-500">
                          <th className="px-4 py-3 text-left">#</th>
                          <th className="px-4 py-3 text-left">Parceiro</th>
                          <th className="px-4 py-3 text-left">VIP</th>
                          <th className="px-4 py-3 text-right">Contas</th>
                          <th className="px-4 py-3 text-right">Volume</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rankingRows.length === 0 ? (
                          <tr>
                            <td
                              colSpan={5}
                              className="px-4 py-10 text-center text-zinc-500"
                            >
                              {ranking?.emptyState || RANKING_EMPTY_STATE_PT}
                            </td>
                          </tr>
                        ) : (
                          rankingRows.map((row) => (
                            <tr
                              key={`${row.posicao}-${row.codigo}`}
                              className={`border-b border-zinc-100 ${
                                row.isYou ? "bg-zinc-50" : "bg-white"
                              }`}
                            >
                              <td
                                className={`px-4 py-3 tabular-nums ${
                                  row.posicao <= 3
                                    ? "font-semibold text-zinc-900"
                                    : "text-zinc-500"
                                }`}
                              >
                                {row.posicao}
                              </td>
                              <td className="px-4 py-3 text-zinc-900">
                                {row.nome}
                                {row.isYou ? (
                                  <span className="ml-1.5 text-[12px] text-zinc-900">
                                    você
                                  </span>
                                ) : null}
                                <span className="mt-0.5 block text-[12px] text-zinc-500">
                                  {row.cidade}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-[13px] text-zinc-900">
                                <VipEvolutionBadge
                                  variant="badge"
                                  nivel={row.vipNivel}
                                  compact
                                />
                              </td>
                              <td className="px-4 py-3 text-right tabular-nums text-zinc-900">
                                {row.sitesVendidos}
                              </td>
                              <td className="px-4 py-3 text-right tabular-nums text-zinc-900">
                                {row.faturamentoLabel}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>
            ) : null}

            {/* SECTION: Meu Perfil & Configurações */}
            {dashTab === "perfil" ? (
              <section className="space-y-4">
                <div className="grid items-stretch gap-4 lg:grid-cols-2">
                <div className="flex h-full flex-col justify-between space-y-5 overflow-hidden rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8">
                  <div className="flex flex-wrap items-center gap-4">
                    <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-full border border-zinc-200 bg-zinc-50 text-[22px] font-semibold text-zinc-700">
                      {headerAvatar ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={headerAvatar}
                          alt=""
                          className="size-full object-cover"
                        />
                      ) : (
                        iniciaisNome(headerDisplayName)
                      )}
                    </div>
                    <div className="min-w-0">
                      <h2 className={`text-[22px] font-semibold ${titleTight}`}>
                        {headerDisplayName}
                      </h2>
                      <p className="mt-1 font-mono text-[13px] text-zinc-500">
                        {codigo}
                      </p>
                      <div className="mt-2">
                        <VipEvolutionBadge
                          variant="badge"
                          nivel={nivelAtual}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-2xl border border-zinc-200 bg-white px-4 py-3">
                      <p className={labelMuted}>Faturamento Total</p>
                      <p
                        className={`mt-1 text-[20px] font-semibold tabular-nums ${titleTight}`}
                      >
                        {stats?.faturamentoTotalLabel || "R$ 0,00"}
                      </p>
                      <p className="mt-1 text-[11px] text-zinc-500">
                        Vendas diretas + rede 10%
                      </p>
                    </div>
                    <div className="rounded-2xl border border-zinc-200 bg-white px-4 py-3">
                      <p className={labelMuted}>Lojas/Sites Ativados</p>
                      <p
                        className={`mt-1 text-[20px] font-semibold tabular-nums ${titleTight}`}
                      >
                        {stats?.vendasAtivadas ?? 0}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-zinc-200 bg-white px-4 py-3">
                      <p className={labelMuted}>Prévias/Sites Gerados</p>
                      <p
                        className={`mt-1 text-[20px] font-semibold tabular-nums ${titleTight}`}
                      >
                        {stats?.sitesGerados ??
                          (stats?.sitesCriados || 0) +
                            (payload?.previas?.length || 0)}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-zinc-200 bg-white px-4 py-3">
                      <p className={labelMuted}>Parceiros Convidados</p>
                      <p
                        className={`mt-1 text-[20px] font-semibold tabular-nums ${titleTight}`}
                      >
                        {stats?.parceirosConvidados ??
                          payload?.rede?.parceirosConvidados ??
                          0}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex h-full flex-col justify-between space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8">
                  <div>
                    <h2 className={`text-[16px] font-semibold ${titleTight}`}>
                      Editar Perfil
                    </h2>
                    <p className={`mt-1 ${labelMuted}`}>
                      Foto, identidade e chave Pix — salvos no Supabase.
                    </p>
                  </div>

                  <label className="flex cursor-pointer flex-col items-start gap-2">
                    <span className={labelMuted}>Foto</span>
                    <span className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3.5 py-2 text-[13px] font-medium text-zinc-700 transition hover:bg-zinc-50">
                      {avatarUploading ? (
                        <Loader2
                          className="size-4 animate-spin"
                          strokeWidth={1.5}
                          aria-hidden
                        />
                      ) : (
                        <User className="size-4" strokeWidth={1.5} aria-hidden />
                      )}
                      {avatarUploading ? "Processando…" : "Enviar foto"}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      disabled={avatarUploading}
                      onChange={(e) =>
                        void onAvatarFileChange(e.target.files?.[0] || null)
                      }
                    />
                  </label>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block space-y-1.5">
                      <span className={labelMuted}>Nome</span>
                      <input
                        value={perfilNome}
                        onChange={(e) => setPerfilNome(e.target.value)}
                        className={inputApple}
                        placeholder="Nome"
                      />
                    </label>
                    <label className="block space-y-1.5">
                      <span className={labelMuted}>Sobrenome</span>
                      <input
                        value={perfilSobrenome}
                        onChange={(e) => setPerfilSobrenome(e.target.value)}
                        className={inputApple}
                        placeholder="Sobrenome"
                      />
                    </label>
                  </div>

                  <label className="block space-y-1.5">
                    <span className={labelMuted}>WhatsApp</span>
                    <input
                      value={perfilWhatsapp}
                      onChange={(e) => setPerfilWhatsapp(e.target.value)}
                      className={inputApple}
                      placeholder="11999999999"
                      inputMode="tel"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className={labelMuted}>Cidade / Estado</span>
                    <input
                      value={perfilCidade}
                      onChange={(e) => setPerfilCidade(e.target.value)}
                      className={inputApple}
                      placeholder="São Paulo - SP"
                    />
                  </label>

                  <div className="grid items-center gap-2 sm:grid-cols-[9rem_1fr]">
                    <label className="block space-y-1.5">
                      <span className={labelMuted}>Tipo Pix</span>
                      <select
                        value={pixTipo}
                        onChange={(e) =>
                          setPixTipo(e.target.value as PixTipo | "")
                        }
                        className={`${inputApple} h-11`}
                      >
                        <option value="">Tipo</option>
                        {PIX_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block space-y-1.5">
                      <span className={labelMuted}>Chave Pix</span>
                      <input
                        value={pixChave}
                        onChange={(e) => setPixChave(e.target.value)}
                        className={`${inputApple} h-11`}
                        placeholder="Sua chave Pix"
                      />
                    </label>
                  </div>

                  <div className="grid items-center gap-2 sm:grid-cols-2">
                    <label className="block space-y-1.5">
                      <span className={labelMuted}>Titular da chave Pix</span>
                      <input
                        value={pixTitular}
                        onChange={(e) => setPixTitular(e.target.value)}
                        className={`${inputApple} h-11`}
                        placeholder="Nome completo do titular"
                      />
                    </label>
                    <label className="block space-y-1.5">
                      <span className={labelMuted}>CPF/CNPJ do titular</span>
                      <input
                        value={pixDocumento}
                        onChange={(e) => setPixDocumento(e.target.value)}
                        className={`${inputApple} h-11`}
                        placeholder="Somente números"
                      />
                    </label>
                  </div>

                  <button
                    type="button"
                    disabled={savingPerfil}
                    onClick={() => void savePerfil()}
                    className={btnDark}
                  >
                    {savingPerfil ? (
                      <Loader2
                        className="size-4 animate-spin"
                        strokeWidth={1.5}
                        aria-hidden
                      />
                    ) : (
                      <Check className="size-4" strokeWidth={1.5} aria-hidden />
                    )}
                    Salvar Perfil
                  </button>
                </div>
                </div>
              </section>
            ) : null}

            {dashTab === "indique" ? (
              <section className="space-y-6">
                <div className={`${card} p-6 sm:p-8`}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="inline-flex items-center gap-1.5 text-[12px] font-medium text-zinc-500">
                        <Share2 className="size-3.5" strokeWidth={1.5} aria-hidden />
                        Rede · 1 nível
                      </p>
                      <h2 className={`mt-1.5 text-[18px] font-semibold ${titleTight}`}>
                        Indique Parceiros ({BONUS_INDICACAO_PCT}%)
                      </h2>
                      <p className="mt-1 max-w-xl text-[13px] leading-relaxed text-zinc-500">
                        Quando um parceiro indicado por você recebe comissão
                        líquida (implantação ou R$ 20/mês), você ganha{" "}
                        {BONUS_INDICACAO_PCT}% desse líquido — com trava de{" "}
                        {COMISSAO_GARANTIA_DIAS} dias (CDC Art. 49) antes do saque.
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 grid items-stretch gap-3 sm:grid-cols-3">
                    <div className="flex h-full flex-col justify-between rounded-2xl border border-zinc-200/80 bg-[#F5F5F7]/60 px-4 py-3">
                      <p className={labelMuted}>Parceiros</p>
                      <p className={`mt-1 text-[24px] font-semibold tabular-nums ${titleTight}`}>
                        {payload?.rede?.parceirosConvidados ?? 0}
                      </p>
                    </div>
                    <div className="flex h-full flex-col justify-between rounded-2xl border border-zinc-200/80 bg-[#F5F5F7]/60 px-4 py-3">
                      <p className={labelMuted}>Vendas da rede</p>
                      <p className={`mt-1 text-[24px] font-semibold tabular-nums ${titleTight}`}>
                        {payload?.rede?.vendasRede ?? 0}
                      </p>
                    </div>
                    <div className="flex h-full flex-col justify-between rounded-2xl border border-zinc-200/80 bg-[#F5F5F7]/60 px-4 py-3">
                      <p className={labelMuted}>Ganhos rede</p>
                      <p className={`mt-1 text-right text-[24px] font-semibold tabular-nums ${titleTight}`}>
                        {payload?.rede?.ganhosRedeLabel ||
                          payload?.stats?.ganhosRedeLabel ||
                          "R$ 0,00"}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 space-y-2">
                    <p className={labelMuted}>Link de convite</p>
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <input
                        readOnly
                        value={
                          conviteParceiroLink ||
                          "Faça login para gerar seu link"
                        }
                        className={`${inputApple} flex-1 font-mono text-[13px]`}
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={!conviteParceiroLink}
                          onClick={() =>
                            void copyText("convite", conviteParceiroLink)
                          }
                          className={btnDark}
                        >
                          {copiedKey === "convite" ? (
                            <Check className="size-4" strokeWidth={1.5} />
                          ) : (
                            <Copy className="size-4" strokeWidth={1.5} />
                          )}
                          Copiar
                        </button>
                        <a
                          href={whatsappConviteUrl}
                          target="_blank"
                          rel="noreferrer"
                          className={`${btnGhost} inline-flex items-center gap-1.5`}
                        >
                          <MessageCircle className="size-4" strokeWidth={1.5} />
                          WhatsApp
                        </a>
                      </div>
                    </div>
                    <p className="text-[12px] text-zinc-500">
                      Oficial:{" "}
                      <span className="font-mono text-zinc-700">
                        {OFFICIAL_APP_URL}/parceiros?ref=
                        {payload?.afiliado?.codigo || "CODIGO"}
                      </span>
                      . Também aceita{" "}
                      <span className="font-mono text-zinc-700">?convite=</span>
                      . Cookie/localStorage por 30 dias.
                    </p>
                  </div>
                </div>

                <div className={`${card} overflow-hidden`}>
                  <div className="border-b border-zinc-200/80 px-5 py-4">
                    <h3 className={`text-[16px] font-semibold ${titleTight}`}>
                      Parceiros convidados
                    </h3>
                    <p className="mt-0.5 text-[13px] text-zinc-500">
                      Identidade mascarada · vendas ativadas por cada um
                    </p>
                  </div>
                  <div className={vt.tableWrap}>
                    <table className="min-w-full text-left text-[14px]">
                      <thead className="bg-[#F5F5F7]/80 text-[12px] uppercase tracking-wide text-zinc-500">
                        <tr>
                          <th className="px-5 py-3 text-left font-medium">Parceiro</th>
                          <th className="px-5 py-3 text-left font-medium">Código</th>
                          <th className="px-5 py-3 text-left font-medium">Desde</th>
                          <th className="px-5 py-3 text-right font-medium">Vendas</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100">
                        {(payload?.rede?.convidados || []).length === 0 ? (
                          <tr>
                            <td
                              colSpan={4}
                              className="px-5 py-8 text-center text-[13px] text-zinc-500"
                            >
                              Nenhum parceiro convidado ainda. Compartilhe seu
                              link de convite.
                            </td>
                          </tr>
                        ) : (
                          (payload?.rede?.convidados || []).map((row) => (
                            <tr key={row.codigo}>
                              <td className="px-5 py-3.5 text-zinc-900">
                                <span className="inline-flex items-center gap-1.5">
                                  <Users
                                    className="size-3.5 text-zinc-400"
                                    strokeWidth={1.5}
                                    aria-hidden
                                  />
                                  {row.label}
                                </span>
                              </td>
                              <td className="px-5 py-3.5 font-mono text-[13px] text-zinc-700">
                                {row.codigo}
                              </td>
                              <td className="px-5 py-3.5 text-left tabular-nums text-zinc-600">
                                {row.created_label}
                              </td>
                              <td className="px-5 py-3.5 text-right tabular-nums font-medium text-zinc-900">
                                {row.vendas_ativadas}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>
            ) : null}

            {dashTab === "kit" ? (
              <KitCriativosParceiros referralLink={referralLink} />
            ) : null}

            {dashTab === "treinamento" ? (
              <section className="space-y-6">
                <div className="overflow-hidden rounded-[28px] bg-zinc-950 text-white">
                  <div className="px-5 py-6 sm:px-8 sm:py-8">
                    <p className="text-[12px] font-medium text-emerald-300">
                      Toque na ferida + pacote completo
                    </p>
                    <h2 className="mt-1.5 text-[18px] font-semibold leading-snug tracking-tight sm:text-[22px]">
                      Arsenal Oficial de Copys Campeãs (Toque na Ferida + Pacote Completo)
                    </h2>
                    <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-zinc-300">
                      O texto já sai com o seu nome. Sem o link da prévia, entra o seu link oficial.
                    </p>
                  </div>
                  <div className="bg-zinc-50 px-5 py-5 text-zinc-950 sm:px-8 sm:py-6">
                    <CopysCampeasPanel
                      nomeLoja={copyLeadNome}
                      linkPrevia={copyLeadLink}
                      onNomeLoja={setCopyLeadNome}
                      onLinkPrevia={setCopyLeadLink}
                      copys={copysCampeas}
                      copiedKey={copiedKey}
                      onCopy={(id, texto) => void copyText(id, texto)}
                    />
                  </div>
                </div>
                <div className={`${card} p-6 sm:p-8`}>
                  <p className="inline-flex items-center gap-1.5 text-[12px] font-medium text-zinc-500">
                    <GraduationCap
                      className="size-3.5"
                      strokeWidth={1.5}
                      aria-hidden
                    />
                    Treinamento oficial
                  </p>
                  <h2 className={`mt-1.5 text-[18px] font-semibold ${titleTight}`}>
                    Treinamento & Scripts de Venda
                  </h2>
                  <p className="mt-1 text-[13px] leading-relaxed text-zinc-500">
                    Subdomínio R$ 0,00 hoje · .com.br a partir de R$ 50 · R$
                    70/mês após 30 dias. O link já leva o seu código.
                  </p>
                </div>

                <AffiliatePriceAnchorCard
                  chosenSetupFee={affiliatePricing.setupFee}
                  domainType={affiliatePricing.domainType}
                />

                <div>
                  <p className="inline-flex items-center gap-1.5 text-[12px] font-medium text-zinc-500">
                    <BookOpen className="size-3.5" strokeWidth={1.5} aria-hidden />
                    Módulos 1–5
                  </p>
                  <h2 className={`mt-1.5 text-[18px] font-semibold ${titleTight}`}>
                    Operação Resgate — passo a passo
                  </h2>
                  <ol className="mt-4 space-y-3">
                    {modulosTreinamento.map((mod) => (
                      <li
                        key={mod.id}
                        className={`${card} flex gap-3 p-6 sm:p-8 ${
                          mod.n === 3
                            ? "ring-2 ring-[#18181B] ring-offset-2"
                            : ""
                        }`}
                      >
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-[12px] font-semibold text-white">
                          {mod.n}
                        </span>
                        <div className="min-w-0 flex-1">
                          {mod.n === 3 ? (
                            <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-zinc-500">
                              Passo central
                            </p>
                          ) : null}
                          <p className="text-[14px] font-semibold text-zinc-900">
                            Módulo {mod.n} — {mod.titulo}
                          </p>
                          <p className="mt-1 text-[13px] leading-relaxed text-zinc-500">
                            {mod.resumo}
                          </p>
                          <ul className="mt-3 space-y-2">
                            {mod.pontos.map((p, i) => (
                              <li
                                key={i}
                                className="flex gap-2 text-[13px] leading-relaxed text-zinc-700"
                              >
                                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-zinc-900" />
                                <span className="min-w-0 break-words">{p}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>

                <div>
                  <p className="inline-flex items-center gap-1.5 text-[12px] font-medium text-zinc-500">
                    <MessageCircle
                      className="size-3.5"
                      strokeWidth={1.5}
                      aria-hidden
                    />
                    Scripts 1–7
                  </p>
                  <h2 className={`mt-1.5 text-[18px] font-semibold ${titleTight}`}>
                    Scripts de venda
                  </h2>
                  <p className="mt-1 text-[13px] text-zinc-500">
                    A prévia já vai no texto. Copie ou abra no WhatsApp.
                  </p>
                  <div className="mt-4 grid min-w-0 grid-cols-1 items-stretch gap-3 md:grid-cols-2">
                    {scriptsVenda.map((script) => (
                      <div
                        key={script.id}
                        className={`${card} flex h-full flex-col justify-between gap-4 p-6 sm:p-8`}
                      >
                        <div>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3
                              className={`text-[15px] font-semibold ${titleTight}`}
                            >
                              {script.titulo}
                            </h3>
                            <span className="rounded-full bg-[#F5F5F7] px-2.5 py-1 text-[11px] font-medium text-zinc-500">
                              {script.canal}
                            </span>
                          </div>
                          <div className="mt-3 max-h-48 overflow-y-auto break-words rounded-2xl bg-[#F5F5F7] px-4 py-3 text-[13px] leading-relaxed whitespace-pre-wrap text-zinc-700">
                            {script.texto}
                          </div>
                        </div>
                        <div className="flex flex-col gap-2 sm:flex-row">
                          <button
                            type="button"
                            onClick={() =>
                              void copyText(script.id, script.texto)
                            }
                            className={`min-w-0 flex-1 ${btnGhost}`}
                          >
                            {copiedKey === script.id ? (
                              <Check
                                className="size-4"
                                strokeWidth={1.5}
                                aria-hidden
                              />
                            ) : (
                              <Copy
                                className="size-4"
                                strokeWidth={1.5}
                                aria-hidden
                              />
                            )}
                            {copiedKey === script.id
                              ? "Copiado"
                              : "Copiar Script"}
                          </button>
                          <a
                            href={`https://wa.me/?text=${encodeURIComponent(script.texto)}`}
                            target="_blank"
                            rel="noreferrer"
                            className={`min-w-0 flex-1 whitespace-normal ${btnBlue}`}
                          >
                            <MessageCircle
                              className="size-4"
                              strokeWidth={1.5}
                              aria-hidden
                            />
                            Abrir no WhatsApp
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid min-w-0 items-stretch gap-3 lg:grid-cols-2">
                  <div
                    className={`${card} flex h-full flex-col justify-between gap-4 p-6 sm:p-8`}
                  >
                    <div>
                      <p className={labelMuted}>1-click · impresso</p>
                      <h3
                        className={`mt-1 text-[15px] font-semibold ${titleTight}`}
                      >
                        Texto do cartãozinho
                      </h3>
                      <p className="mt-1 text-[12px] text-zinc-500">
                        Substitua [NÚMERO DA LOJA] e [LINK DA LOJA] antes de
                        imprimir.
                      </p>
                      <div className="mt-3 max-h-44 overflow-y-auto break-words rounded-2xl bg-[#F5F5F7] px-4 py-3 text-[13px] leading-relaxed whitespace-pre-wrap text-zinc-700">
                        {CARTAOZINHO_IMPRESSO}
                      </div>
                    </div>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <button
                        type="button"
                        onClick={() =>
                          void copyText("cartaozinho", CARTAOZINHO_IMPRESSO)
                        }
                        className={`min-w-0 flex-1 ${btnGhost}`}
                      >
                        {copiedKey === "cartaozinho" ? (
                          <Check
                            className="size-4"
                            strokeWidth={1.5}
                            aria-hidden
                          />
                        ) : (
                          <Copy
                            className="size-4"
                            strokeWidth={1.5}
                            aria-hidden
                          />
                        )}
                        {copiedKey === "cartaozinho"
                          ? "Copiado"
                          : "Copiar Script"}
                      </button>
                      <a
                        href={`https://wa.me/?text=${encodeURIComponent(CARTAOZINHO_IMPRESSO)}`}
                        target="_blank"
                        rel="noreferrer"
                        className={`min-w-0 flex-1 whitespace-normal ${btnBlue}`}
                      >
                        <MessageCircle
                          className="size-4"
                          strokeWidth={1.5}
                          aria-hidden
                        />
                        Abrir no WhatsApp
                      </a>
                    </div>
                  </div>

                  <div className={`${card} flex h-full flex-col p-6 sm:p-8`}>
                    <h2 className={`text-[18px] font-semibold ${titleTight}`}>
                      Checklist do Primeiro Fechamento em 24h
                    </h2>
                    <p className="mt-1 text-[13px] text-zinc-500">
                      {checklistFeitos.length} de {CHECKLIST_FECHAMENTO_24H.length}{" "}
                      feitos. Toque para marcar e abra o passo.
                    </p>
                    <ol className="mt-4 space-y-2">
                      {CHECKLIST_FECHAMENTO_24H.map((passo, index) => {
                        const feito = checklistFeitos.includes(passo.id);
                        return (
                          <li
                            key={passo.id}
                            className="flex min-w-0 items-start gap-2 rounded-2xl bg-[#F5F5F7] p-3"
                          >
                            <button
                              type="button"
                              aria-pressed={feito}
                              onClick={() => toggleChecklist(passo.id)}
                              className={`mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold ${
                                feito
                                  ? "bg-zinc-900 text-white"
                                  : "bg-white text-zinc-700 ring-1 ring-zinc-200"
                              }`}
                            >
                              {feito ? (
                                <Check className="size-3.5" strokeWidth={2} aria-hidden />
                              ) : (
                                index + 1
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => abrirPassoChecklist(passo.acao)}
                              className="min-w-0 flex-1 text-left"
                            >
                              <span
                                className={`block text-[13px] font-semibold leading-snug ${
                                  feito
                                    ? "text-zinc-400 line-through"
                                    : "text-zinc-900"
                                }`}
                              >
                                {passo.titulo}
                              </span>
                              <span className="mt-0.5 block text-[12px] leading-relaxed text-zinc-500">
                                {passo.detalhe}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ol>
                  </div>
                </div>
              </section>
            ) : null}

              </>
            )}
          </div>
        </main>

        {/* Mobile bottom nav — exclusive sections, scrollable */}
        <nav
          aria-label="Navegação mobile do portal"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-zinc-200/80 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
        >
          <div className="relative">
          <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-8 bg-gradient-to-l from-white to-transparent" />
          <div className="mx-auto flex max-w-7xl items-stretch gap-0.5 overflow-x-auto px-1.5 py-1.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {DASH_TABS.map((t) => {
              const active = dashTab === t.id;
              const Icon = t.Icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-current={active ? "page" : undefined}
                  title={t.label}
                  onClick={() => goSection(t.id)}
                  className={`flex min-h-11 w-[4.75rem] shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-[11px] font-semibold transition ${
                    active
                      ? "bg-zinc-900 text-white"
                      : "text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
                  }`}
                >
                  <Icon3D icon={Icon} active={active} size="sm" />
                  <span className="truncate">{t.shortLabel}</span>
                </button>
              );
            })}
          </div>
          </div>
        </nav>
      </div>

      <div
        className={`pointer-events-none fixed right-4 z-40 flex flex-col-reverse items-end gap-2 lg:bottom-10 lg:right-6 ${
          filaSelectedKeys.length > 0
            ? "bottom-[calc(11rem+env(safe-area-inset-bottom))] lg:bottom-10"
            : "bottom-[calc(6rem+env(safe-area-inset-bottom))] lg:bottom-10"
        }`}
      >
        {payload?.afiliado?.codigo ? (
          <AfiliadosLiveChatWidget
            afiliadoCodigo={payload.afiliado.codigo}
            autorNome={headerDisplayName}
          />
        ) : null}
        <MentorIAPartnersWidget />
      </div>

      {previaModalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Criar Prévia Rápida"
          onClick={() => !previaCreating && setPreviaModalOpen(false)}
        >
          <div
            className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className={labelMuted}>Partners</p>
                <h2 className={`mt-1 text-[20px] font-semibold ${titleTight}`}>
                  Criar Prévia Rápida
                </h2>
                <p className="mt-1 text-[13px] leading-relaxed text-zinc-500">
                  Site fictício por nicho · status PREVIEW · seu ref no link
                </p>
              </div>
              <button
                type="button"
                disabled={previaCreating}
                onClick={() => setPreviaModalOpen(false)}
                className="inline-flex size-9 items-center justify-center rounded-full bg-zinc-100 text-zinc-600"
                aria-label="Fechar"
              >
                <X className="size-4" strokeWidth={1.5} aria-hidden />
              </button>
            </div>

            {lastPrevia ? (
              <div className="mt-5 space-y-3">
                <div className="rounded-2xl bg-[#F5F5F7] px-4 py-3 text-[14px] text-zinc-700">
                  Prévia pronta:{" "}
                  <span className="font-semibold text-zinc-900">
                    {lastPrevia.nome_empresa}
                  </span>
                </div>
                <LowTicketPricingConfigurator
                  compact
                  value={{
                    domainType:
                      lastPrevia.domain_type || affiliatePricing.domainType,
                    setupFee: lastPrevia.setup_fee ?? affiliatePricing.setupFee,
                  }}
                  onChange={setAffiliatePricing}
                  onSaveAndCopy={(pricing) =>
                    salvarValorPreviaECopiarLink(lastPrevia, pricing)
                  }
                />
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void copyText(
                        "modal-link",
                        absoluteLink(lastPrevia.link_previa),
                      )
                    }
                    className={btnGhost}
                  >
                    {copiedKey === "modal-link" ? (
                      <Check className="size-4" strokeWidth={1.5} aria-hidden />
                    ) : (
                      <Copy className="size-4" strokeWidth={1.5} aria-hidden />
                    )}
                    Copiar link
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void copyText(
                        "modal-wa",
                        whatsappMsgForPrevia(lastPrevia),
                      )
                    }
                    className={btnGhost}
                  >
                    {copiedKey === "modal-wa" ? (
                      <Check className="size-4" strokeWidth={1.5} aria-hidden />
                    ) : (
                      <MessageCircle className="size-4" strokeWidth={1.5} aria-hidden />
                    )}
                    Copiar WhatsApp
                  </button>
                  <Link
                    href={lastPrevia.link_previa}
                    target="_blank"
                    className={btnGhost}
                  >
                    <Eye className="size-4" strokeWidth={1.5} aria-hidden />
                    Visualizar
                  </Link>
                  <a
                    href={editMenuLink(lastPrevia.link_previa)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={btnDark}
                  >
                    Editar Cardápio
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setLastPrevia(null);
                      setPreviaNome("");
                    }}
                    className="text-[13px] font-medium text-zinc-500"
                  >
                    Criar outra
                  </button>
                </div>
              </div>
            ) : (
              <form
                className="mt-5 space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (alertMissingPreviaFields()) return;
                  void criarPreviaRapida();
                }}
              >
                <label className="block space-y-1.5">
                  <span className={labelMuted}>Nome *</span>
                  <input
                    value={previaNome}
                    onChange={(e) => setPreviaNome(e.target.value)}
                    className={inputApple}
                    placeholder="Nome do negócio"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className={labelMuted}>Nicho</span>
                  <select
                    value={previaNicho}
                    onChange={(e) =>
                      setPreviaNicho(e.target.value as NichoPreviaId)
                    }
                    className={inputApple}
                  >
                    {NICHOS_PREVIA.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.label}
                      </option>
                    ))}
                  </select>
                  <span className="block text-[12px] text-zinc-400">
                    {
                      NICHOS_PREVIA.find((n) => n.id === previaNicho)?.blurb
                    }
                  </span>
                </label>
                <label className="block space-y-1.5">
                  <span className={labelMuted}>Cor / tema</span>
                  <select
                    value={previaPaleta}
                    onChange={(e) =>
                      setPreviaPaleta(e.target.value as PaletaPreset)
                    }
                    className={inputApple}
                  >
                    {PALETAS_ALTA_CONVERSAO.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                  <span className="mt-2 flex items-center gap-2 text-[12px] text-zinc-500">
                    <span
                      className="size-4 rounded-full ring-1 ring-black/10"
                      style={{ background: previaPalette.primary }}
                    />
                    <span
                      className="size-4 rounded-full ring-1 ring-black/10"
                      style={{ background: previaPalette.secondary }}
                    />
                    {previaPalette.primary} · {previaPalette.secondary}
                  </span>
                </label>
                <label className="block space-y-1.5">
                  <span className={labelMuted}>WhatsApp (opcional)</span>
                  <input
                    value={previaWhatsapp}
                    onChange={(e) => setPreviaWhatsapp(e.target.value)}
                    className={inputApple}
                    placeholder="11999999999"
                    inputMode="tel"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className={labelMuted}>Cidade *</span>
                  <input
                    value={previaCidade}
                    onChange={(e) => setPreviaCidade(e.target.value)}
                    className={inputApple}
                    placeholder="São Paulo"
                    required
                  />
                </label>
                <div className="rounded-2xl border border-zinc-200 bg-zinc-50/80 p-3">
                  <p className="text-[13px] font-semibold text-zinc-900">
                    Banner de Capa da Loja
                  </p>
                  <div className="mt-2 grid grid-cols-3 gap-1.5">
                    {previaBannerSuggestions.map((url) => {
                      const active =
                        !previaBannerFile && previaBannerUrl === url;
                      return (
                        <button
                          key={`modal-banner-${url}`}
                          type="button"
                          onClick={() => {
                            if (previaBannerPreview.startsWith("blob:")) {
                              URL.revokeObjectURL(previaBannerPreview);
                            }
                            setPreviaBannerFile(null);
                            setPreviaBannerPreview("");
                            setPreviaBannerUrl(url);
                          }}
                          className={`aspect-[4/3] overflow-hidden rounded-md border-2 ${
                            active
                              ? "border-zinc-900"
                              : "border-zinc-200"
                          }`}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={url}
                            alt=""
                            className="h-full w-full object-cover"
                          />
                        </button>
                      );
                    })}
                  </div>
                  <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 text-[12px] font-semibold text-zinc-900">
                    <ImagePlus className="size-3.5" aria-hidden />
                    Enviar imagem própria
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={async (e) => {
                        const file = e.target.files?.[0] || null;
                        e.target.value = "";
                        if (!file) return;
                        try {
                          const compressed = await compressImageFile(file, {
                            maxWidth: 1600,
                          });
                          if (previaBannerPreview.startsWith("blob:")) {
                            URL.revokeObjectURL(previaBannerPreview);
                          }
                          setPreviaBannerFile(compressed);
                          setPreviaBannerUrl("");
                          setPreviaBannerPreview(
                            URL.createObjectURL(compressed),
                          );
                        } catch (err) {
                          setError(
                            err instanceof Error
                              ? err.message
                              : "Não foi possível ler o banner.",
                          );
                        }
                      }}
                    />
                  </label>
                </div>
                <button
                  type="submit"
                  disabled={previaCreating}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-zinc-950 px-5 py-3.5 text-[15px] font-semibold text-white shadow-lg transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {previaCreating ? (
                    <Loader2 className="size-4 animate-spin" strokeWidth={1.5} aria-hidden />
                  ) : (
                    <Wand2 className="size-4" strokeWidth={1.5} aria-hidden />
                  )}
                  Gerar Prévia
                </button>
              </form>
            )}
          </div>
        </div>
      ) : null}

      {filaSelectedKeys.length > 0 &&
      (dashTab === "hunter" || dashTab === "concorrencia") ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-40 px-4 pb-2 lg:bottom-0 lg:pb-8">
          <div className="pointer-events-auto mx-auto flex w-full max-w-7xl justify-center">
            <button
              type="button"
              disabled={filaPreparing}
              onClick={() => void prepararFilaTurbo()}
              className="inline-flex min-h-12 w-full max-w-xl items-center justify-center gap-2 whitespace-normal rounded-full bg-[#18181B] px-5 py-3 text-center text-[14px] font-semibold leading-snug text-white shadow-[0_18px_50px_-12px_rgba(24,24,27,0.55)] transition hover:bg-black disabled:opacity-50 sm:w-auto"
            >
              {filaPreparing ? (
                <Loader2
                  className="size-4 animate-spin"
                  strokeWidth={1.5}
                  aria-hidden
                />
              ) : (
                <Zap className="size-4" strokeWidth={1.5} aria-hidden />
              )}
              {filaPreparing
                ? "Preparando prévias…"
                : `Preparar Fila Turbo (${filaSelectedKeys.length} Prévias)`}
            </button>
          </div>
        </div>
      ) : null}

      {filaModalOpen && filaQueue.length > 0 ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label="Fila Turbo"
        >
          <div className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[12px] font-medium text-zinc-500">
                  Lead {filaIndex + 1} of {filaQueue.length}
                  {filaSentKeys.length > 0
                    ? ` · ${filaSentKeys.length} enviada(s)`
                    : ""}
                </p>
                <h3
                  className={`mt-1 text-[17px] font-semibold ${titleTight}`}
                >
                  {filaQueue[filaIndex]?.nome || "Lead"}
                </h3>
                <p className="mt-1 text-[12px] leading-relaxed text-zinc-500">
                  {filaTip}
                </p>
              </div>
              <button
                type="button"
                onClick={closeFilaModal}
                className={btnGhost}
                aria-label="Fechar Fila Turbo"
              >
                <X className="size-4" strokeWidth={1.5} aria-hidden />
              </button>
            </div>

            {filaQueue[filaIndex]?.previewUrl ? (
              <a
                href={filaQueue[filaIndex]!.previewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 block truncate text-[13px] font-medium text-zinc-800 underline-offset-2 hover:underline"
              >
                {filaQueue[filaIndex]!.previewUrl}
              </a>
            ) : null}

            <label className="mt-4 block text-[13px] text-zinc-500">
              Mensagem WhatsApp (editável · variante única)
              <textarea
                value={filaMessageDraft}
                onChange={(e) => setFilaMessageDraft(e.target.value)}
                rows={8}
                className={`mt-1.5 ${inputApple} min-h-[160px] resize-y text-base`}
              />
            </label>

            <button
              type="button"
              onClick={avancarFilaWhatsApp}
              className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-emerald-600 px-5 text-[14px] font-semibold text-white transition hover:bg-emerald-700"
            >
              <MessageCircle className="size-4" strokeWidth={1.5} aria-hidden />
              Abrir WhatsApp e Avançar para o Próximo
            </button>
          </div>
        </div>
      ) : null}

      {copysModalAberto ? (
        <div
          className="fixed inset-0 z-[60] flex items-end justify-center bg-black/45 p-3 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label="Copys Campeãs"
          onClick={() => setCopysModalAberto(false)}
        >
          <div
            className="max-h-[90dvh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-white pb-[max(1rem,env(safe-area-inset-bottom))] shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex items-start justify-between gap-3 bg-zinc-950 px-5 py-4 text-white sm:px-6">
              <div className="min-w-0">
                <h2 className="text-[16px] font-semibold leading-snug">
                  Copys Campeãs
                </h2>
                <p className="mt-1 text-[12px] leading-relaxed text-zinc-300">
                  Copie e abra no WhatsApp sem sair da tela.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCopysModalAberto(false)}
                className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-white"
                aria-label="Fechar Copys Campeãs"
              >
                <X className="size-4" strokeWidth={1.5} aria-hidden />
              </button>
            </div>
            <div className="px-5 py-5 sm:px-6">
              <CopysCampeasPanel
                nomeLoja={copyLeadNome}
                linkPrevia={copyLeadLink}
                onNomeLoja={setCopyLeadNome}
                onLinkPrevia={setCopyLeadLink}
                copys={copysCampeas}
                copiedKey={copiedKey}
                onCopy={(id, texto) => void copyText(id, texto)}
              />
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
