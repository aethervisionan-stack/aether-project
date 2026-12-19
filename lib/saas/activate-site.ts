import {
  generateAccessCode,
  nextChargeDateISO,
} from "@/lib/saas/access-code";
import {
  COMISSAO_AFILIADO_CENTAVOS,
  COMISSAO_GARANTIA_DIAS,
  COMISSAO_SUBDOMINIO_PISO_CENTAVOS,
  aplicarTaxaStripeCentavos,
  availableAtFromCreatedAt,
  isAfiliadoCodigoAtivo,
  normalizeAfiliadoCodigo,
} from "@/lib/saas/afiliados";
// Sub-affiliate 10% bonus is credited on Stripe invoice.paid via
// creditSubAffiliateBonus (partner_commissions.commission_type =
// sub_affiliate_bonus) — not as a fixed R$15 on site activation.
import {
  inferTipoDominioFromFqdn,
  parseTipoDominio,
  resolveDominioFqdn,
  sanitizeDomainSlug,
  storefrontSlugFromDominio,
  type TipoDominio,
} from "@/lib/saas/domain";
import { provisionarDominioEApontarDNS } from "@/lib/saas/provision-domain";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { withContentDefaults, type ConteudoSite } from "@/lib/saas/types";

/** Mark site ativo after successful Stripe payment and provision domain. */
export async function activateSiteAfterPayment(opts: {
  siteId: string;
  dominio?: string;
  afiliado_ref?: string;
  comissao_centavos?: number;
  tipo_dominio?: TipoDominio;
  owner_id?: string;
  owner_email?: string;
}) {
  const siteId = opts.siteId.trim();
  if (!siteId) throw new Error("siteId ausente.");

  const supabase = getSupabaseAdmin();
  const { data: existing, error: fetchError } = await supabase
    .from("sites")
    .select("id, dominio, cidade, estilo, conteudo_json, status_pagamento")
    .eq("id", siteId)
    .single();

  if (fetchError || !existing) {
    throw new Error(fetchError?.message || "Site não encontrado.");
  }

  const prevSeed = withContentDefaults(
    existing.conteudo_json as Partial<ConteudoSite>,
    { cidade: existing.cidade, estilo: existing.estilo },
  );
  const tipoDominio: TipoDominio = parseTipoDominio(
    opts.tipo_dominio ||
      prevSeed.tipo_dominio ||
      inferTipoDominioFromFqdn(String(opts.dominio || existing.dominio || "")),
  );
  const dominio =
    resolveDominioFqdn(
      sanitizeDomainSlug(opts.dominio || existing.dominio || "") ||
        String(opts.dominio || existing.dominio || ""),
      tipoDominio,
    ) || String(existing.dominio || "");

  const provision =
    tipoDominio === "subdominio_gratis"
      ? {
          ok: true,
          dominio,
          dominio_status: "ativo" as const,
          mensagem: `Endereço grátis ${dominio} ativo com SSL da plataforma.`,
          site: null as null,
        }
      : await provisionarDominioEApontarDNS(siteId, dominio);
  const prev = withContentDefaults(
    (provision.site?.conteudo_json ||
      existing.conteudo_json) as Partial<ConteudoSite>,
    { cidade: existing.cidade, estilo: existing.estilo },
  );
  const codigo_acesso = prev.codigo_acesso || generateAccessCode();
  const ownerIdEarly = String(opts.owner_id || prev.owner_id || "").trim();
  const ownerEmailEarly = String(opts.owner_email || prev.owner_email || "")
    .trim()
    .toLowerCase();
  const { safeAffiliateRefForBuyer } = await import(
    "@/lib/saas/afiliados-server"
  );
  const afiliadoRef = await safeAffiliateRefForBuyer({
    codigo: opts.afiliado_ref || prev.afiliado_ref || "",
    userId: ownerIdEarly,
    email: ownerEmailEarly,
    documento: String(
      (prev as { lojista_cpf_cnpj?: string }).lojista_cpf_cnpj || "",
    ),
  });
  const afiliadoAtivo = isAfiliadoCodigoAtivo(afiliadoRef);
  const comissaoFallback =
    tipoDominio === "subdominio_gratis"
      ? COMISSAO_SUBDOMINIO_PISO_CENTAVOS
      : COMISSAO_AFILIADO_CENTAVOS;
  // Explicit 0 is valid (free R$0 / paid floor R$50 → setup profit 0).
  // Only fall back to legacy piso when the caller omitted the amount.
  const comissaoCentavos = (() => {
    if (!afiliadoAtivo) return 0;
    if (
      opts.comissao_centavos !== undefined &&
      opts.comissao_centavos !== null &&
      Number.isFinite(Number(opts.comissao_centavos))
    ) {
      return Math.max(0, Math.round(Number(opts.comissao_centavos)));
    }
    const prevCents = Number(prev.comissao_afiliado_centavos);
    if (Number.isFinite(prevCents) && prevCents >= 0) {
      return Math.round(prevCents);
    }
    return comissaoFallback;
  })();
  const priorComissao = prev.comissao_status;
  const alreadyNetted = Number(prev.comissao_taxa_stripe_centavos) > 0;
  const priced = alreadyNetted
    ? {
        bruto: Number(prev.comissao_bruta_centavos) || comissaoCentavos,
        taxa: Number(prev.comissao_taxa_stripe_centavos) || 0,
        liquido: comissaoCentavos,
      }
    : aplicarTaxaStripeCentavos(comissaoCentavos);
  const netCentavos = afiliadoAtivo ? priced.liquido : 0;
  const disponivelEm =
    String(prev.comissao_disponivel_em || "").trim() ||
    availableAtFromCreatedAt(new Date(), COMISSAO_GARANTIA_DIAS).toISOString();
  const comissao_status = afiliadoAtivo
    ? priorComissao === "pago" || priorComissao === "solicitado"
      ? priorComissao
      : ("em_liberacao" as const)
    : prev.comissao_status;
  const ownerId = String(opts.owner_id || prev.owner_id || "").trim();
  const ownerEmail = String(opts.owner_email || prev.owner_email || "")
    .trim()
    .toLowerCase();

  const conteudo = withContentDefaults(
    {
      ...prev,
      // Paid activation: leave prévia mode permanently.
      is_previa: false,
      tipo_dominio: tipoDominio,
      dominio_status: provision.dominio_status,
      codigo_acesso,
      assinatura_status: "ativa",
      assinatura_proxima_cobranca:
        prev.assinatura_proxima_cobranca || nextChargeDateISO(),
      ...(afiliadoAtivo
        ? {
            afiliado_ref: afiliadoRef,
            comissao_afiliado_centavos: netCentavos,
            comissao_bruta_centavos: priced.bruto,
            comissao_taxa_stripe_centavos: priced.taxa,
            comissao_disponivel_em: disponivelEm,
            comissao_status,
          }
        : {}),
      ...(ownerId ? { owner_id: ownerId, owner_email: ownerEmail } : {}),
    },
    { cidade: existing.cidade, estilo: existing.estilo },
  );

  const publicSlug =
    storefrontSlugFromDominio(provision.dominio) ||
    sanitizeDomainSlug(dominio);
  const baseUpdate = {
    status_pagamento: "ativo" as const,
    dominio: provision.dominio,
    conteudo_json: conteudo,
    ...(publicSlug ? { slug: publicSlug } : {}),
    ...(ownerId ? { owner_id: ownerId } : {}),
  };

  let { data, error } = await supabase
    .from("sites")
    .update(baseUpdate)
    .eq("id", siteId)
    .select("id, status_pagamento, dominio, conteudo_json")
    .single();

  if (error && publicSlug && /slug|column/i.test(error.message || "")) {
    const { slug: _slug, ...withoutSlug } = baseUpdate;
    void _slug;
    ({ data, error } = await supabase
      .from("sites")
      .update(withoutSlug)
      .eq("id", siteId)
      .select("id, status_pagamento, dominio, conteudo_json")
      .single());
  }

  if (error || !data) {
    throw new Error(error?.message || "Falha ao ativar o site.");
  }

  return {
    site: data,
    codigo_acesso,
    dominio: provision.dominio,
    mensagem: provision.mensagem,
  };
}

export async function cancelSiteSubscription(siteId: string) {
  const supabase = getSupabaseAdmin();
  const { data: existing } = await supabase
    .from("sites")
    .select("id, cidade, estilo, conteudo_json")
    .eq("id", siteId)
    .maybeSingle();

  if (!existing) throw new Error("Site não encontrado.");

  const conteudo = withContentDefaults(
    {
      ...(existing.conteudo_json as Partial<ConteudoSite>),
      assinatura_status: "cancelada",
    },
    { cidade: existing.cidade, estilo: existing.estilo },
  );

  const { data, error } = await supabase
    .from("sites")
    .update({
      status_pagamento: "cancelado",
      conteudo_json: conteudo,
    })
    .eq("id", siteId)
    .select("id, status_pagamento")
    .single();

  if (error || !data) {
    throw new Error(error?.message || "Falha ao cancelar assinatura.");
  }
  return data;
}
