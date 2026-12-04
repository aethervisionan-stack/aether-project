import {
  generateAccessCode,
  nextChargeDateISO,
} from "@/lib/saas/access-code";
import {
  COMISSAO_AFILIADO_CENTAVOS,
  COMISSAO_SUBDOMINIO_PISO_CENTAVOS,
  isAfiliadoCodigoAtivo,
  normalizeAfiliadoCodigo,
} from "@/lib/saas/afiliados";
import { creditBonusIndicacaoParceiro } from "@/lib/saas/afiliados-server";
import {
  inferTipoDominioFromFqdn,
  parseTipoDominio,
  resolveDominioFqdn,
  sanitizeDomainSlug,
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
  const afiliadoRef = normalizeAfiliadoCodigo(
    opts.afiliado_ref || prev.afiliado_ref || "",
  );
  const afiliadoAtivo = isAfiliadoCodigoAtivo(afiliadoRef);
  const comissaoFallback =
    tipoDominio === "subdominio_gratis"
      ? COMISSAO_SUBDOMINIO_PISO_CENTAVOS
      : COMISSAO_AFILIADO_CENTAVOS;
  const comissaoCentavos = afiliadoAtivo
    ? Number(opts.comissao_centavos) > 0
      ? Math.round(Number(opts.comissao_centavos))
      : prev.comissao_afiliado_centavos || comissaoFallback
    : 0;
  const priorComissao = prev.comissao_status;
  const comissao_status = afiliadoAtivo
    ? priorComissao === "pago" ||
      priorComissao === "solicitado" ||
      priorComissao === "liberado"
      ? priorComissao
      : ("liberado" as const)
    : prev.comissao_status;

  const conteudo = withContentDefaults(
    {
      ...prev,
      tipo_dominio: tipoDominio,
      dominio_status: provision.dominio_status,
      codigo_acesso,
      assinatura_status: "ativa",
      assinatura_proxima_cobranca:
        prev.assinatura_proxima_cobranca || nextChargeDateISO(),
      ...(afiliadoAtivo
        ? {
            afiliado_ref: afiliadoRef,
            comissao_afiliado_centavos: comissaoCentavos,
            comissao_status,
          }
        : {}),
    },
    { cidade: existing.cidade, estilo: existing.estilo },
  );

  const alreadyCredited = Boolean(prev.bonus_indicacao_creditado);

  let bonusRede: {
    credited: boolean;
    valor_centavos?: number;
    indicador_codigo?: string;
    reason?: string;
  } | null = null;

  if (afiliadoAtivo && !alreadyCredited) {
    try {
      bonusRede = await creditBonusIndicacaoParceiro({
        siteId,
        vendedorCodigo: afiliadoRef,
      });
    } catch {
      bonusRede = { credited: false, reason: "erro_credito_rede" };
    }
  }

  const conteudoFinal = withContentDefaults(
    {
      ...conteudo,
      ...(bonusRede?.credited || alreadyCredited
        ? { bonus_indicacao_creditado: true }
        : {}),
    },
    { cidade: existing.cidade, estilo: existing.estilo },
  );

  const { data, error } = await supabase
    .from("sites")
    .update({
      status_pagamento: "ativo",
      dominio: provision.dominio,
      conteudo_json: conteudoFinal,
    })
    .eq("id", siteId)
    .select("id, status_pagamento, dominio, conteudo_json")
    .single();

  if (error || !data) {
    throw new Error(error?.message || "Falha ao ativar o site.");
  }

  return {
    site: data,
    codigo_acesso,
    dominio: provision.dominio,
    mensagem: provision.mensagem,
    bonus_rede: bonusRede || undefined,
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
