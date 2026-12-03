import {
  toComBrDomain,
  type DominioStatus,
} from "@/lib/saas/domain";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import {
  withContentDefaults,
  type ConteudoSite,
  type SiteRecord,
} from "@/lib/saas/types";

export type ProvisionResult = {
  ok: boolean;
  siteId: string;
  dominio: string;
  dominio_status: DominioStatus;
  registrar?: { attempted: boolean; ok: boolean; detail?: string };
  vercel?: { attempted: boolean; ok: boolean; detail?: string };
  mensagem: string;
  site?: SiteRecord;
};

function env(name: string): string {
  return String(process.env[name] || "").trim();
}

function isPlaceholder(value: string): boolean {
  if (!value) return true;
  const v = value.toLowerCase();
  return (
    v.includes("sua_") ||
    v.includes("cole_aqui") ||
    v.includes("your_") ||
    v === "changeme" ||
    v === "xxx"
  );
}

/**
 * Stub/ready registrar purchase call (ResellerClub or Namecheap).
 * When credentials are missing, returns a dry-run success so local activation works.
 */
async function registrarDomain(dominio: string): Promise<{
  attempted: boolean;
  ok: boolean;
  detail?: string;
}> {
  const provider = (env("DOMAIN_REGISTRAR_PROVIDER") || "stub").toLowerCase();
  const apiKey = env("DOMAIN_REGISTRAR_API_KEY");
  const apiUser = env("DOMAIN_REGISTRAR_API_USER");
  const apiUrl = env("DOMAIN_REGISTRAR_API_URL");

  if (provider === "stub" || isPlaceholder(apiKey)) {
    return {
      attempted: false,
      ok: true,
      detail:
        "Registrar em modo stub (configure DOMAIN_REGISTRAR_* para compra real).",
    };
  }

  if (!apiUrl) {
    return {
      attempted: true,
      ok: false,
      detail: "DOMAIN_REGISTRAR_API_URL ausente.",
    };
  }

  try {
    const res = await fetch(apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        ...(apiUser ? { "X-Api-User": apiUser } : {}),
      },
      body: JSON.stringify({
        domain: dominio,
        tld: "com.br",
        years: 1,
        provider,
      }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      return {
        attempted: true,
        ok: false,
        detail: `Registrar HTTP ${res.status}: ${text.slice(0, 200)}`,
      };
    }
    return { attempted: true, ok: true, detail: "Registro solicitado." };
  } catch (err) {
    return {
      attempted: true,
      ok: false,
      detail: err instanceof Error ? err.message : "Falha no registrar.",
    };
  }
}

/**
 * Attach domain to Vercel project (Domains API v10).
 * Dry-runs successfully when VERCEL_TOKEN / VERCEL_PROJECT_ID are unset.
 */
async function attachVercelDomain(dominio: string): Promise<{
  attempted: boolean;
  ok: boolean;
  detail?: string;
}> {
  const token = env("VERCEL_TOKEN") || env("VERCEL_API_TOKEN");
  const projectId = env("VERCEL_PROJECT_ID");
  const teamId = env("VERCEL_TEAM_ID");

  if (isPlaceholder(token) || isPlaceholder(projectId)) {
    return {
      attempted: false,
      ok: true,
      detail:
        "Vercel Domains em modo stub (configure VERCEL_TOKEN + VERCEL_PROJECT_ID).",
    };
  }

  const qs = teamId ? `?teamId=${encodeURIComponent(teamId)}` : "";
  const url = `https://api.vercel.com/v10/projects/${encodeURIComponent(projectId)}/domains${qs}`;

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ name: dominio }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      // 409 = already added — treat as success for idempotency.
      if (res.status === 409) {
        return {
          attempted: true,
          ok: true,
          detail: "Domínio já apontado no projeto Vercel.",
        };
      }
      return {
        attempted: true,
        ok: false,
        detail: `Vercel HTTP ${res.status}: ${text.slice(0, 200)}`,
      };
    }
    return { attempted: true, ok: true, detail: "Domínio adicionado ao Vercel." };
  } catch (err) {
    return {
      attempted: true,
      ok: false,
      detail: err instanceof Error ? err.message : "Falha na API Vercel.",
    };
  }
}

async function patchDominioStatus(
  siteId: string,
  dominio: string,
  status: DominioStatus,
  extra?: Partial<ConteudoSite>,
): Promise<SiteRecord | null> {
  const supabase = getSupabaseAdmin();
  const { data: existing, error: fetchError } = await supabase
    .from("sites")
    .select("*")
    .eq("id", siteId)
    .single();

  if (fetchError || !existing) return null;

  const conteudo = withContentDefaults(
    {
      ...(existing.conteudo_json as Partial<ConteudoSite>),
      ...extra,
      dominio_status: status,
    },
    { cidade: existing.cidade, estilo: existing.estilo },
  );

  const { data, error } = await supabase
    .from("sites")
    .update({
      dominio,
      conteudo_json: conteudo,
      status_pagamento: status === "ativo" ? "ativo" : existing.status_pagamento,
    })
    .eq("id", siteId)
    .select("*")
    .single();

  if (error || !data) return null;
  return data as SiteRecord;
}

/**
 * Structured post-payment flow: mark registrando → registrar + DNS → ativo.
 */
export async function provisionarDominioEApontarDNS(
  siteId: string,
  dominioRaw: string,
): Promise<ProvisionResult> {
  const dominio = toComBrDomain(dominioRaw);
  if (!siteId || !dominio) {
    return {
      ok: false,
      siteId,
      dominio: dominio || "",
      dominio_status: "erro",
      mensagem: "Site ou domínio inválido para provisionamento.",
    };
  }

  const registering = await patchDominioStatus(siteId, dominio, "registrando");
  if (!registering) {
    return {
      ok: false,
      siteId,
      dominio,
      dominio_status: "erro",
      mensagem: "Não encontramos o site para provisionar o domínio.",
    };
  }

  const registrar = await registrarDomain(dominio);
  const vercel = await attachVercelDomain(dominio);

  // Stub paths count as ok; real failures mark erro but still return detail.
  const ok = registrar.ok && vercel.ok;
  const finalStatus: DominioStatus = ok ? "ativo" : "erro";
  const site = await patchDominioStatus(siteId, dominio, finalStatus);

  return {
    ok,
    siteId,
    dominio,
    dominio_status: finalStatus,
    registrar,
    vercel,
    site: site || undefined,
    mensagem: ok
      ? `Seu domínio ${dominio} foi reservado e estará no ar em instantes!`
      : `Não concluímos o provisionamento de ${dominio}. ${[
          registrar.detail,
          vercel.detail,
        ]
          .filter(Boolean)
          .join(" ")}`.trim(),
  };
}
