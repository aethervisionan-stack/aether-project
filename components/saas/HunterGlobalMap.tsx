"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  CircleMarker,
  MapContainer,
  TileLayer,
  Tooltip,
  useMap,
} from "react-leaflet";
import createGlobe from "cobe";
import type { RadarCliente } from "@/lib/saas/radar-clientes";
import "leaflet/dist/leaflet.css";

type Props = {
  clientes: RadarCliente[];
  selectedKey: string | null;
  onSelect: (key: string) => void;
  clientKey: (cliente: RadarCliente, index: number) => string;
};

const EMERALD = "#059669";
const GRAPHITE = "#3F3F46";

type Phase = "globe" | "map";

function FitBounds({
  points,
}: {
  points: { lat: number; lng: number }[];
}) {
  const map = useMap();
  useEffect(() => {
    if (points.length === 0) return;
    if (points.length === 1) {
      map.setView([points[0].lat, points[0].lng], 14, { animate: true });
      return;
    }
    const lats = points.map((p) => p.lat);
    const lngs = points.map((p) => p.lng);
    map.fitBounds(
      [
        [Math.min(...lats), Math.min(...lngs)],
        [Math.max(...lats), Math.max(...lngs)],
      ],
      { padding: [36, 36], maxZoom: 15, animate: true },
    );
  }, [map, points]);
  return null;
}

function FlyToSelected({
  lat,
  lng,
}: {
  lat: number | null;
  lng: number | null;
}) {
  const map = useMap();
  useEffect(() => {
    if (lat == null || lng == null) return;
    map.flyTo([lat, lng], Math.max(map.getZoom(), 14), { duration: 0.6 });
  }, [lat, lng, map]);
  return null;
}

function OrbitalGlobe({
  targetLat,
  targetLng,
  onArrived,
}: {
  targetLat: number;
  targetLng: number;
  onArrived: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const phiRef = useRef(0);
  const arrivedRef = useRef(false);
  const focusRef = useRef({ lat: targetLat, lng: targetLng });
  const onArrivedRef = useRef(onArrived);
  focusRef.current = { lat: targetLat, lng: targetLng };
  onArrivedRef.current = onArrived;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    arrivedRef.current = false;

    const onResize = () => {
      if (!canvas.parentElement) return;
      const width = canvas.parentElement.offsetWidth;
      canvas.width = width * 2;
      canvas.height = width * 2;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${width}px`;
    };
    window.addEventListener("resize", onResize);
    onResize();

    const start = performance.now();
    const FLY_MS = 2200;
    const HOLD_MS = 500;

    const globe = createGlobe(canvas, {
      devicePixelRatio: 2,
      width: canvas.width,
      height: canvas.height,
      phi: 0,
      theta: 0.25,
      dark: 1,
      diffuse: 1.15,
      mapSamples: 16_000,
      mapBrightness: 6.2,
      baseColor: [0.12, 0.14, 0.16],
      markerColor: [0.02, 0.75, 0.45],
      glowColor: [0.08, 0.18, 0.16],
      markers: [
        {
          location: [focusRef.current.lat, focusRef.current.lng],
          size: 0.09,
        },
      ],
    });

    let raf = 0;
    const tick = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / FLY_MS);
      const ease = 1 - Math.pow(1 - t, 3);
      const { lat, lng } = focusRef.current;
      const targetPhi = ((lng + 90) * Math.PI) / 180;
      const targetTheta = (lat * Math.PI) / 180;
      phiRef.current += 0.004 * (1 - ease * 0.85);
      globe.update({
        width: canvas.width,
        height: canvas.height,
        phi: phiRef.current * (1 - ease) + targetPhi * ease,
        theta: 0.25 * (1 - ease) + targetTheta * ease,
        markers: [{ location: [lat, lng], size: 0.06 + ease * 0.06 }],
      });

      if (!arrivedRef.current && elapsed >= FLY_MS + HOLD_MS) {
        arrivedRef.current = true;
        onArrivedRef.current();
        return;
      }
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);

    return () => {
      window.removeEventListener("resize", onResize);
      window.cancelAnimationFrame(raf);
      globe.destroy();
    };
  }, [targetLat, targetLng]);

  return (
    <div className="relative flex h-full min-h-[320px] w-full items-center justify-center overflow-hidden rounded-2xl border border-zinc-200/80 bg-[#0B1220]">
      <div
        className="pointer-events-none absolute inset-0 opacity-70"
        style={{
          background:
            "radial-gradient(ellipse at 50% 35%, rgba(16,185,129,0.18), transparent 55%), radial-gradient(ellipse at 70% 80%, rgba(39,39,42,0.55), transparent 50%)",
        }}
      />
      <canvas
        ref={canvasRef}
        className="relative z-[1] max-h-[min(520px,70vh)] max-w-full"
        aria-label="Globo orbital Hunter Global"
      />
      <p className="pointer-events-none absolute bottom-4 left-0 right-0 z-[2] text-center text-[12px] font-medium tracking-wide text-emerald-100/80">
        Localizando cidade…
      </p>
    </div>
  );
}

export default function HunterGlobalMap({
  clientes,
  selectedKey,
  onSelect,
  clientKey,
}: Props) {
  const points = useMemo(() => {
    return clientes
      .map((c, i) => ({
        key: clientKey(c, i),
        cliente: c,
        lat: c.latitude,
        lng: c.longitude,
      }))
      .filter(
        (p): p is { key: string; cliente: RadarCliente; lat: number; lng: number } =>
          typeof p.lat === "number" &&
          typeof p.lng === "number" &&
          Number.isFinite(p.lat) &&
          Number.isFinite(p.lng),
      );
  }, [clientes, clientKey]);

  const center = useMemo((): [number, number] => {
    if (points.length === 0) return [-14.235, -51.9253];
    const lat =
      points.reduce((acc, p) => acc + p.lat, 0) / Math.max(1, points.length);
    const lng =
      points.reduce((acc, p) => acc + p.lng, 0) / Math.max(1, points.length);
    return [lat, lng];
  }, [points]);

  const [phase, setPhase] = useState<Phase>("globe");
  const [visibleCount, setVisibleCount] = useState(0);
  const clientsSig = useMemo(
    () => points.map((p) => p.key).join("|"),
    [points],
  );

  useEffect(() => {
    if (points.length === 0) {
      setPhase("globe");
      setVisibleCount(0);
      return;
    }
    setPhase("globe");
    setVisibleCount(0);
  }, [clientsSig, points.length]);

  useEffect(() => {
    if (phase !== "map" || points.length === 0) return;
    setVisibleCount(0);
    let i = 0;
    const id = window.setInterval(() => {
      i += 1;
      setVisibleCount(i);
      if (i >= points.length) window.clearInterval(id);
    }, 90);
    return () => window.clearInterval(id);
  }, [phase, clientsSig, points.length]);

  const selected = points.find((p) => p.key === selectedKey) || null;
  const visiblePoints = points.slice(0, Math.max(visibleCount, phase === "map" ? 0 : 0));

  if (points.length === 0) {
    return (
      <div className="flex h-full min-h-[320px] w-full items-center justify-center overflow-hidden rounded-2xl border border-zinc-200/80 bg-[#F5F5F7] text-[13px] text-zinc-500">
        Sem coordenadas para plotar — busque uma cidade.
      </div>
    );
  }

  if (phase === "globe") {
    return (
      <OrbitalGlobe
        targetLat={center[0]}
        targetLng={center[1]}
        onArrived={() => setPhase("map")}
      />
    );
  }

  return (
    <div className="h-full min-h-[320px] w-full overflow-hidden rounded-2xl border border-zinc-200/80 bg-[#F5F5F7]">
      <MapContainer
        center={center}
        zoom={12}
        scrollWheelZoom
        className="h-full min-h-[320px] w-full"
        style={{ height: "100%", width: "100%", minHeight: 320 }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <FitBounds points={visiblePoints.map((p) => ({ lat: p.lat, lng: p.lng }))} />
        <FlyToSelected
          lat={selected?.lat ?? null}
          lng={selected?.lng ?? null}
        />
        {visiblePoints.map((p) => {
          const active = p.key === selectedKey;
          const color = p.cliente.semSiteProprio ? EMERALD : GRAPHITE;
          return (
            <CircleMarker
              key={p.key}
              center={[p.lat, p.lng]}
              radius={active ? 11 : 8}
              pathOptions={{
                color: active ? "#18181B" : color,
                fillColor: color,
                fillOpacity: active ? 0.95 : 0.8,
                weight: active ? 3 : 1.5,
              }}
              eventHandlers={{
                click: () => onSelect(p.key),
              }}
            >
              <Tooltip direction="top" offset={[0, -8]} opacity={0.95}>
                <span className="text-[12px] font-medium">
                  {p.cliente.nome}
                  {p.cliente.semSiteProprio ? " · Alta Chance" : ""}
                </span>
              </Tooltip>
            </CircleMarker>
          );
        })}
      </MapContainer>
    </div>
  );
}
