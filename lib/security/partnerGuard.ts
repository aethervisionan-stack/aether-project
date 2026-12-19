import { NextResponse } from "next/server";
import {
  SETUP_FEE_CAP_REAIS,
  normalizeSetupFee,
  parseAffiliateDomainType,
  setupFeeFloorReais,
  type AffiliateDomainType,
} from "@/lib/saas/afiliados";

const OFFER_REF_RE = /^[A-Z0-9-]+$/;

export type PartnerIdentity = {
  userId?: string | null;
  email?: string | null;
  documento?: string | null;
};

export function digitsOnly(raw: unknown): string {
  return String(raw || "").replace(/\D+/g, "");
}

export function normalizePartnerEmail(raw: unknown): string {
  return String(raw || "")
    .trim()
    .toLowerCase();
}

/** Offer `ref` / `convite`: only A-Z, 0-9 and hyphen. */
export function sanitizeOfferRef(raw: unknown): string {
  const code = String(raw || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, "")
    .slice(0, 32);
  if (!code || !OFFER_REF_RE.test(code) || code.length < 3) return "";
  return code;
}

export function offerRefIsWellFormed(raw: unknown): boolean {
  const original = String(raw || "").trim().toUpperCase();
  if (!original) return true;
  return OFFER_REF_RE.test(original) && original.length >= 3 && original.length <= 32;
}

export function resolveOfferDomainType(raw: unknown): AffiliateDomainType {
  const value = String(raw || "")
    .trim()
    .toLowerCase();
  if (
    value === "2" ||
    value === "paid" ||
    value === "dominio" ||
    value === "dominio_proprio" ||
    value === "com.br" ||
    value === ".com.br"
  ) {
    return "paid";
  }
  if (
    value === "1" ||
    value === "free" ||
    value === "subdominio" ||
    value === "subdominio_gratis"
  ) {
    return "free";
  }
  return parseAffiliateDomainType(raw);
}

export function sanitizeOfferPlano(raw: unknown): "1" | "2" | "" {
  const value = String(raw || "").trim();
  if (value === "1" || value === "2") return value;
  return "";
}

export type OfferImpResult = {
  ok: boolean;
  setupFee: number;
  rejected: boolean;
  corrected: boolean;
  error?: string;
};

/**
 * Clamp implantação from `imp` / setup.
 * Negative values are rejected. Values outside the floor/ceiling are corrected.
 */
export function validateOfferImp(
  raw: unknown,
  domainType: AffiliateDomainType,
): OfferImpResult {
  const floor = setupFeeFloorReais(domainType);
  if (raw === undefined || raw === null || String(raw).trim() === "") {
    return { ok: true, setupFee: floor, rejected: false, corrected: false };
  }
  const n = Number(String(raw).trim().replace(",", "."));
  if (!Number.isFinite(n)) {
    return {
      ok: false,
      setupFee: floor,
      rejected: true,
      corrected: false,
      error: "Valor de implantação inválido.",
    };
  }
  if (n < 0) {
    return {
      ok: false,
      setupFee: floor,
      rejected: true,
      corrected: false,
      error: "Implantação negativa bloqueada.",
    };
  }
  const clamped = normalizeSetupFee(n, domainType);
  const corrected =
    Math.round(n * 100) !== Math.round(clamped * 100) ||
    n > SETUP_FEE_CAP_REAIS;
  return {
    ok: true,
    setupFee: clamped,
    rejected: false,
    corrected,
  };
}

export function identitiesMatch(
  left: PartnerIdentity,
  right: PartnerIdentity,
): boolean {
  const leftUser = String(left.userId || "").trim();
  const rightUser = String(right.userId || "").trim();
  if (leftUser && rightUser && leftUser === rightUser) return true;

  const leftEmail = normalizePartnerEmail(left.email);
  const rightEmail = normalizePartnerEmail(right.email);
  if (leftEmail && rightEmail && leftEmail === rightEmail) return true;

  const leftDoc = digitsOnly(left.documento);
  const rightDoc = digitsOnly(right.documento);
  if (
    leftDoc.length >= 11 &&
    rightDoc.length >= 11 &&
    leftDoc === rightDoc
  ) {
    return true;
  }
  return false;
}

const FOREIGN_KEYS = [
  "user_id",
  "userId",
  "afiliado_id",
  "afiliadoId",
  "partner_id",
  "partnerId",
] as const;

export function foreignPartnerResponse(
  request: Request,
  session: { userId: string; codigo?: string; afiliadoId?: string },
  body?: Record<string, unknown> | null,
): NextResponse | null {
  const url = new URL(request.url);
  const candidates: string[] = [];
  for (const key of FOREIGN_KEYS) {
    const fromQuery = url.searchParams.get(key);
    if (fromQuery) candidates.push(fromQuery.trim());
    const fromBody = body?.[key];
    if (fromBody != null && String(fromBody).trim()) {
      candidates.push(String(fromBody).trim());
    }
  }

  const codigoQuery =
    url.searchParams.get("codigo") ||
    url.searchParams.get("afiliado_codigo") ||
    (body?.codigo != null ? String(body.codigo) : "") ||
    (body?.afiliado_codigo != null ? String(body.afiliado_codigo) : "");
  if (codigoQuery.trim()) {
    const wanted = sanitizeOfferRef(codigoQuery);
    const own = sanitizeOfferRef(session.codigo || "");
    if (wanted && own && wanted !== own) {
      return NextResponse.json(
        { error: "Acesso negado a dados de outro parceiro." },
        { status: 403 },
      );
    }
  }

  for (const value of candidates) {
    if (!value) continue;
    if (value === session.userId) continue;
    if (session.afiliadoId && value === session.afiliadoId) continue;
    return NextResponse.json(
      { error: "Acesso negado a dados de outro parceiro." },
      { status: 403 },
    );
  }
  return null;
}

export function pixTitularDocumentoReady(opts: {
  pixTipo?: string | null;
  pixChave?: string | null;
  titular?: string | null;
  documento?: string | null;
  nome?: string | null;
}): { ok: boolean; error?: string; titular: string; documento: string } {
  const titular = String(opts.titular || opts.nome || "").trim();
  const tipo = String(opts.pixTipo || "")
    .trim()
    .toLowerCase();
  const chaveDigits = digitsOnly(opts.pixChave);
  let documento = digitsOnly(opts.documento);
  if (!documento && (tipo === "cpf" || tipo === "cnpj")) {
    documento = chaveDigits;
  }
  if (!titular) {
    return {
      ok: false,
      titular,
      documento,
      error: "Informe o titular da chave Pix antes de solicitar o saque.",
    };
  }
  if (documento.length !== 11 && documento.length !== 14) {
    return {
      ok: false,
      titular,
      documento,
      error: "Informe o CPF ou CNPJ do titular da chave Pix antes de solicitar o saque.",
    };
  }
  return { ok: true, titular, documento };
}
