"use client";

import { Loader2, Mail, Phone, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";
import {
  authRedirectTo,
  createSupabaseBrowserClient,
  toE164Phone,
} from "@/lib/saas/supabase-browser";

type Props = {
  /** Where to land after OAuth / verified OTP */
  nextPath?: string;
  /** Claim this site after successful auth */
  siteId?: string;
  title?: string;
  subtitle?: string;
  onAuthenticated?: (info: {
    userId: string;
    email?: string;
    phone?: string;
  }) => void;
  compact?: boolean;
};

type Step = "methods" | "email_code" | "phone_code";

export function ClientAuthPanel({
  nextPath = "/painel/gerenciar",
  siteId,
  title = "Acesse sua Área do Cliente",
  subtitle = "Google, e-mail ou SMS — sem senha.",
  onAuthenticated,
  compact,
}: Props) {
  const [step, setStep] = useState<Step>("methods");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const redirectTo = useMemo(() => {
    const nextBase = nextPath.startsWith("/") ? nextPath : `/${nextPath}`;
    const next = siteId
      ? `${nextBase}${nextBase.includes("?") ? "&" : "?"}claim=${encodeURIComponent(siteId)}`
      : nextBase;
    return `${authRedirectTo("/auth/callback")}?next=${encodeURIComponent(next)}`;
  }, [nextPath, siteId]);

  async function afterSession() {
    const supabase = createSupabaseBrowserClient();
    const { data } = await supabase.auth.getUser();
    const user = data.user;
    if (!user) return;

    if (siteId) {
      await fetch("/api/painel/claim-site", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId }),
      });
    }

    onAuthenticated?.({
      userId: user.id,
      email: user.email || undefined,
      phone: user.phone || undefined,
    });
  }

  async function google() {
    setLoading(true);
    setError(null);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: err } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo, queryParams: { access_type: "offline", prompt: "consent" } },
      });
      if (err) throw err;
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Google Auth indisponível. Ative o provider no Supabase.",
      );
      setLoading(false);
    }
  }

  async function sendEmailOtp() {
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: err } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: {
          emailRedirectTo: redirectTo,
          shouldCreateUser: true,
        },
      });
      if (err) throw err;
      setStep("email_code");
      setMessage("Enviamos um código para o seu e-mail.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível enviar o código por e-mail.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function sendPhoneOtp() {
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const e164 = toE164Phone(phone);
      if (!e164 || e164.length < 12) {
        throw new Error("Informe um WhatsApp/celular válido com DDD.");
      }
      const supabase = createSupabaseBrowserClient();
      const { error: err } = await supabase.auth.signInWithOtp({
        phone: e164,
        options: { shouldCreateUser: true, channel: "sms" },
      });
      if (err) throw err;
      setStep("phone_code");
      setMessage("Enviamos um SMS com o código (configure Phone Auth no Supabase).");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "SMS indisponível. Use Google, e-mail ou modo demonstração.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function verifyEmail() {
    setLoading(true);
    setError(null);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: err } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token: otp.trim(),
        type: "email",
      });
      if (err) throw err;
      await afterSession();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Código inválido.");
      setLoading(false);
    }
  }

  async function verifyPhone() {
    setLoading(true);
    setError(null);
    try {
      const e164 = toE164Phone(phone);
      const supabase = createSupabaseBrowserClient();
      const { error: err } = await supabase.auth.verifyOtp({
        phone: e164,
        token: otp.trim(),
        type: "sms",
      });
      if (err) throw err;
      await afterSession();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Código inválido.");
      setLoading(false);
    }
  }

  return (
    <div
      className={
        compact
          ? "space-y-3"
          : "space-y-4 rounded-3xl border border-white/10 bg-[#0c2744]/80 p-5 sm:p-6"
      }
    >
      {!compact && (
        <div>
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-200">
            <Sparkles className="size-3.5" aria-hidden />
            Acesso seguro
          </div>
          <h2 className="text-xl font-semibold tracking-tight text-white">
            {title}
          </h2>
          <p className="mt-1 text-sm text-slate-300">{subtitle}</p>
        </div>
      )}

      {step === "methods" && (
        <div className="space-y-3">
          <button
            type="button"
            disabled={loading}
            onClick={() => void google()}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-white px-4 py-3 text-sm font-bold text-slate-900 transition hover:bg-slate-100 disabled:opacity-70"
          >
            {loading ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <span className="text-base" aria-hidden>
                G
              </span>
            )}
            Continuar com Google
          </button>

          <div className="relative py-1 text-center text-[11px] uppercase tracking-wider text-slate-500">
            <span className="bg-transparent px-2">ou e-mail</span>
          </div>

          <div className="flex gap-2">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="voce@email.com"
              className="min-w-0 flex-1 rounded-2xl border border-white/10 bg-[#081a2e] px-3 py-3 text-sm text-white outline-none placeholder:text-slate-500"
              disabled={loading}
            />
            <button
              type="button"
              disabled={loading || !email.includes("@")}
              onClick={() => void sendEmailOtp()}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-emerald-400 px-3 py-3 text-sm font-bold text-[#062018] disabled:opacity-60"
            >
              <Mail className="size-4" aria-hidden />
              Enviar
            </button>
          </div>

          <div className="relative py-1 text-center text-[11px] uppercase tracking-wider text-slate-500">
            <span className="bg-transparent px-2">ou SMS / WhatsApp</span>
          </div>

          <div className="flex gap-2">
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+55 11 99999-8888"
              className="min-w-0 flex-1 rounded-2xl border border-white/10 bg-[#081a2e] px-3 py-3 text-sm text-white outline-none placeholder:text-slate-500"
              disabled={loading}
            />
            <button
              type="button"
              disabled={loading || phone.replace(/\D/g, "").length < 10}
              onClick={() => void sendPhoneOtp()}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-emerald-300/30 bg-emerald-400/15 px-3 py-3 text-sm font-bold text-emerald-100 disabled:opacity-60"
            >
              <Phone className="size-4" aria-hidden />
              SMS
            </button>
          </div>
        </div>
      )}

      {(step === "email_code" || step === "phone_code") && (
        <div className="space-y-3">
          <p className="text-sm text-slate-300">
            Digite o código de 6 dígitos enviado.
          </p>
          <input
            value={otp}
            onChange={(e) =>
              setOtp(e.target.value.replace(/\D+/g, "").slice(0, 8))
            }
            inputMode="numeric"
            placeholder="••••••"
            className="w-full rounded-2xl border border-white/10 bg-[#081a2e] px-3 py-3 font-mono text-lg tracking-[0.35em] text-white outline-none"
            disabled={loading}
          />
          <div className="flex gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                setStep("methods");
                setOtp("");
                setMessage(null);
              }}
              className="rounded-2xl border border-white/10 px-4 py-3 text-sm font-semibold text-slate-200"
            >
              Voltar
            </button>
            <button
              type="button"
              disabled={loading || otp.length < 6}
              onClick={() =>
                void (step === "email_code" ? verifyEmail() : verifyPhone())
              }
              className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-emerald-400 px-4 py-3 text-sm font-bold text-[#062018] disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                "Confirmar código"
              )}
            </button>
          </div>
        </div>
      )}

      {message && (
        <p className="rounded-xl border border-emerald-400/20 bg-emerald-400/10 px-3 py-2 text-sm text-emerald-100">
          {message}
        </p>
      )}
      {error && (
        <p className="rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
          {error}
        </p>
      )}
    </div>
  );
}
