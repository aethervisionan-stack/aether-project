"use client";

import { useEffect, useRef } from "react";
import { resolveAnimatedEngineId } from "@/lib/store-backgrounds";

/**
 * Mobile-safe ~60fps page atmospheres (CSS + light canvas).
 * Respects prefers-reduced-motion.
 * Niche aliases (anim_brasa_burger, anim_mint_pet, …) map to base engines.
 */
export function AnimatedPageBackground({
  themeId,
}: {
  themeId: string;
}) {
  const engine = resolveAnimatedEngineId(themeId);
  if (engine === "anim_brasa") return <BrasaFaiscas />;
  if (engine === "anim_brilho") return <BrilhoDourado />;
  if (engine === "anim_ondas") return <OndasRoxas />;
  if (engine === "anim_aurora") return <AuroraGradiente />;
  if (engine === "anim_vapor") return <VaporSuave />;
  if (engine === "anim_petal") return <PetalasSoft />;
  if (engine === "anim_mint") return <MintDrift />;
  if (engine === "anim_slate") return <SlateDrift />;
  if (engine === "anim_smoke") return <SmokeSoft />;
  if (engine === "anim_ember") return <EmberPulse />;
  if (engine === "anim_bubbles") return <BubblesSoft />;
  if (engine === "anim_glitter") return <GlitterSoft />;
  if (engine === "anim_spotlight") return <SpotlightSweep />;
  return null;
}

function BrasaFaiscas() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let running = true;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    type Spark = {
      x: number;
      y: number;
      vx: number;
      vy: number;
      life: number;
      size: number;
    };
    const sparks: Spark[] = [];
    const max = reduce ? 12 : 36;

    function resize() {
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas!.width = Math.floor(w * dpr);
      canvas!.height = Math.floor(h * dpr);
      canvas!.style.width = `${w}px`;
      canvas!.style.height = `${h}px`;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener("resize", resize);

    function spawn() {
      sparks.push({
        x: Math.random() * window.innerWidth,
        y: window.innerHeight + 4,
        vx: (Math.random() - 0.5) * 0.6,
        vy: -(1.2 + Math.random() * 2.2),
        life: 1,
        size: 1 + Math.random() * 2.2,
      });
    }

    let last = performance.now();
    function frame(now: number) {
      if (!running) return;
      const dt = Math.min(32, now - last) / 16.67;
      last = now;
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx!.clearRect(0, 0, w, h);

      const g = ctx!.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#1C0A00");
      g.addColorStop(0.55, "#431407");
      g.addColorStop(1, "#7C2D12");
      ctx!.fillStyle = g;
      ctx!.fillRect(0, 0, w, h);

      if (!reduce && sparks.length < max && Math.random() < 0.45) spawn();
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.life -= 0.008 * dt;
        if (s.life <= 0 || s.y < -10) {
          sparks.splice(i, 1);
          continue;
        }
        ctx!.beginPath();
        ctx!.fillStyle = `rgba(251,146,60,${Math.max(0, s.life)})`;
        ctx!.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx!.fill();
      }

      raf = requestAnimationFrame(frame);
    }

    if (reduce) {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#1C0A00");
      g.addColorStop(1, "#7C2D12");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    } else {
      raf = requestAnimationFrame(frame);
    }

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas
      ref={ref}
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 h-full w-full"
    />
  );
}

function BrilhoDourado() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#1C1917]"
    >
      <div className="studio-anim-brilho absolute inset-0" />
      <div className="studio-anim-brilho-glow absolute inset-0" />
    </div>
  );
}

function OndasRoxas() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#2E1065]"
    >
      <svg
        className="absolute inset-0 h-full w-full"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <linearGradient id="ondasGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#7C3AED" />
            <stop offset="50%" stopColor="#DB2777" />
            <stop offset="100%" stopColor="#4C1D95" />
          </linearGradient>
        </defs>
        <rect width="1440" height="900" fill="#2E1065" />
        <path
          className="studio-anim-onda-a"
          fill="url(#ondasGrad)"
          opacity="0.45"
          d="M0,600 C240,520 480,680 720,600 C960,520 1200,560 1440,500 L1440,900 L0,900 Z"
        />
        <path
          className="studio-anim-onda-b"
          fill="#A855F7"
          opacity="0.28"
          d="M0,650 C300,580 560,720 820,640 C1080,560 1260,620 1440,580 L1440,900 L0,900 Z"
        />
      </svg>
    </div>
  );
}

function AuroraGradiente() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#020617]"
    >
      <div className="studio-anim-aurora absolute inset-[-20%]" />
    </div>
  );
}

function VaporSuave() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#1C1917]"
    >
      <div className="studio-anim-vapor absolute inset-0" />
      <div className="studio-anim-vapor-b absolute inset-0" />
    </div>
  );
}

function PetalasSoft() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#4C0519]"
    >
      <div className="studio-anim-petal absolute inset-0" />
      <div className="studio-anim-petal-glow absolute inset-0" />
    </div>
  );
}

function MintDrift() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#042F2E]"
    >
      <div className="studio-anim-mint absolute inset-[-15%]" />
    </div>
  );
}

function SlateDrift() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#0F172A]"
    >
      <div className="studio-anim-slate absolute inset-[-15%]" />
    </div>
  );
}

function SmokeSoft() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#0C0A09]"
    >
      <div className="studio-anim-smoke absolute inset-0" />
      <div className="studio-anim-smoke-b absolute inset-0" />
    </div>
  );
}

function EmberPulse() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let running = true;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    function resize() {
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas!.width = Math.floor(w * dpr);
      canvas!.height = Math.floor(h * dpr);
      canvas!.style.width = `${w}px`;
      canvas!.style.height = `${h}px`;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener("resize", resize);

    let t = 0;
    function frame() {
      if (!running) return;
      const w = window.innerWidth;
      const h = window.innerHeight;
      t += 0.016;
      ctx!.clearRect(0, 0, w, h);
      const g = ctx!.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#1C0A00");
      g.addColorStop(1, "#9A3412");
      ctx!.fillStyle = g;
      ctx!.fillRect(0, 0, w, h);
      if (!reduce) {
        const pulse = 0.35 + Math.sin(t * 1.4) * 0.12;
        const rg = ctx!.createRadialGradient(
          w * 0.5,
          h * 0.78,
          10,
          w * 0.5,
          h * 0.78,
          Math.max(w, h) * 0.45,
        );
        rg.addColorStop(0, `rgba(251,146,60,${pulse})`);
        rg.addColorStop(1, "rgba(251,146,60,0)");
        ctx!.fillStyle = rg;
        ctx!.fillRect(0, 0, w, h);
      }
      raf = requestAnimationFrame(frame);
    }

    if (reduce) {
      frame();
    } else {
      raf = requestAnimationFrame(frame);
    }

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas
      ref={ref}
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 h-full w-full"
    />
  );
}

function BubblesSoft() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#3B0764]"
    >
      <div className="studio-anim-bubbles absolute inset-0" />
      <div className="studio-anim-bubbles-b absolute inset-0" />
    </div>
  );
}

function GlitterSoft() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#4C0519]"
    >
      <div className="studio-anim-glitter absolute inset-0" />
      <div className="studio-anim-glitter-glow absolute inset-0" />
    </div>
  );
}

function SpotlightSweep() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#0F172A]"
    >
      <div className="studio-anim-spotlight absolute inset-0" />
    </div>
  );
}
