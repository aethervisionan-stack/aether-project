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

/** TestLineQi UI language. Default is English; PT is opt-in. */
export type IqLocale = "en" | "pt";

const STORAGE_KEY = "testlineqi-locale";

type IqLocaleContextValue = {
  locale: IqLocale;
  setLocale: (locale: IqLocale) => void;
};

const IqLocaleContext = createContext<IqLocaleContextValue | null>(null);

function isIqLocale(value: string | null | undefined): value is IqLocale {
  return value === "en" || value === "pt";
}

/** `?lang=pt` or `?lang=en`. Anything else is ignored. */
export function iqLocaleFromSearch(search: string): IqLocale | null {
  const raw = new URLSearchParams(search).get("lang")?.toLowerCase() ?? null;
  return isIqLocale(raw) ? raw : null;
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
    isIqLocale(initialLocale) ? initialLocale : "en",
  );

  useLayoutEffect(() => {
    const fromUrl = iqLocaleFromSearch(window.location.search);
    if (fromUrl) {
      setLocaleState(fromUrl);
      persistLocale(fromUrl);
      return;
    }
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (isIqLocale(stored)) setLocaleState(stored);
    } catch {
      // Private mode / blocked storage — stay on English.
    }
  }, []);

  const setLocale = useCallback((next: IqLocale) => {
    setLocaleState(next);
    persistLocale(next);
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
