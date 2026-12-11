"use client";

import { ArrowRight } from "lucide-react";
import { useState, type FormEvent } from "react";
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
      <div className={`${vt.container} ${vt.sectionPad}`}>
        <div className="mx-auto max-w-3xl text-center">
          <span className={`${vt.glassBadgeDark} mx-auto`}>
            🎨 NOVO · ESTÚDIO INTERATIVO AO VIVO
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
          className="mx-auto mt-10 max-w-xl rounded-3xl border border-white/15 bg-white/[0.06] p-5 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.7)] backdrop-blur-xl sm:p-7"
        >
          <label className="block text-[13px] font-medium text-white/70">
            Nome do negócio
            <input
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Ex.: Burger do Zé"
              className="mt-1.5 h-12 w-full rounded-xl border border-white/15 bg-black/30 px-3.5 text-[15px] font-medium text-white outline-none placeholder:text-white/35 focus:border-white/40"
            />
          </label>
          <label className="mt-4 block text-[13px] font-medium text-white/70">
            Nicho
            <select
              value={nicho}
              onChange={(e) => setNicho(e.target.value)}
              className="mt-1.5 h-12 w-full rounded-xl border border-zinc-300 bg-white px-3.5 text-[15px] font-semibold text-zinc-950 outline-none"
              style={{ color: "#09090b", backgroundColor: "#ffffff" }}
            >
              {NICHOS.map((item) => (
                <option
                  key={item.id}
                  value={item.id}
                  className="bg-white font-semibold text-zinc-950"
                  style={{ color: "#09090b", backgroundColor: "#ffffff" }}
                >
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            className={`mt-5 w-full ${vt.btnBlackGlass}`}
          >
            ✋ Abrir Estúdio & Modelar Minha Loja Agora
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
