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

const EMERALD = "#059669";
const GRAPHITE = "#3F3F46";
const MAP_HEIGHT_CLASS =
  "relative z-0 h-[460px] w-full overflow-hidden rounded-2xl border border-zinc-200 lg:h-[560px]";
const CARTO_VOYAGER_STYLE =
  "https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json";
const DEMO_STYLE = "https://demotiles.maplibre.org/style.json";
const CASCADE_MS = 120;

function pinSvg(color: string, active: boolean) {
  const size = active ? 28 : 22;
  return {
    size,
    html: `<img src="data:image/svg+xml,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="9" fill="${color}" stroke="${active ? "#18181B" : "#fff"}" stroke-width="${active ? 3 : 2}"/>
      <circle cx="12" cy="12" r="3.2" fill="#fff" opacity="0.95"/>
    </svg>`,
    )}" width="${size}" height="${size}" alt="" style="display:block;filter:drop-shadow(0 2px 4px rgba(0,0,0,.25));cursor:pointer" />`,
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

  // Init MapLibre once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    let cancelled = false;
    let map: MapLibreMap | null = null;

    const boot = async () => {
      const el = containerRef.current;
      if (!el) return;
      try {
        map = new MapLibreMap({
          container: el,
          style: CARTO_VOYAGER_STYLE,
          center,
          zoom: 4.2,
          attributionControl: { compact: true },
        });
      } catch {
        map = new MapLibreMap({
          container: el,
          style: DEMO_STYLE,
          center,
          zoom: 4.2,
          attributionControl: { compact: true },
        });
      }

      const live = map;
      live.addControl(
        new NavigationControl({ visualizePitch: false }),
        "top-left",
      );
      mapRef.current = live;

      const onLoad = () => {
        if (cancelled) return;
        setMapReady(true);
        try {
          live.resize();
        } catch {
          /* disposed */
        }
      };

      live.on("load", onLoad);
      live.on("error", () => {
        // Style fetch failure → demotiles fallback once
        if (cancelled) return;
        try {
          live.setStyle(DEMO_STYLE);
        } catch {
          /* ignore */
        }
      });
    };

    void boot();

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
      const color = p.cliente.semSiteProprio ? EMERALD : GRAPHITE;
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
      const marker = new Marker({ element: el, anchor: "center" })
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
        className={`flex ${MAP_HEIGHT_CLASS} items-center justify-center bg-[#F5F5F7] text-[13px] text-zinc-500`}
      >
        Sem coordenadas — escolha país/nicho e busque.
      </div>
    );
  }

  return (
    <div className={`${MAP_HEIGHT_CLASS} bg-[#F5F5F7]`}>
      <div ref={containerRef} className="absolute inset-0 h-full w-full" />
      <button
        type="button"
        onClick={() => setRecenterToken((n) => n + 1)}
        className="absolute right-3 top-3 z-[5] inline-flex h-9 items-center rounded-full border border-zinc-200/90 bg-white/95 px-3.5 text-[12px] font-semibold text-zinc-800 shadow-sm backdrop-blur hover:bg-white"
      >
        Centralizar Mapa
      </button>
    </div>
  );
}
