"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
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
  /** Bump when the Hunter tab becomes visible so resize/invalidateSize runs. */
  resizeToken?: number | string;
};

/** Emerald — high-chance / no own site */
const PIN_EMERALD = "#059669";
/** Graphite — already has site */
const PIN_GRAPHITE = "#3F3F46";
const INDICATOR_SIZE = 22;
const ACTIVE_INDICATOR_SIZE = 28;
const CASCADE_MS = 120;
const MAP_INLINE_STYLE: CSSProperties = {
  height: 520,
  minHeight: 520,
  width: "100%",
};

/**
 * Crisp OSM raster basemap — no dark_all, no CSS invert / hue-rotate.
 * MapLibre `resize()` is the invalidateSize equivalent.
 */
const OSM_RASTER_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: "raster",
      tiles: [
        "https://a.tile.openstreetmap.org/{z}/{x}/{y}.png",
        "https://b.tile.openstreetmap.org/{z}/{x}/{y}.png",
        "https://c.tile.openstreetmap.org/{z}/{x}/{y}.png",
      ],
      tileSize: 256,
      attribution: "© OpenStreetMap contributors",
      maxzoom: 19,
    },
  },
  layers: [
    {
      id: "osm",
      type: "raster",
      source: "osm",
    },
  ],
  glyphs: "https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf",
};

function pinSvg(color: string, active: boolean) {
  const size = active ? ACTIVE_INDICATOR_SIZE : INDICATOR_SIZE;
  const ring = active ? "#18181B" : "rgba(255,255,255,0.95)";
  return {
    size,
    html: `<img src="data:image/svg+xml,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="9" fill="${color}" stroke="${ring}" stroke-width="${active ? 2.5 : 2}" opacity="0.98"/>
      <circle cx="12" cy="12" r="3" fill="#FAFAFA" opacity="0.95"/>
    </svg>`,
    )}" width="${size}" height="${size}" alt="" style="display:block;cursor:pointer;filter:drop-shadow(0 1px 2px rgba(24,24,27,0.28))" />`,
  };
}

/** Wait until the container has a real layout width (rAF + 150ms). */
function waitForClientWidth(
  el: HTMLElement,
  opts?: { timeoutMs?: number },
): Promise<number> {
  const timeoutMs = opts?.timeoutMs ?? 4_000;
  return new Promise((resolve) => {
    const started = performance.now();
    const tick = () => {
      const w = el.clientWidth;
      if (w > 0) {
        window.setTimeout(() => resolve(el.clientWidth), 150);
        return;
      }
      if (performance.now() - started > timeoutMs) {
        resolve(el.clientWidth);
        return;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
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

  // Init MapLibre once — wait for clientWidth > 0 (rAF + 150ms)
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    let cancelled = false;
    const el = containerRef.current;

    void (async () => {
      await waitForClientWidth(el);
      if (cancelled || mapRef.current || !containerRef.current) return;

      const map = new MapLibreMap({
        container: containerRef.current,
        style: OSM_RASTER_STYLE,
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
    })();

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

  // ResizeObserver → invalidateSize (MapLibre resize) when tab/layout changes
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
      const color = p.cliente.semSiteProprio ? PIN_EMERALD : PIN_GRAPHITE;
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

  return (
    <div
      className="relative z-0 overflow-hidden rounded-2xl border border-zinc-200 bg-[#FAFAFA]"
      style={MAP_INLINE_STYLE}
    >
      <div
        ref={containerRef}
        className="absolute inset-0"
        style={{ height: "100%", width: "100%", minHeight: 520 }}
      />
      {points.length === 0 ? (
        <div className="absolute inset-0 z-[2] flex items-center justify-center bg-[#FAFAFA] text-[13px] text-zinc-500">
          Sem coordenadas — escolha país/nicho e busque.
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setRecenterToken((n) => n + 1)}
          className="absolute right-3 top-3 z-[5] inline-flex h-9 items-center rounded-full border border-zinc-200 bg-white/95 px-3.5 text-[12px] font-semibold text-zinc-800 shadow-sm backdrop-blur hover:bg-zinc-50"
        >
          Centralizar Mapa
        </button>
      )}
    </div>
  );
}
