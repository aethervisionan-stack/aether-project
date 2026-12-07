"use client";

import {
  ArrowLeft,
  ArrowRight,
  Loader2,
  Check,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { VitrineShellHeader, vt } from "@/components/saas/VitrineShell";
import { DomainAvailabilityField } from "@/components/saas/DomainAvailabilityField";
import { DomainTipoSelector } from "@/components/saas/DomainTipoSelector";
import { ConversionPalettes } from "@/components/saas/ConversionPalettes";
import {
  inferTipoDominioFromFqdn,
  parseTipoDominio,
  resolveDominioFqdn,
  sanitizeDomainSlug,
  type TipoDominio,
} from "@/lib/saas/domain";
import {
  isPaletaPreset,
  paletteFromPreset,
  type PaletaPreset,
} from "@/lib/saas/personalization";
import { isAfiliadoCodigoAtivo } from "@/lib/saas/afiliados";
import { getNichoPrevia } from "@/lib/saas/previas";
import type { SiteRecord } from "@/lib/saas/types";

const STEPS = [
  { id: 1, label: "Identidade" },
  { id: 2, label: "Contato" },
  { id: 3, label: "Visual" },
] as const;

export function PreviaCompletarWizard({
  initialSite,
  afiliadoRef,
}: {
  initialSite: SiteRecord;
  afiliadoRef: string;
}) {
  const router = useRouter();
  const c = initialSite.conteudo_json;
  const nicho = getNichoPrevia(c.nicho);

  const [step, setStep] = useState(1);
  const [nomeEmpresa, setNomeEmpresa] = useState(initialSite.nome_empresa || "");
  const [descricao, setDescricao] = useState(c.sobreNos || "");
  const [whatsapp, setWhatsapp] = useState(
    initialSite.whatsapp === "5500000000000" ? "" : initialSite.whatsapp || "",
  );
  const [cidade, setCidade] = useState(
    initialSite.cidade === "A definir" ? "" : initialSite.cidade || "",
  );
  const [dominio, setDominio] = useState(
    sanitizeDomainSlug(initialSite.dominio),
  );
  const [tipoDominio, setTipoDominio] = useState<TipoDominio>(() => {
    if (c.tipo_dominio) return parseTipoDominio(c.tipo_dominio);
    return inferTipoDominioFromFqdn(initialSite.dominio);
  });
  const [domainOk, setDomainOk] = useState(true);
  const [paletaPreset, setPaletaPreset] = useState<PaletaPreset>(
    isPaletaPreset(c.paletaPreset) ? c.paletaPreset : nicho.paletaPreset,
  );
  const [corPrimaria, setCorPrimaria] = useState(c.corPrimaria || "#EA1D2C");
  const [corSecundaria, setCorSecundaria] = useState(
    c.corSecundaria || "#F59E0B",
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const progressPct = (step / 3) * 100;

  const canNext = useMemo(() => {
    if (step === 1) return nomeEmpresa.trim().length >= 2;
    if (step === 2) {
      const slugOk =
        sanitizeDomainSlug(dominio).length >= 2 &&
        (tipoDominio === "subdominio_gratis" || domainOk);
      return (
        whatsapp.replace(/\D+/g, "").length >= 10 &&
        cidade.trim().length >= 2 &&
        slugOk
      );
    }
    return true;
  }, [step, nomeEmpresa, whatsapp, cidade, dominio, domainOk, tipoDominio]);

  async function finish() {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/afiliados/previas/completar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteId: initialSite.id,
          nomeEmpresa: nomeEmpresa.trim(),
          descricao: descricao.trim(),
          whatsapp,
          cidade: cidade.trim(),
          dominio: resolveDominioFqdn(dominio, tipoDominio),
          tipo_dominio: tipoDominio,
          corPrimaria,
          corSecundaria,
          paletaPreset,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        previewPath?: string;
        site?: { id: string };
      };
      if (!res.ok) throw new Error(data.error || "Falha ao salvar.");
      const path =
        data.previewPath ||
        `/preview/${data.site?.id || initialSite.id}${
          afiliadoRef ? `?ref=${encodeURIComponent(afiliadoRef)}` : ""
        }`;
      router.push(path);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao completar.");
      setSaving(false);
    }
  }

  return (
    <>
      <VitrineShellHeader
        active="afiliados"
        trailing={
          <Link
            href="/parceiros"
            className="text-[13px] font-medium text-zinc-500 hover:text-zinc-900"
          >
            Voltar
          </Link>
        }
      />
      <main className={`${vt.main} max-w-lg`}>
        <div>
          <p className={vt.label}>Prévia · 3 passos</p>
          <h1 className={`mt-1 ${vt.title}`}>Completar {nomeEmpresa || "prévia"}</h1>
          <p className={`mt-2 ${vt.subtitle}`}>
            Reaproveita nicho {nicho.label}, cores e comissão do parceiro
            {afiliadoRef ? ` (${afiliadoRef})` : ""}.
          </p>
        </div>

        <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/[0.06]">
          <div
            className="h-full rounded-full bg-[#18181B] transition-[width] duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <p className="text-[13px] text-zinc-500">
          Passo {step} de 3 · {STEPS[step - 1].label}
        </p>

        <div className={`${vt.cardFlush} space-y-4 p-5 sm:p-6`}>
          {step === 1 && (
            <>
              <label className="block space-y-1.5">
                <span className={vt.label}>Nome do negócio</span>
                <input
                  value={nomeEmpresa}
                  onChange={(e) => setNomeEmpresa(e.target.value)}
                  className={vt.input}
                  placeholder="Ex.: Padaria Central"
                />
              </label>
              <label className="block space-y-1.5">
                <span className={vt.label}>Nicho</span>
                <input
                  readOnly
                  value={nicho.label}
                  className={`${vt.input} opacity-80`}
                />
              </label>
              <label className="block space-y-1.5">
                <span className={vt.label}>Descrição (opcional)</span>
                <textarea
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  rows={4}
                  className={vt.input}
                  placeholder="Conte em 2–3 frases o diferencial do negócio"
                />
              </label>
            </>
          )}

          {step === 2 && (
            <>
              <label className="block space-y-1.5">
                <span className={vt.label}>WhatsApp</span>
                <input
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  className={vt.input}
                  placeholder="11999999999"
                  inputMode="tel"
                />
              </label>
              <label className="block space-y-1.5">
                <span className={vt.label}>Cidade</span>
                <input
                  value={cidade}
                  onChange={(e) => setCidade(e.target.value)}
                  className={vt.input}
                  placeholder="São Paulo"
                />
              </label>
              <DomainTipoSelector
                value={tipoDominio}
                showAfiliadoEconomics={isAfiliadoCodigoAtivo(afiliadoRef)}
                onChange={(tipo) => {
                  setTipoDominio(tipo);
                  setDomainOk(tipo === "subdominio_gratis");
                }}
              />
              <DomainAvailabilityField
                value={dominio}
                tipoDominio={tipoDominio}
                label={
                  tipoDominio === "subdominio_gratis"
                    ? "Endereço da loja"
                    : "Domínio .com.br"
                }
                onChange={(slug) => {
                  setDominio(slug);
                  setDomainOk(tipoDominio === "subdominio_gratis");
                }}
                onStatusChange={(status) => {
                  setDomainOk(
                    tipoDominio === "subdominio_gratis"
                      ? Boolean(sanitizeDomainSlug(dominio))
                      : status.disponivel === true,
                  );
                }}
              />
            </>
          )}

          {step === 3 && (
            <>
              <p className={vt.label}>Tema / cores</p>
              <ConversionPalettes
                selected={paletaPreset}
                primary={corPrimaria}
                secondary={corSecundaria}
                onSelect={(id) => {
                  const colors = paletteFromPreset(id);
                  setPaletaPreset(id);
                  setCorPrimaria(colors.primary);
                  setCorSecundaria(colors.secondary);
                }}
              />
            </>
          )}
        </div>

        {error ? (
          <p className="rounded-2xl bg-red-50 px-4 py-3 text-[13px] text-red-700">
            {error}
          </p>
        ) : null}

        <div className="flex gap-2">
          <button
            type="button"
            disabled={step === 1 || saving}
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            className={vt.btnGhost}
          >
            <ArrowLeft className="size-4" strokeWidth={1.5} aria-hidden />
            Voltar
          </button>
          {step < 3 ? (
            <button
              type="button"
              disabled={!canNext}
              onClick={() => setStep((s) => Math.min(3, s + 1))}
              className={`flex-1 ${vt.btnDark}`}
            >
              Continuar
              <ArrowRight className="size-4" strokeWidth={1.5} aria-hidden />
            </button>
          ) : (
            <button
              type="button"
              disabled={saving || !canNext}
              onClick={() => void finish()}
              className={`flex-1 ${vt.btnDark}`}
            >
              {saving ? (
                <Loader2 className="size-4 animate-spin" strokeWidth={1.5} aria-hidden />
              ) : (
                <Check className="size-4" strokeWidth={1.5} aria-hidden />
              )}
              Salvar e abrir prévia
            </button>
          )}
        </div>
      </main>
    </>
  );
}
