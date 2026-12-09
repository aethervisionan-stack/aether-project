"use client";

import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  isAfiliadoCodigoAtivo,
  normalizeAfiliadoCodigo,
  persistAfiliadoRefClient,
  persistConviteParceiroClient,
} from "@/lib/saas/afiliados";

/**
 * Captures:
 * - ?ref=CODIGO → afiliado_ref (sale attribution)
 * - ?convite=CODIGO → convite_parceiro (partner referral, 30d)
 * Also forwards legacy /?modo=express|detalhada to /criar-loja.
 */
export function AfiliadoRefCapture() {
  const search = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    const refRaw =
      search.get("ref") ||
      search.get("afiliado") ||
      search.get("parceiro") ||
      "";
    const ref = normalizeAfiliadoCodigo(refRaw);
    if (isAfiliadoCodigoAtivo(ref)) {
      persistAfiliadoRefClient(ref);
    }

    const conviteRaw = search.get("convite") || "";
    const convite = normalizeAfiliadoCodigo(conviteRaw);
    if (isAfiliadoCodigoAtivo(convite)) {
      persistConviteParceiroClient(convite);
    }

    if (pathname !== "/") return;
    const modo = String(search.get("modo") || "")
      .trim()
      .toLowerCase();
    if (!modo) return;
    const qs = new URLSearchParams();
    if (modo === "express") qs.set("modo", "express");
    else if (
      modo === "personalizada" ||
      modo === "detalhada" ||
      modo === "detalhado"
    ) {
      qs.set("modo", "personalizada");
    } else {
      return;
    }
    const plano = String(search.get("plano") || "").trim();
    if (plano === "1" || plano === "2") qs.set("plano", plano);
    if (isAfiliadoCodigoAtivo(ref)) qs.set("ref", ref);
    router.replace(`/criar-loja?${qs.toString()}`);
  }, [search, pathname, router]);

  return null;
}
