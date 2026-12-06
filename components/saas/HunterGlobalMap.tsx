"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import L from "leaflet";
import {
  MapContainer,
  Marker,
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
  /** Bump when the Hunter tab becomes visible so invalidateSize runs. */
  resizeToken?: number | string;
};

const EMERALD = "#059669";
const GRAPHITE = "#3F3F46";
const MAP_HEIGHT_CLASS =
  "relative z-0 h-[460px] w-full overflow-hidden rounded-2xl border border-zinc-200 lg:h-[560px]";
/** Carto Voyager — colorful, readable basemap */
const CARTO_VOYAGER_URL =
  "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png";
const CARTO_ATTR =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/attributions">CARTO</a>';
const LEAFLET_CSS_HREF =
  "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
const CASCADE_MS = 120;

function pinIcon(color: string, active: boolean) {
  const size = active ? 28 : 22;
  const svg = encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="9" fill="${color}" stroke="${active ? "#18181B" : "#fff"}" stroke-width="${active ? 3 : 2}"/>
      <circle cx="12" cy="12" r="3.2" fill="#fff" opacity="0.95"/>
    </svg>`,
  );
  return L.divIcon({
    className: "hunter-pin",
    html: `<img src="data:image/svg+xml,${svg}" width="${size}" height="${size}" alt="" style="display:block;filter:drop-shadow(0 2px 4px rgba(0,0,0,.25))" />`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    tooltipAnchor: [0, -size / 2],
  });
}

function EnsureLeafletCss() {
  useEffect(() => {
    const id = "leaflet-css-1-9-4";
    if (document.getElementById(id)) return;
    const link = document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    link.href = LEAFLET_CSS_HREF;
    link.crossOrigin = "";
    document.head.appendChild(link);
  }, []);
  return null;
}

function InvalidateSize({
  token,
  containerRef,
}: {
  token?: number | string;
  containerRef: RefObject<HTMLDivElement | null>;
}) {
  const map = useMap();
  useEffect(() => {
    const run = () => {
      try {
        map.invalidateSize({ animate: false });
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
  }, [map, token, containerRef]);
  return null;
}

function FitOrFly({
  points,
  flySingle,
  recenterToken,
}: {
  points: { lat: number; lng: number }[];
  flySingle: boolean;
  recenterToken: number;
}) {
  const map = useMap();
  useEffect(() => {
    if (points.length === 0) return;
    if (points.length === 1 || flySingle) {
      map.flyTo([points[0].lat, points[0].lng], 13, { duration: 1.2 });
      return;
    }
    const lats = points.map((p) => p.lat);
    const lngs = points.map((p) => p.lng);
    map.flyToBounds(
      [
        [Math.min(...lats), Math.min(...lngs)],
        [Math.max(...lats), Math.max(...lngs)],
      ],
      { padding: [40, 40], maxZoom: 12, duration: 1.4 },
    );
  }, [map, points, flySingle, recenterToken]);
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
    map.flyTo([lat, lng], Math.max(map.getZoom(), 14), { duration: 1.4 });
  }, [lat, lng, map]);
  return null;
}

export default function HunterGlobalMap({
  clientes,
  selectedKey,
  onSelect,
  clientKey,
  resizeToken,
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [recenterToken, setRecenterToken] = useState(0);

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

  const [visibleCount, setVisibleCount] = useState(0);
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
        className={`flex ${MAP_HEIGHT_CLASS} items-center justify-center bg-[#F5F5F7] text-[13px] text-zinc-500`}
      >
        Sem coordenadas — escolha país/nicho e busque.
      </div>
    );
  }

  return (
    <div ref={containerRef} className={`${MAP_HEIGHT_CLASS} bg-[#F5F5F7]`}>
      <EnsureLeafletCss />
      <button
        type="button"
        onClick={() => setRecenterToken((n) => n + 1)}
        className="absolute right-3 top-3 z-[500] inline-flex h-9 items-center rounded-full border border-zinc-200/90 bg-white/95 px-3.5 text-[12px] font-semibold text-zinc-800 shadow-sm backdrop-blur hover:bg-white"
      >
        Centralizar Mapa
      </button>
      <MapContainer
        center={center}
        zoom={5}
        scrollWheelZoom
        className="h-full w-full"
        style={{ height: "100%", width: "100%" }}
      >
        <TileLayer attribution={CARTO_ATTR} url={CARTO_VOYAGER_URL} />
        <InvalidateSize token={resizeToken} containerRef={containerRef} />
        <FitOrFly
          points={points.map((p) => ({ lat: p.lat, lng: p.lng }))}
          flySingle={points.length <= 3}
          recenterToken={recenterToken}
        />
        <FlyToSelected
          lat={selected?.lat ?? null}
          lng={selected?.lng ?? null}
        />
        {points.slice(0, visibleCount).map((p) => {
          const active = p.key === selectedKey;
          const color = p.cliente.semSiteProprio ? EMERALD : GRAPHITE;
          return (
            <Marker
              key={p.key}
              position={[p.lat, p.lng]}
              icon={pinIcon(color, active)}
              eventHandlers={{
                click: () => onSelect(p.key),
              }}
            >
              <Tooltip direction="top" offset={[0, -10]} opacity={0.95}>
                <span className="text-[12px] font-medium">
                  {p.cliente.nome}
                  {p.cliente.semSiteProprio ? " · Alta Chance" : ""}
                </span>
              </Tooltip>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
}
