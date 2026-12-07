"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  LngLatBounds,
  Map as MapLibreMap,
  Marker,
  NavigationControl,
} from "maplibre-gl";
import type { StyleSpecification } from "maplibre-gl";
import type { RadarCliente } from "@/lib/saas/radar-clientes";
import "maplibre-gl/dist/maplibre-gl.css";

type Props = {
  clientes: RadarCliente[];
  selectedKey: string | null;
  onSelect: (key: string) => void;
  clientKey: (cliente: RadarCliente, index: number) => string;
  /** Bump when the Hunter tab becomes visible so resize runs. */
  resizeToken?: number | string;
};

/** Neon emerald — high-chance / no own site */
const NEON_EMERALD = "#34D399";
/** Neon silver — already has site */
const NEON_SILVER = "#E5E7EB";
const INDICATOR_SIZE = 22;
const ACTIVE_INDICATOR_SIZE = 28;
const MAP_HEIGHT_CLASS =
  "relative z-0 h-[520px] w-full overflow-hidden rounded-2xl border border-zinc-800/80";
const CASCADE_MS = 120;

/** CartoDB Dark Matter raster tiles (dark basemap, no vector blue-screen). */
const CARTO_DARK_MATTER_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    "carto-darkmatter": {
      type: "raster",
      tiles: [
        "https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png",
        "https://b.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png",
        "https://c.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png",
        "https://d.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png",
      ],
      tileSize: 256,
      attribution: "© OpenStreetMap · © CARTO",
      maxzoom: 20,
    },
  },
  layers: [
    {
      id: "carto-darkmatter",
      type: "raster",
      source: "carto-darkmatter",
    },
  ],
  glyphs: "https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf",
};

function pinSvg(color: string, active: boolean) {
  const size = active ? ACTIVE_INDICATOR_SIZE : INDICATOR_SIZE;
  const glow = color === NEON_EMERALD ? "rgba(52,211,153,0.85)" : "rgba(229,231,235,0.75)";
  return {
    size,
    html: `<img src="data:image/svg+xml,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24">
      <defs>
        <filter id="neon" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="1.6" result="blur"/>
          <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
      </defs>
      <circle cx="12" cy="12" r="9" fill="${color}" stroke="${active ? "#fff" : glow}" stroke-width="${active ? 3 : 2}" filter="url(#neon)" opacity="0.95"/>
      <circle cx="12" cy="12" r="3.2" fill="#0B0F14" opacity="0.92"/>
    </svg>`,
    )}" width="${size}" height="${size}" alt="" style="display:block;filter:drop-shadow(0 0 6px ${glow});cursor:pointer" />`,
  };
}

export default function HunterGlobalMap({
  clientes,
  selectedKey,
  onSelect,
  clientKey,
  resizeToken,
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markersRef = useRef<Marker[]>([]);
  const [recenterToken, setRecenterToken] = useState(0);
  const [mapReady, setMapReady] = useState(false);
  const [visibleCount, setVisibleCount] = useState(0);

  const points = useMemo(() => {
    return clientes
      .map((c, i) => ({
        key: clientKey(c, i),
        cliente: c,
        lat: c.latitude,
        lng: c.longitude,
      }))
      .filter(
        (
          p,
        ): p is {
          key: string;
          cliente: RadarCliente;
          lat: number;
          lng: number;
        } =>
          typeof p.lat === "number" &&
          typeof p.lng === "number" &&
          Number.isFinite(p.lat) &&
          Number.isFinite(p.lng),
      );
  }, [clientes, clientKey]);

  const cascadeToken = useMemo(
    () => points.map((p) => p.key).join("|"),
    [points],
  );

  useEffect(() => {
    setVisibleCount(0);
    if (points.length === 0) return;
    let cancelled = false;
    let i = 0;
    const tick = () => {
      if (cancelled) return;
      i += 1;
      setVisibleCount(i);
      if (i < points.length) window.setTimeout(tick, CASCADE_MS);
    };
    const start = window.setTimeout(tick, 40);
    return () => {
      cancelled = true;
      window.clearTimeout(start);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cascadeToken]);

  const center = useMemo((): [number, number] => {
    if (points.length === 0) return [-51.9253, -14.235];
    const lng =
      points.reduce((acc, p) => acc + p.lng, 0) / Math.max(1, points.length);
    const lat =
      points.reduce((acc, p) => acc + p.lat, 0) / Math.max(1, points.length);
    return [lng, lat];
  }, [points]);

  // Init MapLibre once — CartoDB Dark Matter
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    let cancelled = false;

    const el = containerRef.current;
    const map = new MapLibreMap({
      container: el,
      style: CARTO_DARK_MATTER_STYLE,
      center,
      zoom: 4.2,
      attributionControl: { compact: true },
    });

    map.addControl(
      new NavigationControl({ visualizePitch: false }),
      "top-left",
    );
    mapRef.current = map;

    const onLoad = () => {
      if (cancelled) return;
      setMapReady(true);
      try {
        map.resize();
      } catch {
        /* disposed */
      }
    };

    map.on("load", onLoad);

    return () => {
      cancelled = true;
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      mapRef.current?.remove();
      mapRef.current = null;
      setMapReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Resize when tab becomes visible
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const run = () => {
      try {
        map.resize();
      } catch {
        /* disposed */
      }
    };
    run();
    const t1 = window.setTimeout(run, 250);
    const t2 = window.setTimeout(run, 600);
    window.addEventListener("resize", run);
    const el = containerRef.current;
    let ro: ResizeObserver | null = null;
    if (el && typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(() => run());
      ro.observe(el);
    }
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener("resize", run);
      ro?.disconnect();
    };
  }, [resizeToken, mapReady]);

  // Sync markers with list
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    const visible = points.slice(0, visibleCount);
    for (const p of visible) {
      const active = p.key === selectedKey;
      const color = p.cliente.semSiteProprio ? NEON_EMERALD : NEON_SILVER;
      const { size, html } = pinSvg(color, active);
      const el = document.createElement("div");
      el.innerHTML = html;
      el.style.width = `${size}px`;
      el.style.height = `${size}px`;
      el.title = `${p.cliente.nome}${p.cliente.semSiteProprio ? " · Alta Chance" : ""}`;
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        onSelect(p.key);
      });
      const marker = new Marker({
        element: el,
        anchor: "center",
        offset: [0, 0],
      })
        .setLngLat([p.lng, p.lat])
        .addTo(map);
      markersRef.current.push(marker);
    }
  }, [points, visibleCount, selectedKey, onSelect, mapReady]);

  // Fit / fly to bounds or selected
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || points.length === 0) return;

    if (points.length === 1) {
      map.flyTo({
        center: [points[0].lng, points[0].lat],
        zoom: 13,
        duration: 1200,
      });
      return;
    }

    const bounds = new LngLatBounds();
    for (const p of points) bounds.extend([p.lng, p.lat]);
    map.fitBounds(bounds, {
      padding: 48,
      maxZoom: 12,
      duration: 1400,
    });
  }, [points, recenterToken, mapReady]);

  // Fly to selected pin (skip first paint)
  const firstSelect = useRef(true);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !selectedKey) return;
    const hit = points.find((p) => p.key === selectedKey);
    if (!hit) return;
    if (firstSelect.current) {
      firstSelect.current = false;
      return;
    }
    map.flyTo({
      center: [hit.lng, hit.lat],
      zoom: Math.max(map.getZoom(), 14),
      duration: 1400,
    });
  }, [selectedKey, points, mapReady]);

  if (points.length === 0) {
    return (
      <div
        className={`flex ${MAP_HEIGHT_CLASS} items-center justify-center bg-[#0B0F14] text-[13px] text-zinc-400`}
      >
        Sem coordenadas — escolha país/nicho e busque.
      </div>
    );
  }

  return (
    <div className={`${MAP_HEIGHT_CLASS} bg-[#0B0F14]`}>
      <div ref={containerRef} className="absolute inset-0 h-full w-full" />
      <button
        type="button"
        onClick={() => setRecenterToken((n) => n + 1)}
        className="absolute right-3 top-3 z-[5] inline-flex h-9 items-center rounded-full border border-zinc-600/80 bg-zinc-900/90 px-3.5 text-[12px] font-semibold text-zinc-100 shadow-sm backdrop-blur hover:bg-zinc-800"
      >
        Centralizar Mapa
      </button>
    </div>
  );
}
