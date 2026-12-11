import {
  affiliateMonthlyProfitCentavos,
  normalizeAfiliadoCodigo,
  pricingForAfiliadoRef,
  resolveAffiliateCustomPricing,
} from "@/lib/saas/afiliados";
import {
  ensureAfiliadoForUser,
  resolveComissaoDinamicaParaRef,
} from "@/lib/saas/afiliados-server";
import {
  parseTipoDominio,
  resolveDominioFqdn,
  sanitizeDomainSlug,
  type TipoDominio,
} from "@/lib/saas/domain";
import {
  buildPreviaConteudo,
  getNichoPrevia,
  isStatusPrevia,
  makePreviaSlug,
  parseNichoPreviaId,
  STATUS_PREVIA,
  type NichoPreviaId,
} from "@/lib/saas/previas";
import { isPaletaPreset, type PaletaPreset } from "@/lib/saas/personalization";
import {
  isReservedSensitiveSlug,
  reservedSlugErrorMessage,
} from "@/lib/slug-guard";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import {
  normalizeHex,
  withContentDefaults,
  type ConteudoSite,
  type SiteRecord,
} from "@/lib/saas/types";

export type PreviaListItem = {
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
  /** Low Ticket: free subdomain vs paid .com.br */
  domain_type: "free" | "paid";
  /** One-time implantação in reais (free ≥0, paid ≥50) */
  setup_fee: number;
  /** Alias in centavos for clients that prefer integers */
  setup_fee_centavos: number;
};

function isMissingRelation(err: { message?: string; code?: string } | null) {
  if (!err) return false;
  const msg = String(err.message || "").toLowerCase();
  return (
    err.code === "42P01" ||
    err.code === "PGRST205" ||
    msg.includes("does not exist") ||
    msg.includes("could not find the table") ||
    msg.includes("schema cache")
  );
}

export async function createPreviaRapida(opts: {
  userId: string;
  email?: string;
  nomeEmpresa: string;
  nichoId: NichoPreviaId | string;
  corPrimaria?: string;
  corSecundaria?: string;
  paletaPreset?: string;
  whatsapp?: string;
  cidade?: string;
  catalogoOverride?: {
    nome: string;
    preco: number;
    categoria?: string;
    descricao?: string;
    photoUrl?: string;
    imagemUrl?: string;
  }[];
  /** Optional scraped/store banner used as hero + OG image. */
  heroPhotoUrl?: string;
  domainType?: "free" | "paid" | string;
  domain_type?: "free" | "paid" | string;
  setupFee?: number | string;
  setup_fee?: number | string;
  /** @deprecated ignored — monthly locked at 70 */
  customMonthlyPrice?: number | string;
  custom_monthly_price?: number | string;
}): Promise<{
  previa: PreviaListItem;
  siteId: string;
}> {
  const nomeEmpresa = String(opts.nomeEmpresa || "").trim();
  if (!nomeEmpresa) {
    throw new Error("Informe o nome do negócio.");
  }
  if (isReservedSensitiveSlug(nomeEmpresa)) {
    throw new Error(reservedSlugErrorMessage(nomeEmpresa));
  }

  const { afiliado, tableReady } = await ensureAfiliadoForUser({
    userId: opts.userId,
    email: opts.email,
  });
  const afiliadoRef = normalizeAfiliadoCodigo(afiliado.codigo);
  if (!afiliadoRef) {
    throw new Error("Código de parceiro inválido.");
  }

  const pricing = resolveAffiliateCustomPricing({
    domainType: opts.domainType || opts.domain_type || "free",
    setupFee: opts.setupFee ?? opts.setup_fee,
  });
  const comissaoCentavos =
    affiliateMonthlyProfitCentavos() ||
    (await resolveComissaoDinamicaParaRef(afiliadoRef)) ||
    2_000;
  const nichoId = parseNichoPreviaId(opts.nichoId);
  const previaSlug = makePreviaSlug(nomeEmpresa);
  const paletaPreset: PaletaPreset | undefined = isPaletaPreset(opts.paletaPreset)
    ? (opts.paletaPreset as PaletaPreset)
    : undefined;

  const built = buildPreviaConteudo({
    nomeEmpresa,
    nichoId,
    corPrimaria: opts.corPrimaria
      ? normalizeHex(opts.corPrimaria, "#DC2626")
      : undefined,
    corSecundaria: opts.corSecundaria
      ? normalizeHex(opts.corSecundaria, "#18181B")
      : undefined,
    paletaPreset,
    whatsapp: opts.whatsapp,
    cidade: opts.cidade,
    afiliadoRef,
    afiliadoId: afiliado.id,
    comissaoCentavos,
    previaSlug,
    domainType: pricing.domainType,
    setupFee: pricing.setupFee,
    customMonthlyPrice: pricing.customMonthlyPrice,
    firstMonthPrice: pricing.firstMonthPrice,
    affiliateSetupProfit: pricing.affiliateSetupProfit,
    catalogoOverride: opts.catalogoOverride,
    heroPhotoUrl: opts.heroPhotoUrl,
  });

  // Prefer subdomain FQDN when domain_type=free
  const dominio =
    pricing.domainType === "free"
      ? resolveDominioFqdn(
          sanitizeDomainSlug(nomeEmpresa) || "loja",
          "subdominio_gratis",
        )
      : built.dominio;

  const supabase = getSupabaseAdmin();
  // imagens_urls[0] = thematic/demo logo · [1+] = 4K banner + catalog photos
  const imagensUrls = [
    built.logoUrl,
    built.heroUrl,
    ...built.itemPhotoUrls.filter(Boolean),
  ].filter((url, index, arr) => url && arr.indexOf(url) === index);

  const conteudoWithPricing = {
    ...built.conteudo,
    domain_type: pricing.domainType,
    setup_fee: pricing.setupFee,
    custom_monthly_price: pricing.customMonthlyPrice,
    first_month_price: pricing.firstMonthPrice,
    affiliate_setup_profit: pricing.affiliateSetupProfit,
    tipo_dominio: pricing.tipoDominio,
    comissao_afiliado_centavos: comissaoCentavos,
  };

  const baseInsert: Record<string, unknown> = {
    nome_empresa: nomeEmpresa,
    dominio,
    whatsapp: built.whatsapp || "5500000000000",
    cidade: built.cidade || "A definir",
    estilo: built.estilo,
    conteudo_json: conteudoWithPricing,
    imagens_urls: imagensUrls,
    status_pagamento: STATUS_PREVIA,
    domain_type: pricing.domainType,
    setup_fee: pricing.setupFee,
    custom_monthly_price: pricing.customMonthlyPrice,
    first_month_price: pricing.firstMonthPrice,
    delivery_mode: "both",
    own_delivery_fee_type: "fixed",
    own_delivery_fixed_fee: 899,
    own_delivery_estimated_minutes: 40,
    uber_direct_enabled: true,
    uber_direct_mode: "demo",
    uber_pickup_name: nomeEmpresa,
    uber_pickup_address: built.cidade || null,
    uber_pickup_phone: "+5511999999999",
  };

  // Soft affiliate (no table) still gets preview rows; affiliateId stays in JSON.
  void tableReady;

  let { data, error } = await supabase
    .from("sites")
    .insert(baseInsert)
    .select(
      "id, nome_empresa, dominio, whatsapp, cidade, estilo, conteudo_json, status_pagamento, created_at",
    )
    .single();

  if (error) {
    const msg = String(error.message || "").toLowerCase();
    const missingPricingCols =
      msg.includes("domain_type") ||
      msg.includes("setup_fee") ||
      msg.includes("custom_monthly_price") ||
      msg.includes("first_month_price") ||
      msg.includes("schema cache") ||
      msg.includes("column");
    if (missingPricingCols) {
      const {
        domain_type: _dt,
        setup_fee: _sf,
        custom_monthly_price: _cm,
        first_month_price: _fm,
        uber_direct_enabled: _ue,
        uber_direct_mode: _um,
        uber_pickup_name: _upn,
        uber_pickup_address: _upa,
        uber_pickup_phone: _upp,
        delivery_mode: _dm,
        own_delivery_fee_type: _oft,
        own_delivery_fixed_fee: _off,
        own_delivery_estimated_minutes: _oem,
        ...withoutCols
      } = baseInsert;
      void _dt;
      void _sf;
      void _cm;
      void _fm;
      void _ue;
      void _um;
      void _upn;
      void _upp;
      void _dm;
      void _oft;
      void _off;
      void _oem;
      void _upa;
      const retry = await supabase
        .from("sites")
        .insert(withoutCols)
        .select(
          "id, nome_empresa, dominio, whatsapp, cidade, estilo, conteudo_json, status_pagamento, created_at",
        )
        .single();
      data = retry.data;
      error = retry.error;
    }
  }

  if (error || !data?.id) {
    if (isMissingRelation(error)) {
      throw new Error(
        "Tabela public.sites indisponível. Confira o Supabase do projeto.",
      );
    }
    throw new Error(error?.message || "Falha ao salvar a prévia.");
  }

  return {
    siteId: String(data.id),
    previa: toPreviaListItem(data as SiteRow, afiliadoRef),
  };
}

type SiteRow = {
  id: string;
  nome_empresa: string;
  dominio?: string;
  whatsapp?: string;
  cidade?: string;
  estilo?: string;
  conteudo_json: unknown;
  status_pagamento?: string;
  created_at?: string;
  imagens_urls?: string[] | null;
};

function toPreviaListItem(row: SiteRow, fallbackRef: string): PreviaListItem {
  const c = withContentDefaults(row.conteudo_json as Partial<import("@/lib/saas/types").ConteudoSite>, {
    cidade: row.cidade,
    estilo: row.estilo as import("@/lib/saas/types").EstiloSite | undefined,
  });
  const raw = (row.conteudo_json || {}) as Record<string, unknown>;
  const slug =
    String(raw.previa_slug || c.previa_slug || "").trim() ||
    String(row.id).slice(0, 8);
  const ref =
    normalizeAfiliadoCodigo(c.afiliado_ref) ||
    normalizeAfiliadoCodigo(fallbackRef);
  const nicho = String(raw.nicho || c.nicho || "restaurante");
  const nichoMeta = getNichoPrevia(nicho);
  const pricing = resolveAffiliateCustomPricing({
    domainType: c.domain_type || c.tipo_dominio || "free",
    setupFee: c.setup_fee,
  });

  return {
    id: String(row.id),
    slug,
    nome_empresa: String(row.nome_empresa || "Prévia"),
    nicho,
    nichoLabel: nichoMeta.label,
    cidade: String(row.cidade || c.enderecoSugestao || ""),
    whatsapp: String(row.whatsapp || "").replace(/^5500000000000$/, ""),
    corPrimaria: c.corPrimaria,
    status_pagamento: String(row.status_pagamento || STATUS_PREVIA),
    afiliado_ref: ref,
    afiliado_id: String(raw.afiliado_id || c.afiliado_id || ""),
    comissao_centavos: c.comissao_afiliado_centavos || 15_000,
    created_label: row.created_at
      ? new Date(row.created_at).toLocaleDateString("pt-BR")
      : "—",
    link_previa: `/previa/${encodeURIComponent(slug)}${ref ? `?ref=${encodeURIComponent(ref)}` : ""}`,
    link_ativar: `/previa/${encodeURIComponent(slug)}?ref=${encodeURIComponent(ref)}&ativar=1`,
    link_wizard: `/afiliados/previa/${encodeURIComponent(String(row.id))}/completar?ref=${encodeURIComponent(ref)}`,
    domain_type: pricing.domainType,
    setup_fee: pricing.setupFee,
    setup_fee_centavos: pricing.setupFeeCentavos,
  };
}

export async function listPreviasDoAfiliado(
  codigo: string,
  afiliadoId?: string,
): Promise<PreviaListItem[]> {
  const ref = normalizeAfiliadoCodigo(codigo);
  if (!ref) return [];

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("sites")
    .select(
      "id, nome_empresa, dominio, whatsapp, cidade, estilo, conteudo_json, status_pagamento, created_at",
    )
    .in("status_pagamento", ["preview", "previa", "PREVIEW"])
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    if (isMissingRelation(error)) return [];
    // Some PostgREST setups are case-sensitive; retry with single value.
    const retry = await supabase
      .from("sites")
      .select(
        "id, nome_empresa, dominio, whatsapp, cidade, estilo, conteudo_json, status_pagamento, created_at",
      )
      .eq("status_pagamento", STATUS_PREVIA)
      .order("created_at", { ascending: false })
      .limit(100);
    if (retry.error) {
      throw new Error(retry.error.message || "Falha ao listar prévias.");
    }
    return filterPrevias((retry.data || []) as SiteRow[], ref, afiliadoId);
  }

  return filterPrevias((data || []) as SiteRow[], ref, afiliadoId);
}

function filterPrevias(
  rows: SiteRow[],
  ref: string,
  afiliadoId?: string,
): PreviaListItem[] {
  return rows
    .filter((row) => {
      if (!isStatusPrevia(row.status_pagamento)) return false;
      const c = withContentDefaults(
        row.conteudo_json as Partial<import("@/lib/saas/types").ConteudoSite>,
        {},
      );
      const raw = (row.conteudo_json || {}) as Record<string, unknown>;
      const rowRef = normalizeAfiliadoCodigo(c.afiliado_ref);
      const rowAid = String(raw.afiliado_id || c.afiliado_id || "");
      if (rowRef === ref) return true;
      if (afiliadoId && rowAid && rowAid === afiliadoId) return true;
      return false;
    })
    .map((row) => toPreviaListItem(row, ref));
}

export async function loadPreviaBySlug(
  slug: string,
): Promise<SiteRecord | null> {
  const clean = String(slug || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "");
  if (!clean) return null;

  const supabase = getSupabaseAdmin();

  // Prefer JSON filter when available.
  const filtered = await supabase
    .from("sites")
    .select(
      "id, nome_empresa, dominio, whatsapp, cidade, estilo, conteudo_json, imagens_urls, status_pagamento",
    )
    .filter("conteudo_json->>previa_slug", "eq", clean)
    .limit(5);

  let rows = (!filtered.error && Array.isArray(filtered.data)
    ? filtered.data
    : []) as SiteRow[];

  if (rows.length === 0) {
    // Include pendente — Stripe checkout may promote preview→pendente
    // while the public /previa/[slug] link must keep resolving.
    const scan = await supabase
      .from("sites")
      .select(
        "id, nome_empresa, dominio, whatsapp, cidade, estilo, conteudo_json, imagens_urls, status_pagamento",
      )
      .in("status_pagamento", [
        "preview",
        "previa",
        "PREVIEW",
        "pendente",
        "pending",
      ])
      .order("created_at", { ascending: false })
      .limit(300);
    if (scan.error) return null;
    rows = ((scan.data || []) as SiteRow[]).filter((row) => {
      const raw = (row.conteudo_json || {}) as Record<string, unknown>;
      const c = withContentDefaults(
        row.conteudo_json as Partial<ConteudoSite>,
        {},
      );
      const slug =
        String(raw.previa_slug || c.previa_slug || "")
          .trim()
          .toLowerCase() || "";
      return slug === clean;
    });
  }

  const hit = rows[0];
  if (!hit) return null;

  const record = hit as unknown as SiteRecord;
  return {
    ...record,
    imagens_urls: Array.isArray(hit.imagens_urls) ? hit.imagens_urls : [],
    conteudo_json: withContentDefaults(record.conteudo_json, {
      cidade: record.cidade,
      estilo: record.estilo,
    }),
  };
}

export async function loadPreviaById(id: string): Promise<SiteRecord | null> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("sites")
    .select(
      "id, nome_empresa, dominio, whatsapp, cidade, estilo, conteudo_json, imagens_urls, status_pagamento",
    )
    .eq("id", id)
    .maybeSingle();
  if (error || !data) return null;
  const record = data as SiteRecord;
  return {
    ...record,
    conteudo_json: withContentDefaults(record.conteudo_json, {
      cidade: record.cidade,
      estilo: record.estilo,
    }),
  };
}

/** Batch hard-delete prévias owned by the afiliado. */
export async function deletePreviasDoAfiliado(
  codigo: string,
  siteIds: string[],
  afiliadoId?: string,
): Promise<{ ok: true; deleted: number; failed: string[] }> {
  const ids = [...new Set(siteIds.map((id) => String(id || "").trim()).filter(Boolean))];
  const failed: string[] = [];
  let deleted = 0;
  for (const id of ids) {
    try {
      await deletePreviaDoAfiliado(codigo, id, afiliadoId);
      deleted += 1;
    } catch {
      failed.push(id);
    }
  }
  return { ok: true, deleted, failed };
}

/**
 * Hard-delete a site owned by the afiliado.
 * Used for Minhas Prévias, Carteira de Indicados and Sites Cancelados.
 */
export async function deletePreviaDoAfiliado(
  codigo: string,
  siteId: string,
  afiliadoId?: string,
): Promise<{ ok: true }> {
  const ref = normalizeAfiliadoCodigo(codigo);
  const id = String(siteId || "").trim();
  if (!ref || !id) {
    throw new Error("Parâmetros inválidos.");
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("sites")
    .select("id, status_pagamento, conteudo_json")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw new Error(error.message || "Falha ao buscar prévia.");
  }
  if (!data) {
    throw new Error("Prévia não encontrada.");
  }

  const row = data as SiteRow;
  const c = withContentDefaults(
    row.conteudo_json as Partial<ConteudoSite>,
    {},
  );
  const raw = (row.conteudo_json || {}) as Record<string, unknown>;
  const rowRef = normalizeAfiliadoCodigo(c.afiliado_ref);
  const rowAid = String(raw.afiliado_id || c.afiliado_id || "");
  const owned =
    rowRef === ref || Boolean(afiliadoId && rowAid && rowAid === afiliadoId);
  if (!owned) {
    throw new Error("Prévia não pertence a este afiliado.");
  }

  const del = await supabase.from("sites").delete().eq("id", id);
  if (del.error) {
    throw new Error(del.error.message || "Falha ao excluir prévia.");
  }
  return { ok: true };
}

/** Promote preview → pendente after wizard completes (ready for Stripe). */
export async function completarPreviaWizard(opts: {
  siteId: string;
  userId: string;
  nomeEmpresa?: string;
  whatsapp?: string;
  cidade?: string;
  dominio?: string;
  tipo_dominio?: TipoDominio;
  descricao?: string;
  corPrimaria?: string;
  corSecundaria?: string;
  paletaPreset?: string;
}): Promise<SiteRecord> {
  const { afiliado } = await ensureAfiliadoForUser({ userId: opts.userId });
  const site = await loadPreviaById(opts.siteId);
  if (!site) throw new Error("Prévia não encontrada.");
  if (!isStatusPrevia(site.status_pagamento)) {
    throw new Error("Este site já saiu do status de prévia.");
  }

  const c = withContentDefaults(site.conteudo_json, {
    cidade: site.cidade,
    estilo: site.estilo,
  });
  const raw = (site.conteudo_json || {}) as Record<string, unknown>;
  const ref =
    normalizeAfiliadoCodigo(c.afiliado_ref) ||
    normalizeAfiliadoCodigo(afiliado.codigo);
  const rowAid = String(raw.afiliado_id || c.afiliado_id || "");
  if (
    rowAid &&
    !rowAid.startsWith("__afiliado_profile__:") &&
    rowAid !== afiliado.id
  ) {
    // Soft profiles share prefix; only hard-block mismatched real ids.
    if (!afiliado.id.startsWith("__afiliado_profile__:")) {
      throw new Error("Esta prévia pertence a outro parceiro.");
    }
  }
  if (ref && normalizeAfiliadoCodigo(afiliado.codigo) !== ref) {
    throw new Error("Prévia vinculada a outro código de parceiro.");
  }

  const nomeEmpresa =
    String(opts.nomeEmpresa || site.nome_empresa || "").trim() ||
    site.nome_empresa;
  const whatsapp =
    String(opts.whatsapp || site.whatsapp || "")
      .replace(/\D+/g, "")
      .trim() || site.whatsapp;
  const cidade =
    String(opts.cidade || site.cidade || "").trim() || site.cidade;
  const tipoDominio = parseTipoDominio(
    opts.tipo_dominio || c.tipo_dominio || "dominio_proprio",
  );
  const dominioRaw = sanitizeDomainSlug(
    String(opts.dominio || site.dominio || ""),
  );
  const dominio = dominioRaw
    ? resolveDominioFqdn(dominioRaw, tipoDominio)
    : site.dominio;
  const descricao = String(opts.descricao || "").trim();

  const paletaPreset = isPaletaPreset(opts.paletaPreset)
    ? (opts.paletaPreset as PaletaPreset)
    : c.paletaPreset;

  const pricing = pricingForAfiliadoRef(ref, 0, tipoDominio);

  const nextContent = withContentDefaults(
    {
      ...c,
      ...((site.conteudo_json || {}) as object),
      tipo_dominio: tipoDominio,
      afiliado_ref: ref,
      afiliado_id: afiliado.id,
      comissao_afiliado_centavos:
        pricing.comissaoCentavos ||
        c.comissao_afiliado_centavos ||
        (await resolveComissaoDinamicaParaRef(ref)) ||
        15_000,
      comissao_status: "pendente",
      is_previa: false,
      previa_slug: String(raw.previa_slug || c.previa_slug || ""),
      nicho: String(raw.nicho || c.nicho || ""),
      corPrimaria: opts.corPrimaria
        ? normalizeHex(opts.corPrimaria, c.corPrimaria)
        : c.corPrimaria,
      corSecundaria: opts.corSecundaria
        ? normalizeHex(opts.corSecundaria, c.corSecundaria)
        : c.corSecundaria,
      paletaPreset,
      sobreNos: descricao || c.sobreNos,
      subheadline: descricao
        ? descricao.slice(0, 160)
        : c.subheadline,
      urgenciaTexto: "",
    },
    { cidade, estilo: site.estilo },
  );

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("sites")
    .update({
      nome_empresa: nomeEmpresa,
      whatsapp,
      cidade,
      dominio,
      conteudo_json: nextContent,
      status_pagamento: "pendente",
    })
    .eq("id", opts.siteId)
    .select(
      "id, nome_empresa, dominio, whatsapp, cidade, estilo, conteudo_json, imagens_urls, status_pagamento",
    )
    .single();

  if (error || !data) {
    throw new Error(error?.message || "Falha ao completar a prévia.");
  }

  const record = data as SiteRecord;
  return {
    ...record,
    conteudo_json: withContentDefaults(record.conteudo_json, {
      cidade: record.cidade,
      estilo: record.estilo,
    }),
  };
}
