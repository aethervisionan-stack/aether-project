"use client";

import { useEffect, useState } from "react";
import { MerchantMetricsCalendar } from "@/components/MerchantMetricsCalendar";
import { msUntilNextRollover } from "@/lib/metrics-date-bounds";
import type {
  OpenSession,
  PerformanceAppointment,
  PerformanceOrder,
} from "@/lib/saas/store-performance";

type Props = {
  siteId: string;
  sessions: OpenSession[];
  appointments: PerformanceAppointment[];
  rolloverHour: number;
  rolloverSaving?: boolean;
  onRolloverHourChange: (hour: number) => void;
};

export function DesempenhoFaturamento({
  siteId,
  sessions,
  appointments,
  rolloverHour,
  rolloverSaving = false,
  onRolloverHourChange,
}: Props) {
  const [orders, setOrders] = useState<PerformanceOrder[]>([]);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(
          `/api/lojista/pedidos?siteId=${encodeURIComponent(siteId)}`,
          { cache: "no-store" },
        );
        const data = (await res.json()) as { orders?: PerformanceOrder[] };
        if (!cancelled && res.ok) setOrders(Array.isArray(data.orders) ? data.orders : []);
      } catch {
        if (!cancelled) setOrders([]);
      }
    })();
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    let rolloverTimer = 0;
    const armRollover = () => {
      rolloverTimer = window.setTimeout(() => {
        setNow(new Date());
        armRollover();
      }, msUntilNextRollover(new Date(), rolloverHour));
    };
    armRollover();
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.clearTimeout(rolloverTimer);
    };
  }, [siteId, rolloverHour]);

  return (
    <MerchantMetricsCalendar
      orders={orders}
      appointments={appointments}
      sessions={sessions}
      now={now}
      rolloverHour={rolloverHour}
      rolloverSaving={rolloverSaving}
      onRolloverHourChange={onRolloverHourChange}
    />
  );
}
