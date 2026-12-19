"use client";

import { ArrowRight, Sparkles } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Icon3D } from "@/components/ui/Icon3D";
import { vt } from "@/components/saas/VitrineShell";
import { readAfiliadoRefClient } from "@/lib/saas/afiliados";

const NICHOS = [
  { id: "hamburgueria", label: "Hamburgueria" },
  { id: "pizzaria", label: "Pizzaria" },
  { id: "sushi", label: "Sushi" },
  { id: "acai", label: "Açaí" },
  { id: "bebidas", label: "Disk Bebidas" },
  { id: "marmitaria", label: "Marmitaria" },
  { id: "salao", label: "Salão & Beleza" },
  { id: "barbearia", label: "Barbearia" },
  { id: "loja", label: "Outro negócio" },
];

export function HandsOnStudioSection() {
  const [nome, setNome] = useState("");
  const [nicho, setNicho] = useState("hamburgueria");

  function openStudio(event?: FormEvent) {
    event?.preventDefault();
    const qs = new URLSearchParams();
    qs.set("modo", "studio");
    if (nome.trim()) qs.set("nome", nome.trim());
    if (nicho) qs.set("nicho", nicho);
    const ref = readAfiliadoRefClient();
    if (ref) qs.set("ref", ref);
    window.location.href = `/criar-loja?${qs.toString()}`;
  }

  return (
    <section
      id="estudio-maos"
      aria-label="Modele sua loja com as próprias mãos"
      className={`${vt.darkSection} scroll-mt-24`}
    >
      <div className={`${vt.container} py-16 md:py-24`}>
        <div className="mx-auto max-w-3xl text-center">
          <span className={`${vt.glassBadgeDark} mx-auto inline-flex items-center gap-2`}>
            <Icon3D icon={Sparkles} variant="emerald" />
            NOVO · ESTÚDIO INTERATIVO AO VIVO
          </span>
          <h2 className={`mt-4 ${vt.darkHeading}`}>
            Modele sua loja com as próprias mãos antes de pagar
          </h2>
          <p className={vt.darkLead}>
            Abra o estúdio ao vivo, troque a capa 4K, suba um print do seu
            cardápio para a IA montar os itens, edite preços e complementos
            tocando direto na tela — e publique só quando ficar apaixonado
            pelo resultado.
          </p>
        </div>

        <form
          onSubmit={openStudio}
          className="mx-auto mt-12 max-w-3xl rounded-3xl border border-white/15 bg-white/[0.06] p-6 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.7)] backdrop-blur-xl sm:p-8"
        >
          <label className="block text-[13px] font-medium text-white/70">
            Nome do negócio
            <input
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Ex.: Burger do Zé"
              className="mt-2 h-12 w-full rounded-xl border border-white/15 bg-black/30 px-3.5 text-base font-medium text-white outline-none placeholder:text-white/35 focus:border-white/40"
            />
          </label>
          <fieldset className="mt-6">
            <legend className="text-[13px] font-medium text-white/70">Nicho</legend>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {NICHOS.map((item) => {
                const selected = nicho === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setNicho(item.id)}
                    className={`min-h-11 rounded-2xl border px-3 text-[13px] font-semibold transition ${
                      selected
                        ? "border-white/40 bg-white text-zinc-950"
                        : "border-white/15 bg-black/20 text-white/80 hover:bg-white/10"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <button
            type="submit"
            className="group mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-white px-5 text-center text-[15px] font-semibold text-zinc-950 transition hover:bg-zinc-100"
          >
            <Icon3D icon={Sparkles} size="sm" />
            Abrir Estúdio & Modelar Minha Loja Agora
            <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
          </button>
          <p className="mt-3 text-center text-[12px] leading-relaxed text-white/45">
            Você cai direto na prévia, no modo Estúdio Mãos na Massa. Express,
            completo e criação manual continuam nos planos abaixo.
          </p>
        </form>
      </div>
    </section>
  );
}
