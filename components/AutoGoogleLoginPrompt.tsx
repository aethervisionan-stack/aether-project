"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { GoogleLoginGate } from "@/components/saas/GoogleLoginGate";
import { getBrowserAuthUser } from "@/lib/saas/google-edit-auth";

const DISMISS_KEY = "myn-google-prompt-dismissed";

function shouldPrompt(pathname: string): boolean {
  if (pathname === "/") return true;
  if (pathname === "/criar-loja" || pathname.startsWith("/criar-loja/")) {
    return false;
  }
  return false;
}

export function AutoGoogleLoginPrompt() {
  const pathname = usePathname() || "/";
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!shouldPrompt(pathname)) return;
    try {
      if (sessionStorage.getItem(DISMISS_KEY) === "1") return;
    } catch {
      /* ignore */
    }
    let cancelled = false;
    void getBrowserAuthUser().then((user) => {
      if (!cancelled && !user) setOpen(true);
    });
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/55 p-4 sm:items-center">
      <div className="w-full max-w-md">
        <GoogleLoginGate
          returnPath={pathname || "/"}
          onDismiss={() => {
            try {
              sessionStorage.setItem(DISMISS_KEY, "1");
            } catch {
              /* ignore */
            }
            setOpen(false);
          }}
        />
      </div>
    </div>
  );
}
