"use client";

import { useEffect, useState } from "react";
import {
  UBER_DEMO_NOTICE,
  UBER_DEMO_TRACKING_STEPS,
  type UberDemoTrackingStep,
} from "@/lib/saas/uber-direct-constants";
import { Badge } from "@/components/saas/ui";

type Props = {
  deliveryId: string;
  siteId?: string;
  demo?: boolean;
  trackingUrl?: string | null;
  initialStepIndex?: number;
  className?: string;
  /** Auto-advance interval for local demo UI (ms). */
  intervalMs?: number;
  /** Label for own-fleet vs Uber */
  mode?: "uber" | "own";
};

export function UberDirectTracking({
  deliveryId,
  siteId,
  demo = true,
  trackingUrl,
  initialStepIndex = 0,
  className = "",
  intervalMs = 4000,
  mode = "uber",
}: Props) {
  const [stepIndex, setStepIndex] = useState(initialStepIndex);
  const [status, setStatus] = useState<string>(
    UBER_DEMO_TRACKING_STEPS[initialStepIndex] || UBER_DEMO_TRACKING_STEPS[0],
  );

  useEffect(() => {
    if (!deliveryId) return;

    if (demo) {
      const timer = window.setInterval(() => {
        setStepIndex((prev) => {
          const next = Math.min(prev + 1, UBER_DEMO_TRACKING_STEPS.length - 1);
          setStatus(UBER_DEMO_TRACKING_STEPS[next]);
          return next;
        });
      }, intervalMs);
      return () => window.clearInterval(timer);
    }

    const poll = window.setInterval(() => {
      void (async () => {
        try {
          const res = await fetch("/api/uber-direct/delivery", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "tracking",
              deliveryId,
              siteId,
            }),
          });
          const data = (await res.json()) as {
            status?: string;
            tracking_step_index?: number;
            tracking_steps?: UberDemoTrackingStep[];
          };
          if (typeof data.tracking_step_index === "number") {
            setStepIndex(data.tracking_step_index);
          }
          if (data.status) setStatus(data.status);
        } catch {
          /* ignore poll errors */
        }
      })();
    }, Math.max(intervalMs, 5000));

    return () => window.clearInterval(poll);
  }, [deliveryId, demo, intervalMs, siteId]);

  const done = stepIndex >= UBER_DEMO_TRACKING_STEPS.length - 1;
  const progressPct =
    ((stepIndex + (done ? 1 : 0.35)) / UBER_DEMO_TRACKING_STEPS.length) * 100;

  return (
    <div
      className={`rounded-3xl border border-black/5 bg-white p-5 shadow-[0_8px_30px_rgb(0,0,0,0.04)] ${className}`}
      role="status"
      aria-live="polite"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[12px] font-semibold tracking-tight text-[#6E6E73]">
          Acompanhar entrega
        </p>
        <Badge tone={done ? "success" : "blue"} dot>
          {mode === "own" ? "Entrega própria" : "Entrega automática"}
        </Badge>
      </div>
      <p className="mt-2 text-[17px] font-semibold tracking-tight text-[#1D1D1F]">
        {status}
      </p>
      {demo ? (
        <p className="mt-1 text-[12px] leading-relaxed text-[#6E6E73]">
          {UBER_DEMO_NOTICE}
        </p>
      ) : null}

      <div className="apple-progress mt-4">
        <div
          className="apple-progress-bar"
          style={{ width: `${Math.min(100, progressPct)}%` }}
        />
      </div>

      <ol className="mt-5 space-y-0">
        {UBER_DEMO_TRACKING_STEPS.map((label, i) => {
          const active = i === stepIndex;
          const passed = i < stepIndex;
          const last = i === UBER_DEMO_TRACKING_STEPS.length - 1;
          return (
            <li key={label} className="relative flex gap-3 pb-4 last:pb-0">
              {!last ? (
                <span
                  aria-hidden
                  className={`absolute left-[9px] top-5 h-[calc(100%-8px)] w-px ${
                    passed ? "bg-emerald-500" : "bg-black/10"
                  }`}
                />
              ) : null}
              <span
                className={`relative z-[1] flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold transition-all duration-200 ${
                  passed || (active && done)
                    ? "bg-emerald-500 text-white"
                    : active
                      ? "bg-[#0071E3] text-white shadow-[0_0_0_4px_rgba(0,113,227,0.15)]"
                      : "bg-[#F5F5F7] text-[#6E6E73]"
                }`}
              >
                {passed || (active && done) ? "✓" : i + 1}
              </span>
              <span
                className={`pt-0.5 text-[13px] ${
                  active
                    ? "font-semibold text-[#1D1D1F]"
                    : passed
                      ? "text-[#6E6E73]"
                      : "text-[#6E6E73]/70"
                }`}
              >
                {label}
              </span>
            </li>
          );
        })}
      </ol>
      {trackingUrl ? (
        <a
          href={trackingUrl}
          target="_blank"
          rel="noreferrer"
          className="mt-4 inline-flex text-[13px] font-semibold text-[#0071E3] underline-offset-2 hover:underline"
        >
          Link de Rastreio em Tempo Real
        </a>
      ) : null}
    </div>
  );
}
