"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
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

function isIqLocale(value: string | null): value is IqLocale {
  return value === "en" || value === "pt";
}

export function IqLocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<IqLocale>("en");

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (isIqLocale(stored)) setLocaleState(stored);
    } catch {
      // Private mode / blocked storage — stay on English.
    }
  }, []);

  const setLocale = useCallback((next: IqLocale) => {
    setLocaleState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore quota / private mode.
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
