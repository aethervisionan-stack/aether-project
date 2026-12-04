"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";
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
 */
export function AfiliadoRefCapture() {
  const search = useSearchParams();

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
  }, [search]);

  return null;
}
