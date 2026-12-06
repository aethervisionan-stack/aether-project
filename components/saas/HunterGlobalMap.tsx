"use client";

import { useEffect, useMemo, useRef } from "react";
import {
  CircleMarker,
  MapContainer,
  TileLayer,
  Tooltip,
  useMap,
} from "react-leaflet";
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
const MAP_HEIGHT_CLASS = "h-[420px] w-full lg:h-[640px]";
const CARTO_URL =
  "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png";
const CARTO_ATTR =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/attributions">CARTO</a>';

function InvalidateSize() {
  const map = useMap();
  useEffect(() => {
    const run = () => {
      try {
        map.invalidateSize({ animate: false });
      } catch {
        /* map may be disposed */
      }
    };
    run();
    const t1 = window.setTimeout(run, 80);
    const t2 = window.setTimeout(run, 320);
    window.addEventListener("resize", run);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener("resize", run);
    };
  }, [map]);
  return null;
}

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
  const first = useRef(true);
  useEffect(() => {
    if (lat == null || lng == null) return;
    if (first.current) {
      first.current = false;
      return;
    }
    map.flyTo([lat, lng], Math.max(map.getZoom(), 14), { duration: 1.8 });
  }, [lat, lng, map]);
  return null;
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

  const selected = points.find((p) => p.key === selectedKey) || null;

  if (points.length === 0) {
    return (
      <div
        className={`flex ${MAP_HEIGHT_CLASS} items-center justify-center overflow-hidden rounded-2xl border border-zinc-200/80 bg-[#F5F5F7] text-[13px] text-zinc-500`}
      >
        Sem coordenadas para plotar — busque uma cidade.
      </div>
    );
  }

  return (
    <div
      className={`${MAP_HEIGHT_CLASS} overflow-hidden rounded-2xl border border-zinc-200/80 bg-[#F5F5F7]`}
    >
      <MapContainer
        center={center}
        zoom={12}
        scrollWheelZoom
        className={MAP_HEIGHT_CLASS}
        style={{ height: "100%", width: "100%" }}
      >
        <TileLayer attribution={CARTO_ATTR} url={CARTO_URL} />
        <InvalidateSize />
        <FitBounds points={points.map((p) => ({ lat: p.lat, lng: p.lng }))} />
        <FlyToSelected
          lat={selected?.lat ?? null}
          lng={selected?.lng ?? null}
        />
        {points.map((p) => {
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
