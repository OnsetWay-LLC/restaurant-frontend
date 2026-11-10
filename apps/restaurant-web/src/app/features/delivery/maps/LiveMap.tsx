import {
  useEffect,
} from "react";

import "leaflet/dist/leaflet.css";

import L from "leaflet";

import {
  CircleMarker,
  MapContainer,
  Polyline,
  TileLayer,
  Tooltip,
  useMap,
} from "react-leaflet";

import type {
  DriverLocation,
  TileConfig,
} from "./maps-logic";

/*
 * ==========================================
 * LIVE DRIVERS MAP (Leaflet, already in the
 * app for zones — no new dependency)
 * ==========================================
 *
 * Tiles from GET /map/tile-config, falling
 * back to OpenStreetMap. Stale drivers are
 * drawn dimmed.
 */
const AMMAN: [number, number] = [31.9539, 35.9106];

function FitView({ points, signature }: { points: [number, number][]; signature: string }) {
  const map = useMap();

  useEffect(() => {
    if (points.length === 1) map.setView(points[0]!, 14);
    else if (points.length > 1) map.fitBounds(L.latLngBounds(points), { padding: [32, 32], maxZoom: 16 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, signature]);

  return null;
}

export interface LiveMapProps {
  tiles: TileConfig;
  drivers: DriverLocation[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  trail: [number, number][];
  colors: { live: string; stale: string; ring: string; trail: string };
  staleLabel: string;
}

export function LiveMap({ tiles, drivers, selectedId, onSelect, trail, colors, staleLabel }: LiveMapProps) {
  const points: [number, number][] = trail.length > 1 ? trail : drivers.map((row) => [row.lat, row.lng]);
  const signature = trail.length > 1 ? `trail:${selectedId}:${trail.length}` : drivers.map((row) => row.driverId).sort().join(",");

  return (
    <div dir="ltr" className="isolate h-96 overflow-hidden rounded-card border border-border md:h-[32rem]">
      <MapContainer center={points[0] ?? AMMAN} zoom={13} scrollWheelZoom className="size-full">
        <TileLayer attribution={tiles.attribution} url={tiles.url} maxZoom={tiles.maxZoom} />
        {trail.length > 1 && <Polyline positions={trail} pathOptions={{ color: colors.trail, weight: 4, opacity: 0.8 }} />}
        {drivers.map((row) => (
          <CircleMarker
            key={row.driverId}
            center={[row.lat, row.lng]}
            radius={row.driverId === selectedId ? 10 : 8}
            eventHandlers={{ click: () => onSelect(row.driverId) }}
            pathOptions={{ color: colors.ring, weight: 2, fillColor: row.stale ? colors.stale : colors.live, fillOpacity: row.stale ? 0.5 : 1 }}
          >
            <Tooltip direction="top">{row.stale ? `${row.driverName} · ${staleLabel}` : row.driverName}</Tooltip>
          </CircleMarker>
        ))}
        <FitView points={points} signature={signature} />
      </MapContainer>
    </div>
  );
}

export default LiveMap;
