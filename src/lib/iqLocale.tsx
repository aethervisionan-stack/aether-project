"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { normalizeIqPayLocale } from "@/lib/iq-payment/pricing";

/** TestLineQi UI language. Default is English; PT is opt-in. */
export type IqLocale = "en" | "pt";

const STORAGE_KEY = "testlineqi-locale";

type IqLocaleContextValue = {
  locale: IqLocale;
  setLocale: (locale: IqLocale) => void;
};

const IqLocaleContext = createContext<IqLocaleContextValue | null>(null);

/** `?lang=pt`, `pt-BR`, `en`, or `en-US`. Anything else is ignored. */
export function iqLocaleFromSearch(search: string): IqLocale | null {
  return normalizeIqPayLocale(new URLSearchParams(search).get("lang"));
}

function persistLocale(locale: IqLocale) {
  try {
    localStorage.setItem(STORAGE_KEY, locale);
  } catch {
    // Ignore quota / private mode.
  }
}

export function IqLocaleProvider({
  children,
  initialLocale = "en",
}: {
  children: ReactNode;
  /** Server-read `lang` query. Client still prefers the live URL. */
  initialLocale?: IqLocale;
}) {
  const [locale, setLocaleState] = useState<IqLocale>(
    normalizeIqPayLocale(initialLocale) ?? "en",
  );

  useLayoutEffect(() => {
    const fromUrl = iqLocaleFromSearch(window.location.search);
    if (fromUrl) {
      setLocaleState(fromUrl);
      persistLocale(fromUrl);
      return;
    }
    try {
      const stored = normalizeIqPayLocale(localStorage.getItem(STORAGE_KEY));
      if (stored) setLocaleState(stored);
    } catch {
      // Private mode / blocked storage — stay on English.
    }
  }, []);

  const setLocale = useCallback((next: IqLocale) => {
    setLocaleState(next);
    persistLocale(next);
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.get("lang") !== next) {
        url.searchParams.set("lang", next);
        window.history.replaceState(
          {},
          "",
          `${url.pathname}${url.search}${url.hash}`,
        );
      }
    } catch {
      // Ignore a missing window or a bad URL.
    }
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const previous = root.lang;
    root.lang = locale === "pt" ? "pt-BR" : "en";
    return () => {
      root.lang = previous;
    };
  }, [locale]);

  const value = useMemo(
    () => ({ locale, setLocale }),
    [locale, setLocale],
  );

  return (
    <IqLocaleContext.Provider value={value}>{children}</IqLocaleContext.Provider>
  );
}

export function useIqLocale(): IqLocaleContextValue {
  const ctx = useContext(IqLocaleContext);
  if (ctx) return ctx;
  return { locale: "en", setLocale: () => {} };
}

/** First paint while the quiz chunk loads. Follows `?lang=` and the saved choice. */
export function IqLocaleLoading() {
  const { locale } = useIqLocale();
  return (
    <div className="flex min-h-[50vh] items-center justify-center text-sm text-zinc-400">
      {locale === "pt" ? "Carregando…" : "Loading…"}
    </div>
  );
}
