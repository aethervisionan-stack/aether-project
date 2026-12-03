import {
  generateAccessCode,
  nextChargeDateISO,
} from "@/lib/saas/access-code";
import { toComBrDomain } from "@/lib/saas/domain";
import { provisionarDominioEApontarDNS } from "@/lib/saas/provision-domain";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { withContentDefaults, type ConteudoSite } from "@/lib/saas/types";

/** Mark site ativo after successful Stripe payment and provision domain. */
export async function activateSiteAfterPayment(opts: {
  siteId: string;
  dominio?: string;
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

  const dominio =
    toComBrDomain(opts.dominio || "") ||
    toComBrDomain(existing.dominio) ||
    existing.dominio;

  const provision = await provisionarDominioEApontarDNS(siteId, dominio);
  const prev = withContentDefaults(
    (provision.site?.conteudo_json ||
      existing.conteudo_json) as Partial<ConteudoSite>,
    { cidade: existing.cidade, estilo: existing.estilo },
  );
  const codigo_acesso = prev.codigo_acesso || generateAccessCode();
  const conteudo = withContentDefaults(
    {
      ...prev,
      dominio_status: provision.dominio_status,
      codigo_acesso,
      assinatura_status: "ativa",
      assinatura_proxima_cobranca:
        prev.assinatura_proxima_cobranca || nextChargeDateISO(),
    },
    { cidade: existing.cidade, estilo: existing.estilo },
  );

  const { data, error } = await supabase
    .from("sites")
    .update({
      status_pagamento: "ativo",
      dominio: provision.dominio,
      conteudo_json: conteudo,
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
