"use client";

import {
  Bell,
  Bike,
  CalendarClock,
  Check,
  Clock3,
  Copy,
  ExternalLink,
  ImageIcon,
  Loader2,
  LogOut,
  MapPin,
  MessageCircle,
  Palette,
  Settings,
  ShieldAlert,
  ShoppingBag,
  Store,
  TrendingUp,
  UtensilsCrossed,
  Volume2,
  WalletCards,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ManagerVoiceBar,
  MerchantVoiceAssistant,
  LiveTalkButton,
} from "@/components/MerchantVoiceAssistant";
import { GerenteVozGuide } from "@/components/saas/GerenteVozGuide";
import { DesempenhoFaturamento } from "@/components/saas/DesempenhoFaturamento";
import { RolloverHourField } from "@/components/saas/RolloverHourField";
import { reconcileOpenSessions } from "@/lib/saas/store-performance";
import { unlockBrowserAudio } from "@/lib/voice-announcer";
import { AjudaTooltip } from "@/components/saas/AjudaTooltip";
import {
  PersonalizarVisual,
  type EditStudioTab,
} from "@/components/saas/PersonalizarVisual";
import { PedidosEntregaPanel } from "@/components/saas/PedidosEntregaPanel";
import { TermsAcceptCheckbox } from "@/components/saas/TermsAcceptCheckbox";
import { UberDirectSettingsPanel } from "@/components/saas/UberDirectSettingsPanel";
import { VitrineLogo } from "@/components/VitrineLogo";
import { VitrineShellHeader, vt } from "@/components/saas/VitrineShell";
import { AJUDA } from "@/lib/saas/ajuda-copy";
import { ensureGoogleThenEdit } from "@/lib/saas/google-edit-auth";
import {
  matchPlatformRootDomain,
  platformStorefrontUrl,
  sanitizeDomainSlug,
  storefrontSlugFromDominio,
} from "@/lib/saas/domain";
import {
  officialCustomerStoreUrl,
  STRIPE_CONNECT_VERIFIED_BADGE,
  STRIPE_CONNECT_VERIFIED_BODY,
  STRIPE_CONNECT_VERIFIED_TITLE,
  WELCOME_LOJA_ATIVA,
} from "@/lib/saas/storefront-public";
import { createSupabaseBrowserClient } from "@/lib/saas/supabase-browser";
import {
  withContentDefaults,
  type SiteRecord,
} from "@/lib/saas/types";
import { waLink } from "@/components/saas/layouts/shared";
import {
  normalizeGa4MeasurementId,
  normalizeMetaPixelId,
} from "@/lib/saas/storefront-tracking";

function isOwnedComBrDomain(dominio: string): boolean {
  const host = String(dominio || "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .split("/")[0]
    .split(":")[0];
  if (!host.endsWith(".com.br")) return false;
  if (matchPlatformRootDomain(host)) {
    return false;
  }
  return true;
}

type MeResponse = {
  site?: SiteRecord | null;
  sites?: SiteRecord[];
  auth?: string;
  error?: string;
  stripeConnectAvailable?: boolean;
};

type PixTipoLoja = "cpf" | "cnpj" | "email" | "telefone" | "aleatoria";

const PIX_TIPO_OPTIONS: { value: PixTipoLoja; label: string }[] = [
  { value: "cpf", label: "CPF" },
  { value: "cnpj", label: "CNPJ" },
  { value: "email", label: "E-mail" },
  { value: "telefone", label: "Telefone" },
  { value: "aleatoria", label: "Aleatória" },
];

const PIX_ATIVO_STATUS =
  "Recebimento via Pix Ativo (0% de comissão) — QR Code BR Code e “Copiar Código Pix” prontos no checkout da loja.";
const APP_FEE_PCT = 27;

type PainelDashTab =
  | "operacao"
  | "cardapio"
  | "entrega"
  | "pix"
  | "marketing"
  | "voz"
  | "assinatura";

const PAINEL_TABS: {
  id: PainelDashTab;
  label: string;
  short: string;
  icon: typeof Bell;
}[] = [
  { id: "operacao", label: "🔔 Pedidos & Agenda (Ao Vivo)", short: "Pedidos", icon: Bell },
  { id: "cardapio", label: "🍔 Cardápio / Serviços & IA", short: "Cardápio", icon: UtensilsCrossed },
  { id: "entrega", label: "🛵 Entrega & Horários", short: "Entrega", icon: Bike },
  { id: "pix", label: "💰 Pix & Conta Bancária (0% Taxa)", short: "Pix", icon: WalletCards },
  { id: "marketing", label: "📈 Lucro Salvo & Marketing", short: "Marketing", icon: TrendingUp },
  { id: "voz", label: "🎙️ Gerente IA & Voz", short: "Voz", icon: Volume2 },
  { id: "assinatura", label: "⚙️ Minha Assinatura & Domínio", short: "Assinatura", icon: Settings },
];

type PainelAppointment = {
  id: string;
  status: string;
  dateLabel: string;
  dateIso?: string;
  timeSlot: string;
  customerName: string;
  customerWhatsapp: string;
  total: number;
  services: { nome: string; qty: number }[];
  createdAt: string;
};

type ActionTile = {
  id: string;
  title: string;
  desc: string;
  tab: EditStudioTab;
  icon: typeof ShoppingBag;
  ajuda?: string;
};

const ACTION_TILES: ActionTile[] = [
  {
    id: "catalogo",
    title: "Edição Completa · Cardápio",
    desc: "Itens, preços, categorias e escada −17/−10/−5%",
    tab: "catalogo",
    icon: ShoppingBag,
  },
  {
    id: "identidade",
    title: "Edição Completa · Visual",
    desc: "Logo, fotos, banner e paleta",
    tab: "visual",
    icon: Palette,
    ajuda: AJUDA.paletaConversao,
  },
  {
    id: "pix",
    title: "Conexão Bancária & Pix",
    desc: "Stripe Connect, Pix e cartão",
    tab: "textos",
    icon: WalletCards,
    ajuda: AJUDA.chavePixCarteira,
  },
  {
    id: "local",
    title: "Local & Horários",
    desc: "Endereço e funcionamento",
    tab: "textos",
    icon: MapPin,
  },
];

function formatDateBR(iso: string | undefined): string {
  if (!iso) return "—";
  const [y, m, d] = iso.split("-");
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

async function startStripeConnectOnboarding(input: {
  siteId: string;
  email: string;
  businessName: string;
  cpfCnpj: string;
}): Promise<{
  accountId: string;
  enabled: boolean;
  redirectUrl?: string;
  simulatedHint?: string;
}> {
  const res = await fetch("/api/stripe/connect/onboarding", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      siteId: input.siteId,
      email: input.email,
      nomeRazaoSocial: input.businessName,
      cpfCnpj: input.cpfCnpj,
    }),
  });
  const data = (await res.json()) as {
    accountId?: string;
    stripeAccountId?: string;
    url?: string | null;
    onboardingUrl?: string | null;
    simulated?: boolean;
    stripe_connect_enabled?: boolean;
    error?: string;
    hint?: string;
  };
  if (!res.ok || !(data.accountId || data.stripeAccountId)) {
    throw new Error(
      [data.error, data.hint].filter(Boolean).join(" — ") ||
        "Falha ao conectar conta bancária",
    );
  }
  const accountId = String(data.accountId || data.stripeAccountId || "");
  const link = data.onboardingUrl || data.url || undefined;
  if (link) {
    return {
      accountId,
      enabled: Boolean(data.stripe_connect_enabled),
      redirectUrl: link,
    };
  }
  if (data.simulated) {
    return {
      accountId,
      enabled: Boolean(data.stripe_connect_enabled),
      simulatedHint:
        data.hint ||
        "Stripe Connect ainda não está configurado neste ambiente (STRIPE_SECRET_KEY ausente ou inválida). O Pix direto da loja continua funcionando normalmente. Quando a chave sk_live_… estiver no painel Vercel, este botão abre o onboarding oficial da Stripe.",
    };
  }
  return {
    accountId,
    enabled: Boolean(data.stripe_connect_enabled),
  };
}

function ConnectStripeButton({
  siteId,
  email,
  businessName,
  cpfCnpj,
  alreadyLinked,
  enabled,
  urgent,
  onLinked,
}: {
  siteId: string;
  email: string;
  businessName: string;
  cpfCnpj: string;
  alreadyLinked?: boolean;
  enabled?: boolean;
  urgent?: boolean;
  onLinked?: (accountId: string, enabled: boolean) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function startOnboarding() {
    setBusy(true);
    setMsg(null);
    try {
      const result = await startStripeConnectOnboarding({
        siteId,
        email,
        businessName,
        cpfCnpj,
      });
      onLinked?.(result.accountId, result.enabled);
      if (result.redirectUrl) {
        window.location.href = result.redirectUrl;
        return;
      }
      if (result.simulatedHint) {
        setMsg(result.simulatedHint);
        return;
      }
      setMsg("Conta bancária vinculada. Redirecionando ao onboarding Stripe…");
    } catch (err) {
      const raw = err instanceof Error ? err.message : "Erro ao conectar conta bancária";
      const friendly = /STRIPE_SECRET|Configure STRIPE|secret key|Invalid API Key|sk_/i.test(
        raw,
      )
        ? "Não foi possível abrir o Stripe Connect: a chave secreta (STRIPE_SECRET_KEY) está ausente ou inválida. Configure uma sk_live_… na Vercel. Enquanto isso, use o Pix direto da loja (0% de comissão M Y N)."
        : raw;
      setMsg(friendly);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      {!urgent ? (
        <p className="text-[13px] font-medium text-zinc-800">
          Conexão Bancária · Stripe Connect Express (Brasil) · Pix direto
          permanece ativo (0% M Y N)
        </p>
      ) : null}
      <button
        type="button"
        disabled={busy}
        onClick={() => void startOnboarding()}
        className={
          urgent
            ? "inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-zinc-950 px-4 py-3.5 text-[14px] font-semibold text-white opacity-100 shadow-[0_8px_24px_-12px_rgba(0,0,0,0.55)] transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40 sm:text-[15px]"
            : vt.btnBlackGlass
        }
      >
        {busy ? (
          <Loader2 className="size-4 animate-spin" strokeWidth={1.5} aria-hidden />
        ) : urgent ? (
          <ShieldAlert className="size-4 shrink-0" strokeWidth={1.75} aria-hidden />
        ) : null}
        {urgent
          ? "🛡️ Conectar Minha Conta Bancária Agora (Obrigatório)"
          : enabled
            ? "Gerenciar Stripe Connect"
            : alreadyLinked
              ? "Continuar onboarding Stripe"
              : "Ativar Stripe Connect Express"}
      </button>
      {msg ? (
        <p className="rounded-2xl border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] font-medium leading-relaxed text-amber-950">
          {msg}
        </p>
      ) : null}
    </div>
  );
}

function StripeConnectVerifiedCard() {
  return (
    <section
      role="status"
      aria-live="polite"
      className="mb-6 rounded-2xl border-2 border-emerald-500 bg-emerald-50 p-4 text-emerald-950 sm:p-5"
    >
      <p className="inline-flex items-center rounded-full border border-emerald-600/40 bg-white px-3 py-1 text-[11px] font-bold uppercase tracking-[0.06em] text-emerald-950">
        {STRIPE_CONNECT_VERIFIED_BADGE}
      </p>
      <h2 className="mt-3 text-[1.05rem] font-semibold tracking-tight text-emerald-950 sm:text-[1.2rem]">
        {STRIPE_CONNECT_VERIFIED_TITLE}
      </h2>
      <p className="mt-2 text-[13px] font-medium leading-relaxed text-emerald-950 sm:text-[14px]">
        {STRIPE_CONNECT_VERIFIED_BODY}
      </p>
    </section>
  );
}

function StripeConnectMandatoryBanner({
  siteId,
  email,
  businessName,
  cpfCnpj,
  alreadyLinked,
  onLinked,
}: {
  siteId: string;
  email: string;
  businessName: string;
  cpfCnpj: string;
  alreadyLinked?: boolean;
  onLinked?: (accountId: string, enabled: boolean) => void;
}) {
  return (
    <section
      role="alert"
      aria-live="polite"
      className="mb-6 rounded-2xl border-2 border-amber-500 bg-amber-50 p-4 text-zinc-950 shadow-[0_10px_30px_-18px_rgba(180,83,9,0.55)] sm:p-5"
    >
      <p className="inline-flex items-center gap-2 rounded-full border border-amber-600/40 bg-amber-100 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.06em] text-amber-950">
        <ShieldAlert className="size-3.5 shrink-0" strokeWidth={2} aria-hidden />
        ⚠️ AÇÃO OBRIGATÓRIA PARA RECEBER VENDAS
      </p>
      <h2 className="mt-3 text-[1.05rem] font-semibold tracking-tight text-zinc-950 sm:text-[1.2rem]">
        Conecte sua conta bancária via Stripe para receber o dinheiro
        automaticamente
      </h2>
      <p className="mt-2 text-[13px] font-medium leading-relaxed text-zinc-900 sm:text-[14px]">
        {alreadyLinked
          ? "Sua conta Stripe já está vinculada, mas a verificação bancária ainda não liberou os recebimentos. Enquanto transfers estiver pendente ou inativo, este alerta permanece e o cartão online fica aguardando. Conclua a verificação na Stripe para o valor cair na sua conta."
          : "É obrigatório concluir a ativação do onboarding Stripe para que o valor das suas vendas caia automaticamente na sua conta bancária. O checkout oficial da Stripe possui certificação internacional de segurança bancária (PCI-DSS e proteção antifraude 3D Secure), blindando sua loja e seus clientes contra golpes e fraudes bancárias."}
      </p>
      <div className="mt-4">
        <ConnectStripeButton
          siteId={siteId}
          email={email}
          businessName={businessName}
          cpfCnpj={cpfCnpj}
          alreadyLinked={alreadyLinked}
          enabled={false}
          urgent
          onLinked={onLinked}
        />
      </div>
    </section>
  );
}

export function PainelGerenciarClient() {
  const router = useRouter();
  const search = useSearchParams();
  const [site, setSite] = useState<SiteRecord | null>(null);
  const [sites, setSites] = useState<SiteRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [emptySites, setEmptySites] = useState(false);
  const [authMode, setAuthMode] = useState<string>("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [gerenteOpen, setGerenteOpen] = useState(false);
  const [studioTab, setStudioTab] = useState<EditStudioTab>("visual");
  const [portalMsg, setPortalMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [saveFlash, setSaveFlash] = useState(false);
  const [stripeLoading, setStripeLoading] = useState(false);
  const [stripeError, setStripeError] = useState<string | null>(null);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [appointments, setAppointments] = useState<PainelAppointment[]>([]);
  const [stripeConnectAvailable, setStripeConnectAvailable] = useState(false);
  const [pixTipo, setPixTipo] = useState<PixTipoLoja | "">("");
  const [pixChave, setPixChave] = useState("");
  const [pixTitularNome, setPixTitularNome] = useState("");
  const [pixCidade, setPixCidade] = useState("");
  const [pixSaving, setPixSaving] = useState(false);
  const [pixMsg, setPixMsg] = useState<string | null>(null);
  const [metaPixelId, setMetaPixelId] = useState("");
  const [ga4MeasurementId, setGa4MeasurementId] = useState("");
  const [marketingSaving, setMarketingSaving] = useState(false);
  const [marketingMsg, setMarketingMsg] = useState<string | null>(null);
  const [dashTab, setDashTab] = useState<PainelDashTab>("operacao");
  const [lojaAberta, setLojaAberta] = useState(true);
  const [lojaToggleBusy, setLojaToggleBusy] = useState(false);
  const [orderStats, setOrderStats] = useState({
    vendasHoje: 0,
    faturamentoMes: 0,
  });
  const [activationWelcome, setActivationWelcome] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [activationBusy, setActivationBusy] = useState(false);
  const [activationError, setActivationError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setEmptySites(false);
    try {
      const res = await fetch("/api/painel/me", { cache: "no-store" });
      const data = (await res.json()) as MeResponse;
      if (!res.ok) {
        setError(data.error || "Não autenticado.");
        setSite(null);
        setSites([]);
        return;
      }
      const list = Array.isArray(data.sites)
        ? data.sites
        : data.site
          ? [data.site]
          : [];
      setAuthMode(data.auth || "");
      setStripeConnectAvailable(Boolean(data.stripeConnectAvailable));
      if (list.length === 0) {
        setEmptySites(true);
        setSite(null);
        setSites([]);
        return;
      }
      setSites(list);
      const preferredId = String(search.get("siteId") || "").trim();
      const preferredSlug = String(search.get("slug") || "")
        .trim()
        .toLowerCase();
      const match = list.find((item) => {
        if (preferredId && item.id === preferredId) return true;
        if (!preferredSlug) return false;
        const fromSlug = sanitizeDomainSlug(String(item.slug || ""));
        const fromDominio = storefrontSlugFromDominio(item.dominio);
        const fromNome = sanitizeDomainSlug(item.nome_empresa);
        return (
          fromSlug === preferredSlug ||
          fromDominio === preferredSlug ||
          fromNome === preferredSlug ||
          item.id === preferredSlug
        );
      });
      setSite(match || list[0]);
    } catch {
      setError("Falha ao carregar o painel.");
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    const tab = search.get("tab");
    if (
      tab === "visual" ||
      tab === "textos" ||
      tab === "catalogo" ||
      tab === "fotos"
    ) {
      setStudioTab(tab);
      setDrawerOpen(true);
    }
  }, [search]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const siteId = site?.id;
    if (!siteId) {
      setAppointments([]);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(
          `/api/appointments?siteId=${encodeURIComponent(siteId)}`,
          { cache: "no-store" },
        );
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          appointments?: PainelAppointment[];
        };
        if (!cancelled) {
          setAppointments(
            Array.isArray(data.appointments) ? data.appointments : [],
          );
        }
      } catch {
        if (!cancelled) setAppointments([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [site?.id]);

  // Post-purchase return: verify Stripe session and mark loja oficial active.
  useEffect(() => {
    if (search.get("ativado") !== "1") return;
    const sessionId = String(search.get("session_id") || "").trim();
    let cancelled = false;

    void (async () => {
      setActivationWelcome(true);
      if (!sessionId) {
        setActivationError(null);
        await load();
        return;
      }
      setActivationBusy(true);
      setActivationError(null);
      try {
        const res = await fetch("/api/stripe/verify-session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ session_id: sessionId }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          paid?: boolean;
          error?: string;
          status_pagamento?: string;
          siteId?: string;
        };
        if (cancelled) return;
        if (!res.ok || !data.ok || !data.paid) {
          setActivationError(
            data.error ||
              "Pagamento recebido — confirmando ativação. Atualize em alguns segundos se o status ainda estiver pendente.",
          );
        }
        await load();
        if (data.siteId) {
          setSites((list) => {
            const match = list.find((s) => s.id === data.siteId);
            if (match) setSite(match);
            return list;
          });
        }
      } catch {
        if (!cancelled) {
          setActivationError(
            "Não foi possível confirmar a sessão agora. Seu painel atualiza quando o webhook concluir.",
          );
          await load();
        }
      } finally {
        if (!cancelled) setActivationBusy(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [search, load]);

  // On /painel load and after Connect return, retrieve the Stripe account.
  useEffect(() => {
    const flag = search.get("stripe_connect");
    const justConnected =
      search.get("stripe_connected") === "1" ||
      flag === "return" ||
      flag === "refresh";
    const siteId = String(search.get("siteId") || site?.id || "").trim();
    const accountId = String(site?.conteudo_json?.stripe_account_id || "").trim();
    if (!siteId) return;
    if (!justConnected && !accountId) return;
    if (justConnected) setDashTab("pix");
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(
          `/api/stripe/connect/status?siteId=${encodeURIComponent(siteId)}`,
          { cache: "no-store" },
        );
        const data = (await res.json()) as {
          stripeAccountId?: string;
          stripe_connect_enabled?: boolean;
          connected?: boolean;
          error?: string;
        };
        if (!res.ok || cancelled) return;
        const connected = Boolean(
          data.connected ?? data.stripe_connect_enabled,
        );
        setSite((prev) => {
          if (!prev || prev.id !== siteId) return prev;
          const nextContent = withContentDefaults(
            {
              ...prev.conteudo_json,
              stripe_account_id:
                data.stripeAccountId ||
                prev.conteudo_json?.stripe_account_id ||
                "",
              stripe_connect_enabled: connected,
            },
            { cidade: prev.cidade, estilo: prev.estilo },
          );
          const next = { ...prev, conteudo_json: nextContent };
          setSites((list) =>
            list.map((s) => (s.id === next.id ? next : s)),
          );
          return next;
        });
        setPortalMsg(
          connected
            ? STRIPE_CONNECT_VERIFIED_TITLE
            : "Stripe Connect ainda em onboarding — conclua os dados bancários.",
        );
      } catch {
        /* ignore soft status failures */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [search, site?.id, site?.conteudo_json?.stripe_account_id]);

  const content = useMemo(() => {
    if (!site) return null;
    return withContentDefaults(site.conteudo_json, {
      cidade: site.cidade,
      estilo: site.estilo,
    });
  }, [site]);

  const merchantClients = useMemo(() => {
    const map = new Map<
      string,
      { name: string; whatsapp: string; lastAt: string }
    >();
    for (const appt of appointments) {
      const digits = String(appt.customerWhatsapp || "").replace(/\D+/g, "");
      if (digits.length < 10) continue;
      const prev = map.get(digits);
      if (!prev || appt.createdAt > prev.lastAt) {
        map.set(digits, {
          name: appt.customerName || "Cliente",
          whatsapp: digits,
          lastAt: appt.createdAt,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) =>
      b.lastAt.localeCompare(a.lastAt),
    );
  }, [appointments]);

  useEffect(() => {
    if (!site || !content) return;
    setLojaAberta(content.loja_aberta !== false);
    const tipo = String(
      site.pix_tipo || content.pixTipo || "",
    ).toLowerCase() as PixTipoLoja | "";
    setPixTipo(
      PIX_TIPO_OPTIONS.some((o) => o.value === tipo) ? tipo : "",
    );
    setPixChave(String(site.pix_chave || content.chavePix || ""));
    setPixTitularNome(
      String(
        site.pix_titular_nome ||
          content.pixTitularNome ||
          site.nome_empresa ||
          "",
      ),
    );
    setPixCidade(
      String(
        site.pix_cidade ||
          content.pixCidade ||
          site.cidade.split(",")[0]?.trim() ||
          "",
      ),
    );
    setMetaPixelId(
      normalizeMetaPixelId(
        site.meta_pixel_id || content.metaPixelId || "",
      ),
    );
    setGa4MeasurementId(
      normalizeGa4MeasurementId(
        site.ga4_measurement_id || content.ga4MeasurementId || "",
      ),
    );
  }, [site, content]);

  const isLoja =
    content?.modoPrincipal === "loja" ||
    content?.layout_tipo === "ifood-express";

  const pixAtivo = Boolean(
    (pixChave || content?.chavePix || site?.pix_chave || "").trim(),
  );

  async function savePixDireto() {
    if (!site) return;
    setPixSaving(true);
    setPixMsg(null);
    try {
      const res = await fetch("/api/lojista/pix", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteId: site.id,
          pixTipo,
          pixChave: pixChave.trim(),
          pixTitularNome: pixTitularNome.trim(),
          pixCidade: pixCidade.trim(),
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        status?: string;
        pix?: {
          tipo?: string;
          chave?: string;
          titularNome?: string;
          cidade?: string;
        };
      };
      if (!res.ok) {
        throw new Error(data.error || "Falha ao salvar Pix.");
      }
      setSite((prev) => {
        if (!prev) return prev;
        const nextContent = withContentDefaults(
          {
            ...prev.conteudo_json,
            chavePix: data.pix?.chave || pixChave.trim(),
            pixTipo: data.pix?.tipo || pixTipo,
            pixTitularNome: data.pix?.titularNome || pixTitularNome.trim(),
            pixCidade: data.pix?.cidade || pixCidade.trim(),
            asaas_wallet_id: "",
          },
          { cidade: prev.cidade, estilo: prev.estilo },
        );
        const next: SiteRecord = {
          ...prev,
          pix_tipo: data.pix?.tipo || pixTipo,
          pix_chave: data.pix?.chave || pixChave.trim(),
          pix_titular_nome: data.pix?.titularNome || pixTitularNome.trim(),
          pix_cidade: data.pix?.cidade || pixCidade.trim(),
          conteudo_json: nextContent,
        };
        setSites((list) => list.map((s) => (s.id === next.id ? next : s)));
        return next;
      });
      setPixMsg(data.status || PIX_ATIVO_STATUS);
      setSaveFlash(true);
      window.setTimeout(() => setSaveFlash(false), 1600);
    } catch (err) {
      setPixMsg(
        err instanceof Error ? err.message : "Erro ao salvar chave Pix.",
      );
    } finally {
      setPixSaving(false);
    }
  }

  async function saveMarketingTracking() {
    if (!site) return;
    setMarketingSaving(true);
    setMarketingMsg(null);
    try {
      const res = await fetch("/api/lojista/marketing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteId: site.id,
          metaPixelId: metaPixelId.trim(),
          ga4MeasurementId: ga4MeasurementId.trim(),
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        status?: string;
        marketing?: { metaPixelId?: string; ga4MeasurementId?: string };
      };
      if (!res.ok) {
        throw new Error(data.error || "Falha ao salvar tracking.");
      }
      const nextMeta = normalizeMetaPixelId(
        data.marketing?.metaPixelId ?? metaPixelId,
      );
      const nextGa4 = normalizeGa4MeasurementId(
        data.marketing?.ga4MeasurementId ?? ga4MeasurementId,
      );
      setMetaPixelId(nextMeta);
      setGa4MeasurementId(nextGa4);
      setSite((prev) => {
        if (!prev) return prev;
        const nextContent = withContentDefaults(
          {
            ...prev.conteudo_json,
            metaPixelId: nextMeta,
            ga4MeasurementId: nextGa4,
          },
          { cidade: prev.cidade, estilo: prev.estilo },
        );
        const next: SiteRecord = {
          ...prev,
          meta_pixel_id: nextMeta,
          ga4_measurement_id: nextGa4,
          conteudo_json: nextContent,
        };
        setSites((list) => list.map((s) => (s.id === next.id ? next : s)));
        return next;
      });
      setMarketingMsg(data.status || "Tracking salvo.");
      setSaveFlash(true);
      window.setTimeout(() => setSaveFlash(false), 1600);
    } catch (err) {
      setMarketingMsg(
        err instanceof Error ? err.message : "Erro ao salvar tracking.",
      );
    } finally {
      setMarketingSaving(false);
    }
  }

  function openStudio(tab: EditStudioTab) {
    setStudioTab(tab);
    setDrawerOpen(true);
  }

  async function toggleLojaAberta(next: boolean) {
    if (!site) return;
    setLojaToggleBusy(true);
    const prev = lojaAberta;
    setLojaAberta(next);
    try {
      const form = new FormData();
      form.append("id", site.id);
      form.append(
        "conteudo_json",
        JSON.stringify({
          loja_aberta: next,
          loja_aberta_sessoes: reconcileOpenSessions(
            content?.loja_aberta_sessoes || [],
            next,
          ),
        }),
      );
      const res = await fetch("/api/update-site", {
        method: "POST",
        body: form,
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        site?: SiteRecord;
      };
      if (!res.ok) {
        throw new Error(data.error || "Não foi possível atualizar a loja.");
      }
      if (data.site) {
        setSite(data.site);
        setSites((list) =>
          list.map((s) => (s.id === data.site!.id ? data.site! : s)),
        );
      } else {
        setSite((cur) => {
          if (!cur) return cur;
          const nextSite = {
            ...cur,
            conteudo_json: withContentDefaults(
              { ...cur.conteudo_json, loja_aberta: next },
              { cidade: cur.cidade, estilo: cur.estilo },
            ),
          };
          setSites((list) =>
            list.map((s) => (s.id === nextSite.id ? nextSite : s)),
          );
          return nextSite;
        });
      }
      flashSaved();
    } catch (err) {
      setLojaAberta(prev);
      setPortalMsg(
        err instanceof Error ? err.message : "Falha ao alterar Loja Aberta/Fechada.",
      );
    } finally {
      setLojaToggleBusy(false);
    }
  }

  const [rolloverSaving, setRolloverSaving] = useState(false);

  async function saveRolloverHour(hour: number) {
    if (!site || rolloverSaving) return;
    const nextHour = Number.isInteger(hour) && hour >= 0 && hour <= 6 ? hour : 0;
    if ((content?.daily_rollover_hour || 0) === nextHour) return;
    setRolloverSaving(true);
    try {
      const form = new FormData();
      form.append("id", site.id);
      form.append(
        "conteudo_json",
        JSON.stringify({ daily_rollover_hour: nextHour }),
      );
      const res = await fetch("/api/update-site", { method: "POST", body: form });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        site?: SiteRecord;
      };
      if (!res.ok) throw new Error(data.error || "Não foi possível salvar o horário.");
      if (data.site) {
        setSite(data.site);
        setSites((list) =>
          list.map((item) => (item.id === data.site!.id ? data.site! : item)),
        );
      }
      flashSaved();
    } catch (err) {
      setPortalMsg(
        err instanceof Error ? err.message : "Falha ao salvar o horário de virada.",
      );
    } finally {
      setRolloverSaving(false);
    }
  }

  const openHoursSync = useRef("");
  useEffect(() => {
    if (!site || !content || lojaToggleBusy) return;
    const open = content.loja_aberta !== false;
    const next = reconcileOpenSessions(content.loja_aberta_sessoes || [], open);
    if (JSON.stringify(next) === JSON.stringify(content.loja_aberta_sessoes || [])) {
      return;
    }
    const token = `${site.id}:${JSON.stringify(next)}`;
    if (openHoursSync.current === token) return;
    openHoursSync.current = token;
    const siteId = site.id;
    void (async () => {
      try {
        const form = new FormData();
        form.append("id", siteId);
        form.append(
          "conteudo_json",
          JSON.stringify({ loja_aberta: open, loja_aberta_sessoes: next }),
        );
        const res = await fetch("/api/update-site", { method: "POST", body: form });
        const data = (await res.json().catch(() => ({}))) as { site?: SiteRecord };
        if (res.ok && data.site) {
          setSite(data.site);
          setSites((list) =>
            list.map((item) => (item.id === data.site!.id ? data.site! : item)),
          );
        } else {
          openHoursSync.current = "";
        }
      } catch {
        openHoursSync.current = "";
      }
    })();
  }, [site, content, lojaToggleBusy]);

  function flashSaved() {
    setSaveFlash(true);
    window.setTimeout(() => setSaveFlash(false), 2800);
  }

  async function logout() {
    try {
      const supabase = createSupabaseBrowserClient();
      await supabase.auth.signOut();
    } catch {
      /* ignore */
    }
    await fetch("/api/painel/logout", { method: "POST" });
    router.replace("/painel");
    router.refresh();
  }

  async function copyLink(url: string) {
    try {
      const absolute =
        url.startsWith("http") ? url : `${window.location.origin}${url}`;
      await navigator.clipboard.writeText(absolute);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      /* ignore */
    }
  }

  async function startStripeCheckout() {
    if (!site) return;
    if (!termsAccepted) {
      setStripeError(
        "Aceite os Termos de Uso e a Política de Privacidade para continuar.",
      );
      return;
    }
    setStripeLoading(true);
    setStripeError(null);
    try {
      const gate = await ensureGoogleThenEdit({
        returnPath:
          typeof window !== "undefined"
            ? `${window.location.pathname}${window.location.search}`
            : "/painel/gerenciar",
        siteId: site.id,
      });
      if (!gate.ready) {
        setStripeLoading(false);
        return;
      }
      const email =
        site.owner_email ||
        site.conteudo_json?.owner_email ||
        "";
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteId: site.id,
          dominio: site.dominio,
          nomeEmpresa: site.nome_empresa,
          emailCliente: email,
          afiliado_ref:
            site.conteudo_json?.afiliado_ref || undefined,
          acceptedTerms: true,
        }),
      });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        throw new Error(
          data.error ||
            "Não foi possível abrir a tela de pagamento. Tente de novo.",
        );
      }
      window.location.href = data.url;
    } catch (err) {
      setStripeError(
        err instanceof Error ? err.message : "Falha ao iniciar o Stripe.",
      );
      setStripeLoading(false);
    }
  }

  const logoutBtn = (
    <button
      type="button"
      onClick={() => void logout()}
      className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900"
    >
      <LogOut className="size-3.5" strokeWidth={1.5} aria-hidden />
      <span className="hidden sm:inline">Sair</span>
    </button>
  );

  if (loading) {
    return (
      <>
        <VitrineShellHeader active="painel" trailing={logoutBtn} />
        <main className={vt.main} aria-busy="true" aria-label="Carregando painel">
          <div className="space-y-3">
            <div className={`${vt.skeleton} h-4 w-28`} />
            <div className={`${vt.skeleton} h-9 w-64 max-w-full`} />
            <div className={`${vt.skeleton} h-4 w-48`} />
          </div>
          <div className={`${vt.skeleton} h-36 w-full`} />
          <div className="grid items-stretch gap-4 sm:grid-cols-2">
            <div className={`${vt.skeleton} h-24`} />
            <div className={`${vt.skeleton} h-24`} />
            <div className={`${vt.skeleton} h-24`} />
            <div className={`${vt.skeleton} h-24`} />
          </div>
          <div className={`${vt.skeleton} h-48 w-full`} />
        </main>
      </>
    );
  }

  if (emptySites) {
    return (
      <>
        <VitrineShellHeader active="painel" trailing={logoutBtn} />
        <main className={vt.main}>
          <div className={`${vt.card} mx-auto max-w-md text-center`}>
            <h2 className={vt.title}>Nenhum site vinculado</h2>
            <p className={`mt-2 ${vt.subtitle}`}>
              Crie seu primeiro site institucional ou loja no MYN — com você
              logado, o projeto entra automaticamente no painel.
            </p>
            <Link href="/criar-loja" className={`mt-6 w-full ${vt.btnDark}`}>
              Criar primeiro site ou loja
            </Link>
          </div>
        </main>
      </>
    );
  }

  if (error || !site || !content) {
    return (
      <>
        <VitrineShellHeader active="painel" trailing={logoutBtn} />
        <main className={vt.main}>
          <div className={`${vt.card} mx-auto max-w-md text-center`}>
            <p className="text-sm text-red-600">{error || "Não autenticado."}</p>
            <div className="mt-4 flex flex-col gap-2">
              <Link href="/painel" className="text-sm font-medium text-zinc-900 underline underline-offset-2">
                Ir para o login
              </Link>
              <Link href="/" className="text-sm text-zinc-500 hover:text-zinc-800">
                Voltar ao início
              </Link>
            </div>
          </div>
        </main>
      </>
    );
  }

  const current = site;
  const isActive = current.status_pagamento === "ativo";
  const isPreviaContent = Boolean(current.conteudo_json?.is_previa);
  const planLabel = isActive
    ? "Loja oficial · ativa"
    : isPreviaContent
      ? "Prévia (não oficial)"
      : "Prévia pendente";
  const storeSlug =
    sanitizeDomainSlug(String(current.slug || "")) ||
    storefrontSlugFromDominio(current.dominio) ||
    sanitizeDomainSlug(
      String(search.get("slug") || current.conteudo_json?.previa_slug || ""),
    ) ||
    sanitizeDomainSlug(current.nome_empresa);
  const subdomainUrl = storeSlug ? platformStorefrontUrl(storeSlug) : "";
  const officialUrl = isActive
    ? officialCustomerStoreUrl({
        slug: storeSlug,
        dominio: current.dominio,
        tipoDominio: content.tipo_dominio,
      })
    : "";
  const siteUrl = isActive ? officialUrl : `/preview/${current.id}`;
  const publicLabel = isActive
    ? officialUrl.replace(/^https?:\/\//, "") ||
      subdomainUrl.replace(/^https?:\/\//, "") ||
      current.dominio
    : `preview/${current.id.slice(0, 8)}`;

  async function copyOfficialLink() {
    if (!officialUrl) return;
    try {
      await navigator.clipboard.writeText(officialUrl);
    } catch {
      const input = document.createElement("textarea");
      input.value = officialUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand("copy");
      input.remove();
    }
    setLinkCopied(true);
    window.setTimeout(() => setLinkCopied(false), 2000);
  }

  function shareWhatsApp() {
    const absolute = isActive
      ? officialUrl
      : `${window.location.origin}/preview/${current.id}`;
    if (!absolute) return;
    if (isActive && /\/previa\/|\/preview\//i.test(absolute)) return;
    const msg = `Olá! Conheça ${current.nome_empresa}: ${absolute}`;
    window.open(
      `https://wa.me/?text=${encodeURIComponent(msg)}`,
      "_blank",
      "noopener,noreferrer",
    );
  }

  const storefrontAbsolute = isActive ? officialUrl : "";

  function openRecompraWhatsApp(client: {
    name: string;
    whatsapp: string;
  }) {
    const link =
      storefrontAbsolute ||
      (typeof window !== "undefined"
        ? `${window.location.origin}/preview/${current.id}`
        : "");
    const firstName = client.name.trim().split(/\s+/)[0] || "cliente";
    const msg =
      `Oi ${firstName}! 😊 Sentimos sua falta na *${current.nome_empresa}*!\n\n` +
      `Separei um *desconto exclusivo* pra você pedir de novo *direto no nosso site* ` +
      `(não vale em iFood, 99Food nem outros apps):\n\n` +
      `${link}\n\n` +
      `É só pra clientes da casa — responde aqui que eu te passo o cupom e te ajudo no pedido!`;
    const href = waLink(client.whatsapp, msg);
    if (href && href !== "#") {
      window.open(href, "_blank", "noopener,noreferrer");
    }
  }

  return (
    <>
      {saveFlash && (
        <div
          role="status"
          className="fixed left-1/2 top-4 z-[100] w-[min(92vw,24rem)] -translate-x-1/2 rounded-full border border-emerald-200 bg-white px-4 py-3 text-center text-sm font-medium text-emerald-700 shadow-[0_2px_20px_rgba(0,0,0,0.08)]"
        >
          Alterações salvas no ar
        </div>
      )}

            <div className="min-h-screen bg-[#F5F5F7]">
        <VitrineShellHeader active="painel" trailing={logoutBtn} />
        <ManagerVoiceBar />

        <div className="mx-auto flex w-full max-w-7xl gap-0 lg:gap-6 lg:px-6 lg:pb-10 lg:pt-4">
          <aside className="sticky top-20 hidden h-[calc(100vh-6rem)] w-72 shrink-0 flex-col overflow-y-auto rounded-3xl border border-zinc-200 bg-white p-4 shadow-[0_8px_30px_-18px_rgba(24,24,27,0.35)] lg:flex">
            <div className="border-b border-zinc-100 pb-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-700">
                {authMode === "demo" ? "Simulação" : "Área do Cliente"}
              </p>
              <h1 className="mt-1 truncate text-[1.15rem] font-semibold tracking-tight text-zinc-950">
                {site.nome_empresa}
              </h1>
              <p
                className={`mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.05em] ${
                  isActive
                    ? "border border-emerald-500/40 bg-emerald-100 text-emerald-950"
                    : "border border-amber-400/50 bg-amber-50 text-amber-950"
                }`}
              >
                {isActive ? (
                  <>
                    <Check className="size-3 shrink-0" strokeWidth={2.5} aria-hidden />
                    Loja ativa · verificada
                  </>
                ) : (
                  "Prévia · não oficial"
                )}
              </p>
              <button
                type="button"
                disabled={lojaToggleBusy}
                onClick={() => void toggleLojaAberta(!lojaAberta)}
                className={`mt-3 inline-flex w-full items-center justify-center gap-2 rounded-2xl px-3 py-3 text-[14px] font-semibold text-white opacity-100 transition disabled:opacity-40 ${
                  lojaAberta ? "bg-emerald-600 hover:bg-emerald-700" : "bg-red-600 hover:bg-red-700"
                }`}
              >
                {lojaToggleBusy
                  ? "Salvando…"
                  : lojaAberta
                    ? "🟢 Loja Aberta"
                    : "🔴 Loja Fechada"}
              </button>
              <div className="mt-3">
                <RolloverHourField
                  compact
                  value={content?.daily_rollover_hour || 0}
                  saving={rolloverSaving}
                  onChange={(hour) => void saveRolloverHour(hour)}
                />
              </div>
              <a
                href={siteUrl}
                target={isActive ? "_blank" : undefined}
                rel={isActive ? "noreferrer" : undefined}
                className={`mt-2 inline-flex w-full items-center justify-center gap-2 ${vt.btnBlackGlass}`}
              >
                Ver Minha Loja ↗
              </a>
            </div>

            <nav className="mt-3 flex flex-1 flex-col gap-1" aria-label="Menu do painel">
              {PAINEL_TABS.map((t) => {
                const Icon = t.icon;
                const active = dashTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setDashTab(t.id)}
                    className={`inline-flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[13px] font-semibold opacity-100 transition ${
                      active
                        ? "bg-zinc-950 text-white"
                        : "text-zinc-950 hover:bg-zinc-100"
                    }`}
                  >
                    <Icon className="size-4 shrink-0" strokeWidth={1.75} aria-hidden />
                    <span className="leading-snug">{t.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="mt-3 space-y-2 border-t border-zinc-100 pt-3">
              {[
                {
                  label: "Hoje",
                  value: String(
                    orderStats.vendasHoje +
                      appointments.filter((a) => {
                        const d = String(a.createdAt || "").slice(0, 10);
                        const today = new Date().toISOString().slice(0, 10);
                        return d === today;
                      }).length,
                  ),
                },
                {
                  label: "Mês",
                  value: new Intl.NumberFormat("pt-BR", {
                    style: "currency",
                    currency: "BRL",
                  }).format(orderStats.faturamentoMes || 0),
                },
                {
                  label: `Lucro ~${APP_FEE_PCT}%`,
                  value: new Intl.NumberFormat("pt-BR", {
                    style: "currency",
                    currency: "BRL",
                  }).format((orderStats.faturamentoMes || 0) * (APP_FEE_PCT / 100)),
                },
              ].map((card) => (
                <div
                  key={card.label}
                  className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2"
                >
                  <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-zinc-700">
                    {card.label}
                  </p>
                  <p className="text-[14px] font-semibold tabular-nums text-zinc-950">
                    {card.value}
                  </p>
                </div>
              ))}
              {logoutBtn}
            </div>
          </aside>

          <main className="min-w-0 flex-1 px-4 pb-[calc(10.5rem+env(safe-area-inset-bottom))] pt-4 sm:px-6 lg:px-0 lg:pb-40">
            <div className="mb-4 space-y-3 rounded-2xl border border-zinc-200 bg-white p-4 lg:hidden">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h1 className="truncate text-[1.25rem] font-semibold text-zinc-950">
                    {site.nome_empresa}
                  </h1>
                  <p className="mt-0.5 text-[12px] font-medium text-zinc-800">
                    {publicLabel} · {planLabel}
                  </p>
                </div>
                <a
                  href={siteUrl}
                  target={isActive ? "_blank" : undefined}
                  rel={isActive ? "noreferrer" : undefined}
                  className="inline-flex h-10 items-center rounded-full bg-zinc-950 px-3 text-[12px] font-semibold text-white"
                >
                  Ver Loja ↗
                </a>
              </div>
              <button
                type="button"
                disabled={lojaToggleBusy}
                onClick={() => void toggleLojaAberta(!lojaAberta)}
                className={`inline-flex w-full items-center justify-center rounded-2xl px-3 py-3 text-[14px] font-semibold text-white ${
                  lojaAberta ? "bg-emerald-600" : "bg-red-600"
                }`}
              >
                {lojaAberta ? "🟢 Loja Aberta" : "🔴 Loja Fechada"}
              </button>
              <div className="mt-3">
                <RolloverHourField
                  compact
                  value={content?.daily_rollover_hour || 0}
                  saving={rolloverSaving}
                  onChange={(hour) => void saveRolloverHour(hour)}
                />
              </div>
            </div>

            {sites.length > 1 ? (
              <div className="mb-4 overflow-x-auto">
                <div className="inline-flex min-w-max gap-2">
                  {sites.map((sItem) => (
                    <button
                      key={sItem.id}
                      type="button"
                      onClick={() => setSite(sItem)}
                      className={`h-9 whitespace-nowrap rounded-full px-3 text-xs font-semibold ${
                        sItem.id === site.id
                          ? "bg-zinc-950 text-white"
                          : "border border-zinc-300 bg-white text-zinc-950"
                      }`}
                    >
                      {sItem.nome_empresa}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {isActive && officialUrl ? (
              <section
                aria-label="Link Oficial da Sua Loja"
                className="mb-6 rounded-3xl border-2 border-zinc-950 bg-zinc-950 p-5 text-white shadow-[0_18px_40px_-24px_rgba(0,0,0,0.7)] sm:p-6"
              >
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-emerald-300">
                  Link Oficial da Sua Loja
                </p>
                <p className="mt-2 break-all text-[1.05rem] font-semibold tracking-tight text-white sm:text-[1.25rem]">
                  {officialUrl}
                </p>
                <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                  <button
                    type="button"
                    onClick={() => void copyOfficialLink()}
                    className="inline-flex h-12 items-center justify-center rounded-2xl bg-white px-4 text-[14px] font-semibold text-zinc-950"
                  >
                    {linkCopied ? "Copiado!" : "📋 Copiar Link da Minha Loja"}
                  </button>
                  <button
                    type="button"
                    onClick={() => shareWhatsApp()}
                    className="inline-flex h-12 items-center justify-center rounded-2xl bg-emerald-500 px-4 text-[14px] font-semibold text-white"
                  >
                    📲 Compartilhar no WhatsApp
                  </button>
                  <a
                    href={officialUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-12 items-center justify-center rounded-2xl border border-white/20 px-4 text-[14px] font-semibold text-white"
                  >
                    👁️ Abrir Loja como Cliente ↗
                  </a>
                </div>
              </section>
            ) : null}

            {(activationWelcome || search.get("ativado") === "1") && (
              <div
                role="status"
                aria-live="polite"
                className="mb-6 rounded-2xl border-2 border-emerald-400 bg-gradient-to-br from-emerald-50 via-white to-emerald-50/80 p-4 shadow-[0_10px_30px_-18px_rgba(16,185,129,0.55)] sm:p-5"
              >
                <h2 className="text-[1.05rem] font-semibold tracking-tight text-zinc-950 sm:text-[1.2rem]">
                  {WELCOME_LOJA_ATIVA}
                </h2>
                {activationBusy ? (
                  <p className="mt-2 inline-flex items-center gap-2 text-[13px] font-medium text-emerald-900">
                    <Loader2 className="size-3.5 animate-spin" strokeWidth={1.75} aria-hidden />
                    Confirmando pagamento…
                  </p>
                ) : null}
                {activationError ? (
                  <p className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                    {activationError}
                  </p>
                ) : null}
              </div>
            )}

            {content.stripe_connect_enabled ? <StripeConnectVerifiedCard /> : null}

            {!isActive && (
              <div className={`${vt.card} mb-6 border-amber-200/80`}>
                <p className="text-[13px] font-medium text-amber-800">Prévia (não oficial)</p>
                <h3 className="mt-1 text-lg font-semibold tracking-tight text-zinc-950">
                  Prévia pronta — ative para virar loja oficial
                </h3>
                <div className="mt-4">
                  <TermsAcceptCheckbox
                    checked={termsAccepted}
                    onChange={setTermsAccepted}
                    id="painel-aceitou-termos"
                  />
                </div>
                <button
                  type="button"
                  disabled={stripeLoading || !termsAccepted}
                  onClick={() => void startStripeCheckout()}
                  className={`mt-4 ${vt.btnDark}`}
                >
                  {stripeLoading ? (
                    <Loader2 className="size-4 animate-spin" strokeWidth={1.5} aria-hidden />
                  ) : null}
                  Ativar domínio oficial
                </button>
                {stripeError && (
                  <p className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                    {stripeError}
                  </p>
                )}
              </div>
            )}

            {isLoja && content && !content.stripe_connect_enabled ? (
              <StripeConnectMandatoryBanner
                siteId={site.id}
                email={content.lojista_email}
                businessName={
                  content.lojista_razao_social || site.nome_empresa
                }
                cpfCnpj={content.lojista_cpf_cnpj}
                alreadyLinked={Boolean(content.stripe_account_id)}
                onLinked={(accountId, enabled) => {
                  setSite((prev) => {
                    if (!prev) return prev;
                    const nextContent = withContentDefaults(
                      {
                        ...prev.conteudo_json,
                        stripe_account_id: accountId,
                        stripe_connect_enabled: enabled,
                        asaas_wallet_id: "",
                      },
                      { cidade: prev.cidade, estilo: prev.estilo },
                    );
                    const next = { ...prev, conteudo_json: nextContent };
                    setSites((list) =>
                      list.map((s) => (s.id === next.id ? next : s)),
                    );
                    return next;
                  });
                }}
              />
            ) : null}

            {dashTab === "operacao" ? (
          <div className="space-y-6">
            <PedidosEntregaPanel
              siteId={site.id}
              storeName={site.nome_empresa}
              storePhone={String(site.whatsapp || "").trim()}
              appointments={appointments}
              onStatsChange={setOrderStats}
              onConfirmAppointmentWa={(appt) =>
                openRecompraWhatsApp({
                  name: appt.customerName,
                  whatsapp: appt.customerWhatsapp,
                })
              }
            />
            {!isLoja ? (
              <div className={vt.card}>
                <p className="text-[14px] font-medium text-zinc-800">
                  Dica: no modo Site Catálogo a esteira de delivery fica limitada —
                  agenda (aba 4) e recompra no WhatsApp continuam ativas.
                </p>
              </div>
            ) : null}

            <section className="space-y-4">
              <div>
                <h2 className={vt.sectionTitle}>
                  <span className="inline-flex items-center gap-2">
                    <MessageCircle className="size-5" strokeWidth={1.5} aria-hidden />
                    Lista de Clientes & Recompra no WhatsApp
                  </span>
                </h2>
                <p className={`mt-1 ${vt.subtitle}`}>
                  Quem já agendou pela loja. Chame no WhatsApp com mensagem pronta de
                  recompra e desconto exclusivo no seu site.
                </p>
              </div>
              {merchantClients.length === 0 ? (
                <div className={vt.card}>
                  <p className="text-[14px] text-zinc-600">
                    Nenhum cliente com WhatsApp ainda. Assim que alguém agendar na
                    loja, o contato aparece aqui para reativação.
                  </p>
                </div>
              ) : (
                <ul className="space-y-3">
                  {merchantClients.slice(0, 24).map((client) => (
                    <li key={client.whatsapp} className={vt.card}>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-[15px] font-semibold text-zinc-900">
                            {client.name}
                          </p>
                          <p className="mt-0.5 text-[13px] tabular-nums text-zinc-500">
                            {client.whatsapp}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => openRecompraWhatsApp(client)}
                          className={vt.btnDark}
                        >
                          🔁 Chamar para Recompra no WhatsApp
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        ) : null}

        {dashTab === "cardapio" ? (
          <div className="space-y-6">
            <section className={`${vt.card} border-zinc-200/80`}>
              <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-zinc-400">
                Plano Inteligente de Migração · −17% → −10% → −5%
              </p>
              <h2 className="mt-2 text-[1.15rem] font-semibold tracking-tight text-zinc-900 sm:text-[1.25rem]">
                Plano Inteligente de Migração: transformar clientes do iFood/99Food
                em clientes fixos do seu site
              </h2>
              <ol className="mt-5 space-y-3.5 text-[14px] leading-relaxed text-zinc-600">
                <li className="flex gap-3">
                  <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-zinc-950 text-[11px] font-semibold text-white">
                    1
                  </span>
                  <span>
                    Mantenha iFood e 99Food ligados como{" "}
                    <strong className="font-medium text-zinc-900">
                      captura de clientes novos
                    </strong>{" "}
                    — não desligue os apps.
                  </span>
                </li>
                <li className="flex gap-3">
                  <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-zinc-950 text-[11px] font-semibold text-white">
                    2
                  </span>
                  <span>
                    Coloque o{" "}
                    <strong className="font-medium text-zinc-900">cartãozinho</strong>{" "}
                    em toda sacola e o link do site na bio do Instagram/WhatsApp —
                    o cliente pede direto no seu canal.
                  </span>
                </li>
                <li className="flex gap-3">
                  <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-zinc-950 text-[11px] font-semibold text-white">
                    3
                  </span>
                  <span>
                    Nos meses 1–6, deixe a escada visível: cardápio a{" "}
                    <strong className="font-medium text-zinc-900">−17%</strong> vs
                    apps — você ainda fica com cerca de{" "}
                    <strong className="font-medium text-zinc-900">+10% líquido</strong>{" "}
                    (apps ~27% de comissão).
                  </span>
                </li>
                <li className="flex gap-3">
                  <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-zinc-950 text-[11px] font-semibold text-white">
                    4
                  </span>
                  <span>
                    Depois de 6 meses, suba para{" "}
                    <strong className="font-medium text-zinc-900">−10%</strong> ou{" "}
                    <strong className="font-medium text-zinc-900">−5%</strong> eterno —
                    margem líquida sobe para cerca de{" "}
                    <strong className="font-medium text-zinc-900">
                      +17% a +22%
                    </strong>
                    .
                  </span>
                </li>
              </ol>
              <p className="mt-5 rounded-xl bg-[#F5F5F7] px-4 py-3 text-[13px] leading-relaxed text-zinc-500">
                Dica: se a conversão cair, volte ao{" "}
                <strong className="font-medium text-zinc-800">−17%</strong>{" "}
                temporariamente. Aplique a escada em 1 clique no editor de Cardápio /
                Produtos.
              </p>
              <button
                type="button"
                onClick={() => openStudio("catalogo")}
                className={`mt-4 ${vt.btnGhost}`}
              >
                Abrir editor de preços
              </button>
            </section>

            <section className="space-y-4">
              <div>
                <h2 className={vt.sectionTitle}>Edição Completa · Cardápio / Serviços</h2>
                <p className={`mt-1 ${vt.subtitle}`}>
                  Disponível / Esgotado hoje em 1 clique por item · IA Vision nas fotos.
                </p>
              </div>
              <div className="grid grid-cols-1 items-stretch gap-4 min-[480px]:grid-cols-2">
                {ACTION_TILES.filter((t) => t.id === "catalogo" || t.id === "identidade").map(
                  (item) => {
                    const Icon = item.icon;
                    return (
                      <div
                        key={item.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => openStudio(item.tab)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            openStudio(item.tab);
                          }
                        }}
                        className={`${vt.card} flex h-full min-h-[5.5rem] cursor-pointer items-center justify-between gap-4 text-left transition hover:border-zinc-300 active:scale-[0.99]`}
                      >
                        <span className="rounded-2xl border border-zinc-200/70 bg-zinc-50/90 p-3 text-zinc-700 shadow-[0_1px_0_rgba(255,255,255,0.7)_inset] backdrop-blur-sm">
                          <Icon className="size-5" strokeWidth={1.5} aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5 text-[15px] font-semibold text-zinc-900">
                            {item.title}
                            {item.ajuda ? <AjudaTooltip texto={item.ajuda} /> : null}
                          </span>
                          <span className="mt-0.5 block text-[13px] text-zinc-500">
                            {item.desc}
                          </span>
                        </span>
                      </div>
                    );
                  },
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => openStudio("fotos")}
                  className={vt.btnGhost}
                >
                  <ImageIcon className="size-4" strokeWidth={1.5} aria-hidden />
                  Fotos &amp; logo
                </button>
                <button
                  type="button"
                  onClick={() => openStudio("visual")}
                  className={vt.btnDark}
                >
                  <Palette className="size-4" strokeWidth={1.5} aria-hidden />
                  Edição Completa · Visual (Logo, Banner, Paleta, Fundos 4K)
                </button>
              </div>
            </section>
          </div>
        ) : null}

        {dashTab === "pix" ? (
          <div className="space-y-6">
            {isLoja && content && site ? (
              <div className={vt.card}>
                <h3 className="flex items-center gap-2 text-[15px] font-semibold text-zinc-900">
                  <WalletCards className="size-4" strokeWidth={1.5} aria-hidden />
                  Receba pedidos no Pix (direto na sua conta)
                  <AjudaTooltip texto={AJUDA.chavePixCarteira} />
                </h3>
                <p className={`mt-1 ${vt.subtitle}`}>
                  Cadastre sua chave Pix. No checkout o cliente vê o QR Code
                  (BR Code / EMV) e pode copiar o código — 0% de comissão da
                  MYN. Sem chave, os pedidos seguem pelo WhatsApp.
                </p>
                <p
                  className={`mt-4 inline-flex w-full items-start gap-2 rounded-2xl border px-4 py-3 text-[13px] leading-relaxed backdrop-blur-sm ${
                    pixAtivo
                      ? "border-emerald-200/70 bg-emerald-50/90 text-emerald-800"
                      : "border-amber-200/70 bg-amber-50/90 text-amber-800"
                  }`}
                >
                  {pixAtivo ? (
                    <Check className="mt-0.5 size-3.5 shrink-0" strokeWidth={1.75} aria-hidden />
                  ) : null}
                  {pixAtivo
                    ? PIX_ATIVO_STATUS
                    : "Status: cadastre sua chave Pix para ativar o recebimento"}
                </p>

                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <label className="block text-[13px] font-medium text-zinc-700">
                    Tipo da chave
                    <select
                      value={pixTipo}
                      onChange={(e) =>
                        setPixTipo(e.target.value as PixTipoLoja | "")
                      }
                      className="mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-[14px] text-zinc-900"
                    >
                      <option value="">Selecione</option>
                      {PIX_TIPO_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-[13px] font-medium text-zinc-700">
                    Chave Pix
                    <input
                      type="text"
                      value={pixChave}
                      onChange={(e) => setPixChave(e.target.value)}
                      placeholder="CPF, e-mail, telefone ou aleatória"
                      className="mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-[14px] text-zinc-900"
                      autoComplete="off"
                    />
                  </label>
                  <label className="block text-[13px] font-medium text-zinc-700">
                    Nome do titular
                    <input
                      type="text"
                      value={pixTitularNome}
                      onChange={(e) => setPixTitularNome(e.target.value)}
                      placeholder="Como no extrato / banco"
                      className="mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-[14px] text-zinc-900"
                      maxLength={120}
                    />
                  </label>
                  <label className="block text-[13px] font-medium text-zinc-700">
                    Cidade
                    <input
                      type="text"
                      value={pixCidade}
                      onChange={(e) => setPixCidade(e.target.value)}
                      placeholder="Cidade do recebedor"
                      className="mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-[14px] text-zinc-900"
                      maxLength={60}
                    />
                  </label>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={pixSaving}
                    onClick={() => void savePixDireto()}
                    className={vt.btnDark}
                  >
                    {pixSaving ? (
                      <Loader2
                        className="size-4 animate-spin"
                        strokeWidth={1.5}
                        aria-hidden
                      />
                    ) : null}
                    {pixAtivo ? "Atualizar chave Pix" : "Salvar chave Pix"}
                  </button>
                  <button
                    type="button"
                    onClick={() => openStudio("textos")}
                    className={vt.btnGhost}
                  >
                    Editar dados do lojista no studio
                  </button>
                </div>
                {pixMsg ? (
                  <p className="mt-2 text-[12px] text-zinc-600">{pixMsg}</p>
                ) : null}

                {stripeConnectAvailable ? (
                  <div className="mt-4 space-y-3 border-t border-zinc-100 pt-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-[15px] font-semibold text-zinc-900">
                        Conexão Bancária · Stripe Connect Express (Brasil)
                      </h3>
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.04em] text-emerald-900">
                        <ShieldAlert className="size-3.5" strokeWidth={2} aria-hidden />
                        Segurança Bancária Internacional & Antifraude
                      </span>
                    </div>
                    <p className="text-[13px] font-medium leading-relaxed text-zinc-700">
                      A M Y N fica com{" "}
                      <strong className="font-semibold text-zinc-950">
                        0% de comissão
                      </strong>
                      . O repasse automático para sua conta bancária só ocorre
                      após a verificação segura da Stripe (PCI-DSS + 3D Secure).
                    </p>
                    {content.stripe_connect_enabled ? (
                      <StripeConnectVerifiedCard />
                    ) : (
                    <p
                      className={`rounded-2xl px-4 py-3 text-[13px] leading-relaxed ${
                        content.stripe_account_id
                          ? "bg-amber-50 text-amber-800"
                          : "bg-zinc-50 text-zinc-600"
                      }`}
                    >
                      {content.stripe_account_id
                        ? "Status: falta concluir a verificação bancária na Stripe. Recebimentos ainda não estão ativos."
                        : "Status: conecte a conta bancária (cartão / split Uber)"}
                    </p>
                    )}
                    {!content.stripe_connect_enabled ? (
                      <div className="rounded-2xl border-2 border-amber-500 bg-amber-50 p-4 text-zinc-950">
                        <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-amber-950">
                          ⚠️ AÇÃO OBRIGATÓRIA PARA RECEBER VENDAS
                        </p>
                        <p className="mt-2 text-[13px] font-medium leading-relaxed text-zinc-900">
                          {content.stripe_account_id
                            ? "Falta concluir a verificação bancária na Stripe. Enquanto os recebimentos não estiverem ativos, o cartão online fica aguardando e o cliente pode pagar pelo Pix Direto ou WhatsApp."
                            : "Conclua o onboarding Stripe para o valor das vendas cair automaticamente na sua conta. Checkout com certificação PCI-DSS e antifraude 3D Secure."}
                        </p>
                        <div className="mt-3">
                          <ConnectStripeButton
                            siteId={site.id}
                            email={content.lojista_email}
                            businessName={
                              content.lojista_razao_social || site.nome_empresa
                            }
                            cpfCnpj={content.lojista_cpf_cnpj}
                            alreadyLinked={Boolean(content.stripe_account_id)}
                            enabled={false}
                            urgent
                            onLinked={(accountId, enabled) => {
                              setSite((prev) => {
                                if (!prev) return prev;
                                const nextContent = withContentDefaults(
                                  {
                                    ...prev.conteudo_json,
                                    stripe_account_id: accountId,
                                    stripe_connect_enabled: enabled,
                                    asaas_wallet_id: "",
                                  },
                                  { cidade: prev.cidade, estilo: prev.estilo },
                                );
                                const next = {
                                  ...prev,
                                  conteudo_json: nextContent,
                                };
                                setSites((list) =>
                                  list.map((s) =>
                                    s.id === next.id ? next : s,
                                  ),
                                );
                                return next;
                              });
                            }}
                          />
                        </div>
                      </div>
                    ) : (
                      <ConnectStripeButton
                        siteId={site.id}
                        email={content.lojista_email}
                        businessName={
                          content.lojista_razao_social || site.nome_empresa
                        }
                        cpfCnpj={content.lojista_cpf_cnpj}
                        alreadyLinked={Boolean(content.stripe_account_id)}
                        enabled={Boolean(content.stripe_connect_enabled)}
                        onLinked={(accountId, enabled) => {
                          setSite((prev) => {
                            if (!prev) return prev;
                            const nextContent = withContentDefaults(
                              {
                                ...prev.conteudo_json,
                                stripe_account_id: accountId,
                                stripe_connect_enabled: enabled,
                                asaas_wallet_id: "",
                              },
                              { cidade: prev.cidade, estilo: prev.estilo },
                            );
                            const next = {
                              ...prev,
                              conteudo_json: nextContent,
                            };
                            setSites((list) =>
                              list.map((s) => (s.id === next.id ? next : s)),
                            );
                            return next;
                          });
                        }}
                      />
                    )}
                  </div>
                ) : null}
              </div>
            ) : (
              <div className={vt.card}>
                <p className="text-[14px] font-medium text-zinc-800">
                  Pix e Stripe Connect ficam disponíveis no modo Loja Completa.
                </p>
                <button
                  type="button"
                  onClick={() => openStudio("textos")}
                  className={`mt-3 ${vt.btnGhost}`}
                >
                  Abrir Conexão Bancária & Pix no studio
                </button>
              </div>
            )}

          </div>
        ) : null}

        {dashTab === "entrega" ? (
          <div className="space-y-6">
            <div className="flex flex-wrap gap-2">
              {ACTION_TILES.filter((t) => t.id === "local").map(
                (item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => openStudio(item.tab)}
                      className={vt.btnGhost}
                    >
                      <Icon className="size-4" strokeWidth={1.5} aria-hidden />
                      {item.title}
                    </button>
                  );
                },
              )}
              <button
                type="button"
                onClick={() => openStudio("textos")}
                className={vt.btnGhost}
              >
                <Clock3 className="size-4" strokeWidth={1.5} aria-hidden />
                Horários
              </button>
            </div>

            {isLoja ? (
              <UberDirectSettingsPanel
                siteId={site.id}
                content={content}
                storeName={site.nome_empresa}
                onSaved={(uber) => {
                  setSite((prev) => {
                    if (!prev) return prev;
                    const modeResolved:
                      | "uber_auto"
                      | "own_delivery"
                      | "both"
                      | null =
                      uber.delivery_mode === "uber_auto" ||
                      uber.delivery_mode === "own_delivery" ||
                      uber.delivery_mode === "both"
                        ? uber.delivery_mode
                        : null;
                    const nextContent = withContentDefaults(
                      {
                        ...prev.conteudo_json,
                        uber_direct_enabled: uber.uber_direct_enabled,
                        uber_direct_mode: uber.uber_direct_mode,
                        uber_pickup_address: uber.uber_pickup_address,
                        uber_pickup_phone: uber.uber_pickup_phone,
                        uber_pickup_name: uber.uber_pickup_name,
                        delivery_mode: modeResolved || "",
                        own_delivery_fee_type:
                          uber.own_delivery_fee_type || "fixed",
                        own_delivery_fixed_fee: uber.own_delivery_fixed_fee || 0,
                        own_delivery_estimated_minutes:
                          uber.own_delivery_estimated_minutes || 40,
                        own_delivery_enabled:
                          uber.own_delivery_enabled !== false,
                        pickup_enabled: uber.pickup_enabled !== false,
                        own_delivery_free_threshold:
                          uber.own_delivery_free_threshold || 6000,
                        own_delivery_eta_min: uber.own_delivery_eta_min || 30,
                        own_delivery_eta_max: uber.own_delivery_eta_max || 45,
                        lalamove_enabled: false,
                        lalamove_api_key: "",
                        lalamove_api_secret: "",
                        lalamove_market: "BR_SAO",
                        lalamove_configured: false,
                        uber_customer_id: "",
                        uber_client_id: "",
                        uber_client_secret: "",
                      },
                      { cidade: prev.cidade, estilo: prev.estilo },
                    );
                    const next: typeof prev = {
                      ...prev,
                      conteudo_json: nextContent,
                      uber_direct_enabled: uber.uber_direct_enabled,
                      uber_direct_mode: uber.uber_direct_mode,
                      uber_pickup_address: uber.uber_pickup_address,
                      uber_pickup_phone: uber.uber_pickup_phone,
                      uber_pickup_name: uber.uber_pickup_name,
                      delivery_mode: modeResolved,
                      own_delivery_fee_type:
                        uber.own_delivery_fee_type || "fixed",
                      own_delivery_fixed_fee: uber.own_delivery_fixed_fee || 0,
                      own_delivery_estimated_minutes:
                        uber.own_delivery_estimated_minutes || 40,
                      own_delivery_enabled: uber.own_delivery_enabled !== false,
                      pickup_enabled: uber.pickup_enabled !== false,
                      own_delivery_free_threshold:
                        uber.own_delivery_free_threshold || 6000,
                      own_delivery_eta_min: uber.own_delivery_eta_min || 30,
                      own_delivery_eta_max: uber.own_delivery_eta_max || 45,
                      lalamove_enabled: false,
                      lalamove_market: "BR_SAO",
                    };
                    setSites((list) =>
                      list.map((s) => (s.id === next.id ? next : s)),
                    );
                    return next;
                  });
                }}
              />
            ) : null}
          </div>
        ) : null}

        {dashTab === "marketing" ? (
          <div className="space-y-6">
            {site ? (
              <DesempenhoFaturamento
                siteId={site.id}
                sessions={content?.loja_aberta_sessoes || []}
                rolloverHour={content?.daily_rollover_hour || 0}
                rolloverSaving={rolloverSaving}
                onRolloverHourChange={(hour) => void saveRolloverHour(hour)}
                appointments={appointments.map((appt) => ({
                  status: appt.status,
                  total: appt.total,
                  createdAt: appt.createdAt,
                  dateIso: appt.dateIso || "",
                }))}
              />
            ) : null}
            <section className={vt.card}>
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-700">
                Lucro Salvo dos Apps (~{APP_FEE_PCT}%)
              </p>
              <p className="mt-2 text-[1.75rem] font-semibold tabular-nums text-zinc-950">
                {new Intl.NumberFormat("pt-BR", {
                  style: "currency",
                  currency: "BRL",
                }).format((orderStats.faturamentoMes || 0) * (APP_FEE_PCT / 100))}
              </p>
              <p className="mt-1 text-[13px] font-medium text-zinc-800">
                Estimativa do mês vs comissão típica dos Apps de Entrega
                Tradicionais.
              </p>
            </section>
            <section className="rounded-2xl border border-zinc-200/70 bg-zinc-50/80 px-5 py-4 shadow-[0_1px_0_rgba(255,255,255,0.7)_inset] backdrop-blur-sm sm:px-6">
              <p className="text-[12px] font-semibold tracking-[0.08em] text-zinc-500 uppercase">
                Sua loja no Google (SEO Grátis)
              </p>
              <p className="mt-1.5 text-[13px] leading-relaxed text-zinc-600">
                Sua loja aparecendo nas buscas do Google da sua cidade (Grátis) —
                nome, cidade, telefone e cardápio já vão automaticamente.
              </p>
              {isActive && isOwnedComBrDomain(current.dominio) ? (
                <div className="mt-3 border-t border-zinc-200/80 pt-3">
                  <p className="text-[12px] font-medium text-zinc-700">
                    Ferramenta do Google · domínio .com.br
                  </p>
                  <ol className="mt-2 list-decimal space-y-1 pl-4 text-[12px] leading-relaxed text-zinc-500">
                    <li>
                      Abra a{" "}
                      <a
                        href="https://search.google.com/search-console"
                        target="_blank"
                        rel="noreferrer"
                        className="underline underline-offset-2 hover:text-zinc-800"
                      >
                        ferramenta do Google
                      </a>{" "}
                      e adicione o site{" "}
                      <span className="font-mono text-zinc-700">
                        {current.dominio}
                      </span>
                      .
                    </li>
                    <li>Confirme a propriedade no Registro.br ou no site.</li>
                    <li>
                      Envie o mapa do site{" "}
                      <span className="font-mono text-zinc-700">/sitemap.xml</span>{" "}
                      do domínio da plataforma.
                    </li>
                  </ol>
                </div>
              ) : null}
            </section>

            {content && site ? (
              <div className={vt.card}>
                <h3 className="flex items-center gap-2 text-[15px] font-semibold text-zinc-900">
                  Marketing · Meta Pixel & Google Analytics (GA4)
                </h3>
                <p className={`mt-1 ${vt.subtitle}`}>
                  Opcional. Cole o Meta Pixel ID e/ou o GA4 Measurement ID da sua
                  conta. A vitrine dispara PageView, AddToCart, Purchase e Schedule
                  automaticamente.
                </p>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <label className="block text-[13px] font-medium text-zinc-700">
                    Meta Pixel ID
                    <input
                      type="text"
                      value={metaPixelId}
                      onChange={(e) => setMetaPixelId(e.target.value)}
                      placeholder="Ex.: 123456789012345"
                      className="mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-[14px] text-zinc-900"
                      autoComplete="off"
                      inputMode="numeric"
                    />
                  </label>
                  <label className="block text-[13px] font-medium text-zinc-700">
                    GA4 Measurement ID
                    <input
                      type="text"
                      value={ga4MeasurementId}
                      onChange={(e) => setGa4MeasurementId(e.target.value)}
                      placeholder="Ex.: G-XXXXXXXXXX"
                      className="mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-[14px] text-zinc-900"
                      autoComplete="off"
                    />
                  </label>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={marketingSaving}
                    onClick={() => void saveMarketingTracking()}
                    className={vt.btnDark}
                  >
                    {marketingSaving ? (
                      <Loader2
                        className="size-4 animate-spin"
                        strokeWidth={1.5}
                        aria-hidden
                      />
                    ) : null}
                    Salvar tracking
                  </button>
                </div>
                {marketingMsg ? (
                  <p className="mt-2 text-[12px] text-zinc-600">{marketingMsg}</p>
                ) : null}
              </div>
            ) : null}

                      </div>
        ) : null}

        {dashTab === "voz" && content && site ? (
          <GerenteVozGuide
            storeName={site.nome_empresa}
            city={site.cidade}
            sampleItemName={content.catalogo?.[0]?.nome}
            sampleItemPrice={Number(content.catalogo?.[0]?.preco) || 0}
          />
        ) : null}

        {dashTab === "assinatura" ? (
          <div className="space-y-6">
<section className={vt.card}>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className={`flex items-center gap-2 ${vt.sectionTitle}`}>
                    Assinatura &amp; Domínio
                    <AjudaTooltip texto={AJUDA.dominioComBr} />
                  </h2>
                  <p className="mt-3 flex items-center gap-2 text-sm text-zinc-600">
                    <CalendarClock className="size-4 text-zinc-400" strokeWidth={1.5} aria-hidden />
                    Próxima cobrança de R$ 70:{" "}
                    <strong className="font-medium tabular-nums text-zinc-900">
                      {formatDateBR(content.assinatura_proxima_cobranca)}
                    </strong>
                  </p>
                  <p className="mt-1 text-[13px] text-zinc-500">
                    Status:{" "}
                    {content.assinatura_status || (isActive ? "ativa" : "pendente")} ·
                    Domínio{" "}
                    {content.dominio_status || (isActive ? "ativo" : "pendente")} · SSL{" "}
                    <AjudaTooltip texto={AJUDA.sslSeguranca} />
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setPortalMsg(
                      "Portal de assinatura Stripe em breve. Por enquanto este botão é um stub.",
                    )
                  }
                  className={vt.btnGhost}
                >
                  Gerenciar / Cancelar
                </button>
              </div>
              {portalMsg && (
                <p className="mt-4 rounded-xl bg-[#F5F5F7] px-3 py-2 text-sm text-zinc-500">
                  {portalMsg}
                </p>
              )}
              <div className={`mt-6 ${vt.tableWrap}`}>
                <table className="min-w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-zinc-200 text-[12px] font-medium text-zinc-500">
                      <th className="px-4 py-3 text-left">Item</th>
                      <th className="px-4 py-3 text-right">Valor</th>
                      <th className="px-4 py-3 text-left">Status</th>
                    </tr>
                  </thead>
                  <tbody className="text-zinc-900">
                    <tr className="border-b border-zinc-100">
                      <td className="px-4 py-3.5 text-left">Plano mensal</td>
                      <td className="px-4 py-3.5 text-right tabular-nums">R$ 70,00</td>
                      <td className="px-4 py-3.5 text-left">{planLabel}</td>
                    </tr>
                    <tr className="border-b border-zinc-100">
                      <td className="px-4 py-3.5 text-left">Domínio .com.br</td>
                      <td className="px-4 py-3.5 text-right font-mono text-[13px]">
                        {publicLabel}
                      </td>
                      <td className="px-4 py-3.5 text-left">
                        {content.dominio_status || (isActive ? "ativo" : "pendente")}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-4 py-3.5 text-left">SSL</td>
                      <td className="px-4 py-3.5 text-right">Incluso</td>
                      <td className="px-4 py-3.5 text-left">
                        {isActive ? "ativo" : "na prévia"}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        ) : null}
      </main>
        </div>

        <nav
          aria-label="Menu inferior"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-zinc-200 bg-white/95 px-1 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1 backdrop-blur-xl lg:hidden"
        >
          <div className="mx-auto grid max-w-lg grid-cols-7 gap-0.5">
            {PAINEL_TABS.map((t) => {
              const Icon = t.icon;
              const active = dashTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setDashTab(t.id)}
                  className={`flex flex-col items-center gap-0.5 rounded-xl px-1 py-2 text-[9px] font-semibold opacity-100 ${
                    active ? "bg-zinc-950 text-white" : "text-zinc-950"
                  }`}
                >
                  <Icon className="size-4 shrink-0" strokeWidth={1.75} aria-hidden />
                  <span className="max-w-full truncate">{t.short}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      <div className="fixed inset-x-0 z-[45] px-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] lg:inset-x-auto lg:bottom-5 lg:right-6 lg:w-60 lg:px-0">
        <div className="mx-auto grid max-w-lg grid-cols-1 gap-2 lg:mx-0 lg:max-w-none">
          <LiveTalkButton size="panel" />
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-1">
          <button
            type="button"
            aria-label="Editar site: cores, textos e cardápio"
            onClick={() => {
              setGerenteOpen(false);
              setDrawerOpen(true);
            }}
            className="flex min-h-14 items-center gap-2 rounded-2xl border border-zinc-200 bg-white px-3 py-2 text-left shadow-[0_10px_30px_-16px_rgba(0,0,0,0.45)]"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-zinc-950 text-white">
              <Palette className="size-4" aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block text-[13px] font-semibold leading-tight text-zinc-950">
                Editar site
              </span>
              <span className="block text-[11px] leading-tight text-zinc-500">
                Cores e cardápio
              </span>
            </span>
          </button>
          <button
            type="button"
            aria-label={
              gerenteOpen
                ? "Fechar o gerente da loja"
                : "Falar com Gerente IA: vendas, Pix e WhatsApp"
            }
            onClick={() => {
              unlockBrowserAudio();
              setGerenteOpen((value) => !value);
            }}
            aria-expanded={gerenteOpen}
            className="flex min-h-14 items-center gap-2 rounded-2xl bg-zinc-950 px-3 py-2 text-left text-white shadow-[0_10px_30px_-16px_rgba(0,0,0,0.55)]"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white/10">
              <Volume2 className="size-4" aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block text-[13px] font-semibold leading-tight">
                {gerenteOpen ? "Fechar gerente" : "Falar com Gerente IA"}
              </span>
              <span className="block text-[11px] leading-tight text-white/70">
                Vendas e Pix
              </span>
            </span>
          </button>
          </div>
        </div>
      </div>
      <PersonalizarVisual
        site={site}
        content={content}
        initialTab={studioTab}
        hideLauncher
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        onChange={(partial) => {
          setSite((prev) => {
            if (!prev) return prev;
            const next = {
              ...prev,
              conteudo_json: withContentDefaults(
                { ...prev.conteudo_json, ...partial },
                { cidade: prev.cidade, estilo: prev.estilo },
              ),
            };
            setSites((list) =>
              list.map((s) => (s.id === next.id ? next : s)),
            );
            return next;
          });
        }}
        onSiteMetaChange={(patch) =>
          setSite((prev) => {
            if (!prev) return prev;
            const next = { ...prev, ...patch };
            setSites((list) =>
              list.map((s) => (s.id === next.id ? next : s)),
            );
            return next;
          })
        }
        onSaved={(next) => {
          setSite(next);
          setSites((list) => list.map((s) => (s.id === next.id ? next : s)));
          flashSaved();
        }}
      />
      <MerchantVoiceAssistant
        siteId={site.id}
        storeName={site.nome_empresa}
        open={gerenteOpen}
        onOpenChange={setGerenteOpen}
        hideLauncher
      />
    </>
  );
}
