"use client";

import { Loader2, Monitor, Smartphone } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { CheckoutModal } from "@/components/saas/CheckoutModal";
import { ClientAuthPanel } from "@/components/saas/ClientAuthPanel";
import { DomainAvailabilityField } from "@/components/saas/DomainAvailabilityField";
import { DomainTipoSelector } from "@/components/saas/DomainTipoSelector";
import { EconomiaAppsSimulator } from "@/components/saas/EconomiaAppsSimulator";
import { GeneratedSite } from "@/components/saas/GeneratedSite";
import { PersonalizarVisual } from "@/components/saas/PersonalizarVisual";
import { TestDriveEditor } from "@/components/saas/TestDriveEditor";
import { publishStorefrontSupportVisibility } from "@/components/SupportBotWidget";
import { vt } from "@/components/saas/VitrineShell";
import { PreviaStickyCtaBar } from "@/components/saas/PreviaStickyCtaBar";
import {
  formatBRLFromCentavos,
  isAfiliadoCodigoAtivo,
  normalizeAfiliadoCodigo,
  resolveAffiliateCustomPricing,
  resolveOfficialDirectPricing,
  tipoDominioToDomainType,
} from "@/lib/saas/afiliados";
import {
  inferTipoDominioFromFqdn,
  parseTipoDominio,
  resolveDominioFqdn,
  sanitizeDomainSlug,
  type TipoDominio,
} from "@/lib/saas/domain";
import { isStatusPrevia } from "@/lib/saas/previas";
import {
  claimSiteIfNeeded,
  ensureGoogleThenEdit,
  getBrowserAuthUser,
} from "@/lib/saas/google-edit-auth";
import { createSupabaseBrowserClient } from "@/lib/saas/supabase-browser";
import {
  withContentDefaults,
  type ConteudoSite,
  type SiteRecord,
} from "@/lib/saas/types";

export function PreviewClient({ initialSite }: { initialSite: SiteRecord }) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const [site, setSite] = useState(initialSite);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [stripeLoading, setStripeLoading] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [stripeError, setStripeError] = useState<string | null>(null);
  const [cancelNotice, setCancelNotice] = useState(false);
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [testDriveOpen, setTestDriveOpen] = useState(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [editAuthError, setEditAuthError] = useState<string | null>(null);
  const isEditing = useMemo(() => {
    const editar = String(search.get("editar") || "").trim().toLowerCase();
    return editar === "1" || editar === "true" || editar === "sim";
  }, [search]);
  const [editingDomain, setEditingDomain] = useState(false);
  const [domainDraft, setDomainDraft] = useState(
    sanitizeDomainSlug(initialSite.dominio),
  );
  const [tipoDominio, setTipoDominio] = useState<TipoDominio>(() => {
    const fromContent = parseTipoDominio(
      initialSite.conteudo_json?.tipo_dominio,
    );
    if (initialSite.conteudo_json?.tipo_dominio) return fromContent;
    return inferTipoDominioFromFqdn(initialSite.dominio);
  });
  const [domainOk, setDomainOk] = useState(true);
  const [savingDomain, setSavingDomain] = useState(false);
  const [domainError, setDomainError] = useState<string | null>(null);
  const [activationBanner, setActivationBanner] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState(false);
  const [userEmail, setUserEmail] = useState("");
  const [showSaveAccess, setShowSaveAccess] = useState(false);
  const [claimed, setClaimed] = useState(
    Boolean(initialSite.conteudo_json?.owner_id || initialSite.owner_id),
  );
  const [liveContent, setLiveContent] = useState<ConteudoSite>(() =>
    withContentDefaults(initialSite.conteudo_json, {
      cidade: initialSite.cidade,
      estilo: initialSite.estilo,
    }),
  );
  const isPending =
    site.status_pagamento === "pendente" ||
    site.status_pagamento === "cancelado" ||
    isStatusPrevia(site.status_pagamento);
  const stillPrevia =
    isStatusPrevia(site.status_pagamento) ||
    site.status_pagamento === "pendente" ||
    site.status_pagamento === "cancelado";
  const showEconomiaSimulator =
    site.status_pagamento !== "ativo" &&
    (liveContent.modoPrincipal === "loja" ||
      liveContent.tipoSite === "completo");
  const previaSlug =
    String(liveContent.previa_slug || site.conteudo_json?.previa_slug || "").trim() ||
    site.id;

  useEffect(() => {
    publishStorefrontSupportVisibility(site.status_pagamento === "ativo");
    return () => publishStorefrontSupportVisibility(false);
  }, [site.status_pagamento]);

  useEffect(() => {
    if (!saveToast) return;
    const t = window.setTimeout(() => setSaveToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [saveToast]);

  function buildEditReturnPath() {
    const params = new URLSearchParams(search.toString());
    params.set("editar", "1");
    params.delete("claim");
    params.delete("error");
    const qs = params.toString();
    return qs ? `${pathname}?${qs}` : `${pathname}?editar=1`;
  }

  function setEditingMode(next: boolean) {
    setTestDriveOpen(next);
    const params = new URLSearchParams(search.toString());
    if (next) params.set("editar", "1");
    else {
      params.delete("editar");
      params.delete("claim");
    }
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  async function openCustomizeWithGoogle() {
    if (authBusy) return;
    setAuthBusy(true);
    setEditAuthError(null);
    try {
      const result = await ensureGoogleThenEdit({
        returnPath: buildEditReturnPath(),
        siteId: site.id,
      });
      if (result.ready) {
        setClaimed(true);
        setEditingMode(true);
        setAuthBusy(false);
      }
    } catch (err) {
      setEditAuthError(
        err instanceof Error
          ? err.message
          : "Não foi possível abrir o login Google. Tente de novo.",
      );
      setAuthBusy(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const claimId = String(search.get("claim") || site.id || "").trim();
      const user = await getBrowserAuthUser();
      if (cancelled) return;

      if (user) {
        setAuthUser(true);
        setUserEmail(user.email || "");
      }

      if (isEditing && !user) {
        setAuthBusy(true);
        try {
          await ensureGoogleThenEdit({
            returnPath: buildEditReturnPath(),
            siteId: site.id,
          });
        } catch {
          if (!cancelled) setAuthBusy(false);
        }
        return;
      }

      if (user && claimId) {
        const ok = await claimSiteIfNeeded(claimId);
        if (cancelled) return;
        if (ok) setClaimed(true);
        if (search.get("claim")) {
          const params = new URLSearchParams(search.toString());
          params.delete("claim");
          const qs = params.toString();
          router.replace(qs ? `${pathname}?${qs}` : pathname, {
            scroll: false,
          });
        }
      }

      if (isEditing && user) {
        setTestDriveOpen(true);
        setAuthBusy(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEditing, site.id]);

  useEffect(() => {
    try {
      const supabase = createSupabaseBrowserClient();
      void supabase.auth.getSession().then(({ data }) => {
        setAuthUser(Boolean(data.session));
        setUserEmail(data.session?.user?.email || "");
      });
      const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
        setAuthUser(Boolean(session));
        setUserEmail(session?.user?.email || "");
      });
      return () => sub.subscription.unsubscribe();
    } catch {
      return undefined;
    }
  }, []);

  useEffect(() => {
    const flag = search.get("pagamento");
    if (flag === "cancelado") {
      setCancelNotice(true);
      return;
    }
    if (flag !== "sucesso") return;

    const sessionId = search.get("session_id") || "";
    let cancelled = false;

    async function confirmStripeSession() {
      setActivationBanner(
        "Pagamento recebido! Confirmando com o Stripe e ativando seu domínio…",
      );
      try {
        if (sessionId) {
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
            dominio?: string;
            codigo_acesso?: string;
            mensagem?: string;
          };
          if (!cancelled && res.ok && data.ok && data.paid) {
            setSite((prev) => ({
              ...prev,
              status_pagamento: data.status_pagamento || "ativo",
              dominio: data.dominio || prev.dominio,
              conteudo_json: withContentDefaults(
                {
                  ...prev.conteudo_json,
                  dominio_status: "ativo",
                  assinatura_status: "ativa",
                  codigo_acesso:
                    data.codigo_acesso || prev.conteudo_json.codigo_acesso,
                },
                { cidade: prev.cidade, estilo: prev.estilo },
              ),
            }));
            const base =
              data.mensagem ||
              `Seu domínio ${data.dominio || site.dominio} foi reservado e estará no ar em instantes!`;
            setActivationBanner(
              data.codigo_acesso
                ? `${base} Guarde seu acesso ao Painel: /painel • Código: ${data.codigo_acesso}`
                : base,
            );
            if (!authUser) setShowSaveAccess(true);
            router.refresh();
            return;
          }
          if (!cancelled) {
            setActivationBanner(
              data.error ||
                "Pagamento registrado — se o status ainda estiver pendente, aguarde alguns segundos ou atualize a página.",
            );
          }
        } else if (!cancelled) {
          setActivationBanner(
            "Pagamento recebido! Atualize em alguns segundos se o status ainda estiver pendente.",
          );
        }
      } catch {
        if (!cancelled) {
          setActivationBanner(
            "Pagamento recebido, mas a confirmação automática falhou. Atualize a página em instantes.",
          );
        }
      }
    }

    void confirmStripeSession();
    return () => {
      cancelled = true;
    };
  }, [search, authUser, router, site.dominio]);

  const refFromQuery = normalizeAfiliadoCodigo(
    search.get("ref") || search.get("afiliado") || "",
  );
  const refFromSite = normalizeAfiliadoCodigo(site.conteudo_json?.afiliado_ref);
  const afiliadoRefAtivo =
    (isAfiliadoCodigoAtivo(refFromQuery) && refFromQuery) ||
    (isAfiliadoCodigoAtivo(refFromSite) && refFromSite) ||
    "";
  const hasAfiliadoRef = isAfiliadoCodigoAtivo(afiliadoRefAtivo);
  const tipoDominioAtivo: TipoDominio =
    liveContent.tipo_dominio ||
    tipoDominio ||
    inferTipoDominioFromFqdn(site.dominio);
  const domainTypeForPricing =
    liveContent.domain_type || tipoDominioToDomainType(tipoDominioAtivo);
  // Direct lojista: lock tabela cheia R$300 / R$400. Partner path keeps adjustable implant.
  const affiliatePricing = hasAfiliadoRef
    ? resolveAffiliateCustomPricing({
        domainType: domainTypeForPricing,
        setupFee: liveContent.setup_fee,
      })
    : resolveOfficialDirectPricing({
        domainType: domainTypeForPricing,
      });
  const setupLabel = formatBRLFromCentavos(affiliatePricing.setupFeeCentavos);
  const monthlyLabel = formatBRLFromCentavos(affiliatePricing.monthlyCentavos);
  const partnerNote = hasAfiliadoRef ? " · Condição promocional do parceiro" : "";
  const priceBarLabel = `Hoje só a criação (${setupLabel}) · ${monthlyLabel}/mês após 30 dias · Google da sua cidade (Grátis) · 0% comissão${partnerNote}`;
  const ctaPriceLabel = `🚀 Publicar Loja Oficial (hoje ${setupLabel} · R$ 70/mês após 30 dias)`;

  async function startStripeCheckout() {
    if (!termsAccepted) {
      setStripeError(
        "Aceite os Termos de Uso e a Política de Privacidade para continuar.",
      );
      return;
    }
    setStripeLoading(true);
    setStripeError(null);
    setCancelNotice(false);
    try {
      const gate = await ensureGoogleThenEdit({
        returnPath:
          typeof window !== "undefined"
            ? `${window.location.pathname}${window.location.search}`
            : `/preview/${site.id}`,
        siteId: site.id,
      });
      if (!gate.ready) {
        setStripeLoading(false);
        return;
      }
      const email =
        userEmail ||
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
          afiliado_ref: afiliadoRefAtivo || undefined,
          domainType: affiliatePricing.domainType,
          setupFee: affiliatePricing.setupFee,
          tipo_dominio: affiliatePricing.tipoDominio,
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

  const content = useMemo(
    () =>
      withContentDefaults(liveContent, {
        cidade: site.cidade,
        estilo: site.estilo,
      }),
    [liveContent, site.cidade, site.estilo],
  );

  function patchContent(partial: Partial<ConteudoSite> | ConteudoSite) {
    setLiveContent((prev) =>
      withContentDefaults(
        { ...prev, ...partial },
        { cidade: site.cidade, estilo: site.estilo },
      ),
    );
  }

  function applySavedSite(next: SiteRecord) {
    setSite(next);
    setDomainDraft(sanitizeDomainSlug(next.dominio));
    setLiveContent(
      withContentDefaults(next.conteudo_json, {
        cidade: next.cidade,
        estilo: next.estilo,
      }),
    );
  }

  async function saveDomain() {
    const slugOk = sanitizeDomainSlug(domainDraft).length >= 2;
    if (!slugOk || (tipoDominio === "dominio_proprio" && !domainOk)) {
      setDomainError(
        tipoDominio === "subdominio_gratis"
          ? "Informe um slug válido para o endereço grátis."
          : "Escolha um domínio disponível antes de salvar.",
      );
      return;
    }
    setSavingDomain(true);
    setDomainError(null);
    try {
      const fqdn = resolveDominioFqdn(domainDraft, tipoDominio);
      const res = await fetch("/api/update-site", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: site.id,
          dominio: fqdn,
          conteudo_json: { tipo_dominio: tipoDominio },
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        site?: SiteRecord;
      };
      if (!res.ok || !data.site) {
        throw new Error(data.error || "Não foi possível atualizar o domínio.");
      }
      applySavedSite(data.site);
      setEditingDomain(false);
    } catch (err) {
      setDomainError(
        err instanceof Error ? err.message : "Erro ao salvar domínio.",
      );
    } finally {
      setSavingDomain(false);
    }
  }

  return (
    <>
      {isPending ? (
        <PreviaStickyCtaBar
          priceBarLabel={priceBarLabel}
          publishLabel={ctaPriceLabel}
          publishing={stripeLoading}
          showCustomize={stillPrevia}
          editLabel={
            authBusy
              ? "Abrindo Google…"
              : "✏️ Personalizar Minha Loja Agora"
          }
          onCustomize={() => void openCustomizeWithGoogle()}
          onPublish={() => void startStripeCheckout()}
          accent="#047857"
          requireTerms
          termsAccepted={termsAccepted}
          onTermsAcceptedChange={setTermsAccepted}
          leading={
            <span className="hidden shrink-0 text-[11px] font-medium text-zinc-500 sm:inline">
              {site.dominio}
            </span>
          }
        />
      ) : null}

      <div className="border-b border-zinc-200/70 bg-white/80 text-zinc-900 backdrop-blur-xl">
        <div
          className={`${vt.container} flex min-h-12 flex-wrap items-center justify-between gap-2 py-2`}
        >
          <p className="text-sm text-zinc-500">
            {isPending ? (
              <>
                Prévia ·{" "}
                <span className="font-semibold text-zinc-800">
                  {site.dominio}
                </span>
              </>
            ) : (
              <>
                Publicado ·{" "}
                <span className="font-semibold text-emerald-700">
                  {site.dominio}
                </span>
              </>
            )}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <div
              className="inline-flex rounded-full border border-black/[0.08] bg-[#F5F5F7]/95 p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] backdrop-blur-xl"
              role="group"
              aria-label="Prévia do dispositivo"
            >
              <button
                type="button"
                onClick={() => setDevice("mobile")}
                className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold tracking-tight transition ${
                  device === "mobile"
                    ? "bg-white text-[#1D1D1F] shadow-[0_1px_3px_rgba(0,0,0,0.12)]"
                    : "text-[#6E6E73] hover:text-[#1D1D1F]"
                }`}
                aria-pressed={device === "mobile"}
              >
                <Smartphone className="size-3.5" aria-hidden />
                Celular
              </button>
              <button
                type="button"
                onClick={() => setDevice("desktop")}
                className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold tracking-tight transition ${
                  device === "desktop"
                    ? "bg-white text-[#1D1D1F] shadow-[0_1px_3px_rgba(0,0,0,0.12)]"
                    : "text-[#6E6E73] hover:text-[#1D1D1F]"
                }`}
                aria-pressed={device === "desktop"}
              >
                <Monitor className="size-3.5" aria-hidden />
                Computador
              </button>
            </div>
            {isPending && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setEditingDomain((v) => !v);
                    setDomainDraft(sanitizeDomainSlug(site.dominio));
                    setDomainError(null);
                  }}
                  className="inline-flex h-9 items-center rounded-2xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 shadow-sm"
                >
                  {editingDomain ? "Fechar endereço" : "Trocar endereço"}
                </button>
                <button
                  type="button"
                  onClick={() => setCheckoutOpen(true)}
                  className="inline-flex h-9 items-center rounded-2xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-500 shadow-sm"
                  title="Somente para testes locais sem Stripe"
                >
                  Simular
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {showEconomiaSimulator && <EconomiaAppsSimulator />}

      <div className="pb-16">
      {cancelNotice && (
        <div className={`${vt.container} py-3`}>
          <p className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
            Pagamento cancelado — tudo bem. Seu site continua em prévia. Quando
            quiser, clique em ativar de novo.
          </p>
        </div>
      )}

      {(stripeError || editAuthError) && (
        <div className={`${vt.container} py-3`}>
          <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {editAuthError || stripeError}
          </p>
        </div>
      )}

      {editingDomain && isPending && (
        <div className={`${vt.container} py-4`}>
          <div className="mx-auto max-w-xl rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-8">
            <DomainTipoSelector
              value={tipoDominio}
              disabled={savingDomain}
              onChange={(tipo) => {
                setTipoDominio(tipo);
                setDomainOk(tipo === "subdominio_gratis");
                patchContent({ tipo_dominio: tipo });
              }}
            />
            <div className="mt-4">
              <DomainAvailabilityField
                label="Alterar endereço antes do pagamento"
                value={domainDraft}
                disabled={savingDomain}
                tipoDominio={tipoDominio}
                excludeSiteId={site.id}
                onChange={(slug) => {
                  setDomainDraft(slug);
                  setDomainOk(false);
                }}
                onStatusChange={(status) => {
                  setDomainOk(status.disponivel === true);
                }}
              />
            </div>
            {domainError && (
              <p className="mt-2 text-sm text-red-600">{domainError}</p>
            )}
            <button
              type="button"
              disabled={
                savingDomain ||
                !sanitizeDomainSlug(domainDraft) ||
                !domainOk
              }
              onClick={() => void saveDomain()}
              className="mt-3 inline-flex h-11 items-center gap-2 rounded-2xl bg-slate-900 px-4 text-sm font-semibold text-white disabled:opacity-60"
            >
              {savingDomain ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                  Salvando…
                </>
              ) : (
                "Salvar endereço"
              )}
            </button>
          </div>
        </div>
      )}

      {activationBanner && (
        <div className={`${vt.container} py-3`}>
          <p className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
            {activationBanner}
          </p>
        </div>
      )}

      {(showSaveAccess || (!authUser && !claimed)) && (
        <div className={`${vt.container} py-4`}>
          <div
            className="mx-auto max-w-lg overflow-hidden rounded-3xl border border-slate-200/80 shadow-lg"
            style={{
              background:
                "radial-gradient(700px 280px at 0% 0%, rgba(16,185,129,0.18), transparent 55%), linear-gradient(160deg, #0B1F3A 0%, #0c2744 55%, #0a2a28 100%)",
            }}
          >
            <div className="p-1">
              <ClientAuthPanel
                siteId={site.id}
                variant="cliente"
                showModeSwitch
                initialMode="criar"
                nextPath={`/painel/gerenciar?claim=${site.id}`}
                title="Salve seu projeto e crie seu acesso ao Painel"
                subtitle="Google, e-mail + senha ou OTP — vincule este site à sua conta."
                onAuthenticated={async () => {
                  await fetch("/api/painel/claim-site", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ siteId: site.id }),
                  });
                  setClaimed(true);
                  setShowSaveAccess(false);
                  setAuthUser(true);
                  setActivationBanner(
                    (prev) =>
                      `${prev ? `${prev} · ` : ""}Projeto salvo na sua Área do Cliente (/painel).`,
                  );
                }}
              />
            </div>
          </div>
        </div>
      )}

      <div
        className={`mx-auto transition-all duration-300 ${
          device === "mobile"
            ? "w-full max-w-[390px] px-3 py-4 sm:py-6"
            : "w-full"
        }`}
      >
        <div
          className={
            device === "mobile"
              ? "overflow-hidden rounded-[2rem] border border-black/[0.08] bg-white shadow-[0_18px_50px_-28px_rgba(0,0,0,0.35)] ring-1 ring-black/[0.04]"
              : "w-full"
          }
        >
          {device === "mobile" ? (
            <div className="flex items-center justify-center bg-[#F5F5F7] py-2.5">
              <span className="h-1.5 w-20 rounded-full bg-[#1D1D1F]/90" />
            </div>
          ) : null}
          <GeneratedSite
            site={{ ...site, conteudo_json: content }}
            device={device}
            contentOverride={content}
            ownerMode={drawerOpen}
            onContentChange={patchContent}
          />
        </div>
      </div>
      </div>

      <PersonalizarVisual
        site={site}
        content={content}
        onChange={(partial) => patchContent(partial)}
        onSiteMetaChange={(patch) =>
          setSite((prev) => ({ ...prev, ...patch }))
        }
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        onSaved={applySavedSite}
      />

      <TestDriveEditor
        site={site}
        slug={previaSlug}
        open={testDriveOpen || isEditing}
        fullPanel={isEditing || testDriveOpen}
        onOpenChange={setEditingMode}
        onLiveChange={(patch) => {
          setSite((prev) => {
            const nextContent = withContentDefaults(
              {
                ...(prev.conteudo_json as object),
                ...patch.content,
              },
              { cidade: prev.cidade, estilo: prev.estilo },
            );
            const hero = String(nextContent.hero_photo_url || "").trim();
            let imagens = Array.isArray(prev.imagens_urls)
              ? [...prev.imagens_urls]
              : [];
            if (hero) {
              if (imagens.length === 0) imagens = [hero];
              else if (imagens.length === 1) imagens = [imagens[0], hero];
              else imagens = [imagens[0], hero, ...imagens.slice(2)];
            }
            return {
              ...prev,
              ...patch.site,
              imagens_urls: imagens,
              conteudo_json: nextContent,
            };
          });
          if (patch.content) {
            setLiveContent((prev) =>
              withContentDefaults(
                { ...prev, ...patch.content },
                { cidade: site.cidade, estilo: site.estilo },
              ),
            );
          }
        }}
        onSaved={(next) => {
          applySavedSite(next);
          setSaveToast("✓ Alterações salvas na sua prévia");
        }}
      />

      {saveToast ? (
        <div className="pointer-events-none fixed inset-x-0 top-4 z-[70] flex justify-center px-4">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-[13px] font-semibold text-emerald-900 shadow-lg">
            {saveToast}
          </div>
        </div>
      ) : null}

      <CheckoutModal
        open={checkoutOpen}
        siteId={site.id}
        dominio={site.dominio}
        ativacaoLabel={setupLabel}
        ativacaoDetalhe={`${monthlyLabel}/mês após 30 dias${partnerNote}`}
        onClose={() => setCheckoutOpen(false)}
        onPublished={(payload) => {
          const code = payload?.codigo_acesso;
          setSite((prev) => ({
            ...prev,
            status_pagamento: "ativo",
            dominio: payload?.dominio || prev.dominio,
            conteudo_json: withContentDefaults(
              {
                ...prev.conteudo_json,
                dominio_status:
                  (payload?.dominio_status as ConteudoSite["dominio_status"]) ||
                  "ativo",
                codigo_acesso: code || prev.conteudo_json.codigo_acesso,
                assinatura_status: "ativa",
              },
              { cidade: prev.cidade, estilo: prev.estilo },
            ),
          }));
          const base =
            payload?.mensagem ||
            `Seu domínio ${payload?.dominio || site.dominio} foi reservado e estará no ar em instantes!`;
          setActivationBanner(
            code
              ? `${base} Guarde seu acesso ao Painel de Edição: /painel • Código: ${code}`
              : base,
          );
          if (!authUser) setShowSaveAccess(true);
          setCheckoutOpen(false);
        }}
      />
    </>
  );
}
