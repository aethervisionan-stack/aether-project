"use client";

import { Check } from "lucide-react";
import { useEffect, useState } from "react";
import {
  UBER_DEMO_NOTICE,
  UBER_DEMO_TRACKING_STEPS,
  type UberDemoTrackingStep,
} from "@/lib/saas/uber-direct-constants";

type Props = {
  deliveryId: string;
  siteId?: string;
  demo?: boolean;
  trackingUrl?: string | null;
  initialStepIndex?: number;
  className?: string;
  /** Auto-advance interval for local demo UI (ms). */
  intervalMs?: number;
};

export function UberDirectTracking({
  deliveryId,
  siteId,
  demo = true,
  trackingUrl,
  initialStepIndex = 0,
  className = "",
  intervalMs = 4000,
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

  return (
    <div
      className={`rounded-2xl border border-zinc-200/80 bg-white p-4 ${className}`}
      role="status"
      aria-live="polite"
    >
      <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-zinc-400">
        Acompanhar Entrega no Mapa
      </p>
      <p className="mt-1 text-[15px] font-semibold text-zinc-900">{status}</p>
      {demo ? (
        <p className="mt-1 text-[12px] leading-relaxed text-zinc-500">
          {UBER_DEMO_NOTICE}
        </p>
      ) : null}
      <ol className="mt-4 space-y-2">
        {UBER_DEMO_TRACKING_STEPS.map((label, i) => {
          const active = i === stepIndex;
          const passed = i < stepIndex;
          return (
            <li key={label} className="flex items-center gap-2.5 text-[13px]">
              <span
                className={`flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                  passed || (active && done)
                    ? "bg-emerald-600 text-white"
                    : active
                      ? "bg-zinc-900 text-white"
                      : "bg-zinc-100 text-zinc-400"
                }`}
              >
                {passed || (active && done) ? (
                  <Check className="size-3" strokeWidth={2.4} aria-hidden />
                ) : (
                  i + 1
                )}
              </span>
              <span
                className={
                  active
                    ? "font-medium text-zinc-900"
                    : passed
                      ? "text-zinc-600"
                      : "text-zinc-400"
                }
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
          className="mt-3 inline-flex text-[13px] font-semibold text-zinc-900 underline underline-offset-2"
        >
          Link de Rastreio em Tempo Real
        </a>
      ) : null}
    </div>
  );
}
