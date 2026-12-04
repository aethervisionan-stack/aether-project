"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";
import {
  isAfiliadoCodigoAtivo,
  normalizeAfiliadoCodigo,
  persistAfiliadoRefClient,
} from "@/lib/saas/afiliados";

/** Captures ?ref=CODIGO into localStorage + 30-day cookie. */
export function AfiliadoRefCapture() {
  const search = useSearchParams();

  useEffect(() => {
    const raw =
      search.get("ref") ||
      search.get("afiliado") ||
      search.get("parceiro") ||
      "";
    const codigo = normalizeAfiliadoCodigo(raw);
    if (isAfiliadoCodigoAtivo(codigo)) {
      persistAfiliadoRefClient(codigo);
    }
  }, [search]);

  return null;
}
