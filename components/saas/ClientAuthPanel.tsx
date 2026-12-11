"use client";

import {
  CheckCircle2,
  KeyRound,
  Loader2,
  Mail,
  UserPlus,
} from "lucide-react";
import { useState } from "react";
import { vt } from "@/components/saas/VitrineShell";
import { readConviteParceiroClient } from "@/lib/saas/afiliados";
import {
  authCallbackRedirectTo,
  createSupabaseBrowserClient,
  mapAuthErrorToPt,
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
  /** Partner signup collects Nome + WhatsApp into user_metadata */
  variant?: "cliente" | "parceiro";
  /** Initial tab */
  initialMode?: "entrar" | "criar";
  /** Show Criar Conta | Entrar switcher */
  showModeSwitch?: boolean;
};

type Gate = "entrar" | "criar";
type Step = "form" | "email_otp";

export function ClientAuthPanel({
  nextPath = "/painel/gerenciar",
  siteId,
  title,
  subtitle,
  onAuthenticated,
  compact,
  variant = "cliente",
  initialMode = "entrar",
  showModeSwitch,
}: Props) {
  const isParceiro = variant === "parceiro";
  const switcher = showModeSwitch ?? isParceiro;

  const [gate, setGate] = useState<Gate>(initialMode);
  const [step, setStep] = useState<Step>("form");
  const [nome, setNome] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const resolvedTitle =
    title ||
    (isParceiro
      ? gate === "criar"
        ? "Criar Conta de Parceiro"
        : "Entrar como Parceiro"
      : "Acesse sua Área do Cliente");

  const resolvedSubtitle =
    subtitle ||
    (isParceiro
      ? gate === "criar"
        ? "Prefira Continuar com Google. Nome e WhatsApp só se criar com e-mail."
        : "Prefira Continuar com Google. Também dá para e-mail + senha ou código."
      : "Prefira Continuar com Google. Também dá para e-mail + senha ou código.");

  /** Always compute at click/submit time from window.location.origin. */
  function buildRedirectTo(): string {
    const nextBase = nextPath.startsWith("/") ? nextPath : `/${nextPath}`;
    const next = siteId
      ? `${nextBase}${nextBase.includes("?") ? "&" : "?"}claim=${encodeURIComponent(siteId)}`
      : nextBase;
    return authCallbackRedirectTo(next);
  }

  async function afterSession() {
    const supabase = createSupabaseBrowserClient();
    const { data } = await supabase.auth.getUser();
    const user = data.user;
    if (!user) return;

    if (isParceiro) {
      try {
        const convite = readConviteParceiroClient();
        const qs = convite
          ? `?convite=${encodeURIComponent(convite)}`
          : "";
        await fetch(`/api/afiliados/me${qs}`);
      } catch {
        /* me creates PARCEIRO-XXXX when tables exist */
      }
    }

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

  function switchGate(next: Gate) {
    setGate(next);
    setStep("form");
    setOtp("");
    setPassword("");
    setMessage(null);
    setError(null);
  }

  async function google() {
    setLoading(true);
    setError(null);
    try {
      const supabase = createSupabaseBrowserClient();
      const redirectTo = buildRedirectTo();
      const { error: err } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          queryParams: { access_type: "offline", prompt: "consent" },
        },
      });
      if (err) throw err;
    } catch (err) {
      setError(
        mapAuthErrorToPt(
          err,
          "Google Auth indisponível. Ative o provider no Supabase.",
        ),
      );
      setLoading(false);
    }
  }

  async function signUpPassword() {
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const mail = email.trim().toLowerCase();
      if (!mail.includes("@")) throw new Error("Informe um e-mail válido.");
      if (password.length < 6) {
        throw new Error("A senha precisa ter pelo menos 6 caracteres.");
      }
      if (isParceiro) {
        if (!nome.trim()) throw new Error("Informe seu nome.");
        const digits = whatsapp.replace(/\D+/g, "");
        if (digits.length < 10) {
          throw new Error("Informe um WhatsApp válido com DDD.");
        }
      }

      const supabase = createSupabaseBrowserClient();
      const meta: Record<string, string> = {
        role: isParceiro ? "parceiro" : "cliente",
      };
      if (nome.trim()) meta.nome = nome.trim();
      if (whatsapp.trim()) {
        meta.whatsapp = toE164Phone(whatsapp) || whatsapp.trim();
      }

      const { data, error: err } = await supabase.auth.signUp({
        email: mail,
        password,
        options: {
          emailRedirectTo: buildRedirectTo(),
          data: meta,
        },
      });
      if (err) throw err;

      if (data.session) {
        await afterSession();
        return;
      }

      setMessage(
        "Conta criada. Confirme o e-mail se solicitado, ou entre com a senha.",
      );
      setGate("entrar");
      setStep("form");
    } catch (err) {
      setError(mapAuthErrorToPt(err, "Não foi possível criar a conta."));
    } finally {
      setLoading(false);
    }
  }

  async function signInPassword() {
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const mail = email.trim().toLowerCase();
      if (!mail.includes("@") || password.length < 6) {
        throw new Error("Informe e-mail e senha (mín. 6 caracteres).");
      }
      const supabase = createSupabaseBrowserClient();
      const { error: err } = await supabase.auth.signInWithPassword({
        email: mail,
        password,
      });
      if (err) throw err;
      await afterSession();
    } catch (err) {
      setError(mapAuthErrorToPt(err, "E-mail ou senha incorretos."));
      setLoading(false);
    }
  }

  async function sendEmailOtp() {
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const mail = email.trim().toLowerCase();
      if (!mail.includes("@")) throw new Error("Informe um e-mail válido.");
      const supabase = createSupabaseBrowserClient();
      const { error: err } = await supabase.auth.signInWithOtp({
        email: mail,
        options: {
          emailRedirectTo: buildRedirectTo(),
          shouldCreateUser: true,
        },
      });
      if (err) throw err;
      setStep("email_otp");
      setMessage("Enviamos um código para o seu e-mail.");
    } catch (err) {
      setError(
        mapAuthErrorToPt(
          err,
          "Não foi possível enviar o código por e-mail.",
        ),
      );
    } finally {
      setLoading(false);
    }
  }

  async function verifyEmailOtp() {
    setLoading(true);
    setError(null);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: err } = await supabase.auth.verifyOtp({
        email: email.trim().toLowerCase(),
        token: otp.trim(),
        type: "email",
      });
      if (err) throw err;
      await afterSession();
    } catch (err) {
      setError(mapAuthErrorToPt(err, "Código inválido."));
      setLoading(false);
    }
  }

  return (
    <div className={compact ? "space-y-3" : `${vt.card} space-y-4`}>
      {!compact && (
        <div>
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-[#F5F5F7] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-600">
            {gate === "criar" ? (
              <UserPlus className="size-3.5" strokeWidth={1.5} aria-hidden />
            ) : (
              <KeyRound className="size-3.5" strokeWidth={1.5} aria-hidden />
            )}
            Acesso seguro
          </div>
          <h2 className="text-xl font-semibold tracking-tight text-zinc-900">
            {resolvedTitle}
          </h2>
          <p className={`mt-1 ${vt.subtitle}`}>{resolvedSubtitle}</p>
        </div>
      )}

      {switcher && step === "form" && (
        <div className="flex rounded-full border border-zinc-200 bg-zinc-100/80 p-1">
          <button
            type="button"
            disabled={loading}
            onClick={() => switchGate("criar")}
            className={`flex-1 rounded-full px-3 py-2 text-[13px] font-medium transition ${
              gate === "criar"
                ? "bg-white text-zinc-900 shadow-sm"
                : "text-zinc-500 hover:text-zinc-800"
            }`}
          >
            Criar Conta{isParceiro ? " de Parceiro" : ""}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => switchGate("entrar")}
            className={`flex-1 rounded-full px-3 py-2 text-[13px] font-medium transition ${
              gate === "entrar"
                ? "bg-white text-zinc-900 shadow-sm"
                : "text-zinc-500 hover:text-zinc-800"
            }`}
          >
            Entrar
          </button>
        </div>
      )}

      {step === "form" && (
        <div className="space-y-3">
          <div className="space-y-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => void google()}
              className="inline-flex h-12 w-full items-center justify-center gap-3 rounded-full border-2 border-zinc-300 bg-white px-5 text-[15px] font-semibold text-zinc-950 shadow-sm transition hover:border-zinc-900 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="size-4 animate-spin text-zinc-900" strokeWidth={1.5} />
              ) : (
                <svg
                  className="size-5 shrink-0"
                  viewBox="0 0 24 24"
                  aria-hidden
                >
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.66l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
              )}
              Entrar com o Google
            </button>
            <p className="text-center text-[12px] leading-relaxed text-zinc-700">
              Opção principal — mais rápida e sem limite de e-mail do plano
              gratuito.
            </p>
          </div>

          <div className="relative py-1 text-center text-[11px] font-medium uppercase tracking-wider text-zinc-600">
            <span className="bg-transparent px-2">ou e-mail e senha</span>
          </div>

          {gate === "criar" && (
            <>
              <input
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder={isParceiro ? "Seu nome completo" : "Seu nome"}
                className={vt.input}
                disabled={loading}
                autoComplete="name"
              />
              {isParceiro && (
                <input
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="WhatsApp com DDD"
                  className={vt.input}
                  disabled={loading}
                  inputMode="tel"
                  autoComplete="tel"
                />
              )}
            </>
          )}

          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="você@email.com"
            className={vt.input}
            disabled={loading}
            autoComplete="email"
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={
              gate === "criar" ? "Crie uma senha (mín. 6)" : "Sua senha"
            }
            className={vt.input}
            disabled={loading}
            autoComplete={
              gate === "criar" ? "new-password" : "current-password"
            }
          />

          <button
            type="button"
            disabled={loading}
            onClick={() =>
              void (gate === "criar" ? signUpPassword() : signInPassword())
            }
            className={`w-full ${vt.btnGhost}`}
          >
            {loading ? (
              <Loader2 className="size-4 animate-spin" strokeWidth={1.5} />
            ) : gate === "criar" ? (
              "Criar conta com e-mail"
            ) : (
              "Entrar com senha"
            )}
          </button>

          {gate === "entrar" && (
            <>
              <div className="relative py-1 text-center text-[11px] uppercase tracking-wider text-zinc-400">
                <span className="bg-transparent px-2">ou código por e-mail</span>
              </div>
              <button
                type="button"
                disabled={loading || !email.includes("@")}
                onClick={() => void sendEmailOtp()}
                className={`w-full ${vt.btnGhost} text-zinc-600`}
              >
                <Mail className="size-4" strokeWidth={1.5} aria-hidden />
                Enviar código OTP
              </button>
            </>
          )}
        </div>
      )}

      {step === "email_otp" && (
        <div className="space-y-3">
          <p className="text-sm text-zinc-500">
            Digite o código de 6 dígitos enviado para {email.trim()}.
          </p>
          <input
            value={otp}
            onChange={(e) =>
              setOtp(e.target.value.replace(/\D+/g, "").slice(0, 8))
            }
            inputMode="numeric"
            placeholder="••••••"
            className={`${vt.input} font-mono text-lg tracking-[0.35em]`}
            disabled={loading}
          />
          <div className="flex gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                setStep("form");
                setOtp("");
                setMessage(null);
              }}
              className={vt.btnGhost}
            >
              Voltar
            </button>
            <button
              type="button"
              disabled={loading || otp.length < 6}
              onClick={() => void verifyEmailOtp()}
              className={`flex-1 ${vt.btnDark}`}
            >
              {loading ? (
                <Loader2 className="size-4 animate-spin" strokeWidth={1.5} />
              ) : (
                "Confirmar código"
              )}
            </button>
          </div>
        </div>
      )}

      {message && (
        <p className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          <CheckCircle2
            className="mt-0.5 size-4 shrink-0"
            strokeWidth={1.5}
            aria-hidden
          />
          {message}
        </p>
      )}
      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
