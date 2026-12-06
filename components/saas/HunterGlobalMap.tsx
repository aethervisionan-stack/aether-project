"use client";

import { useEffect, useMemo } from "react";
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
