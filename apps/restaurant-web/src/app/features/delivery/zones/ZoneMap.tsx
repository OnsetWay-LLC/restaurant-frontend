import {
  useEffect,
  useRef,
} from "react";

import "leaflet/dist/leaflet.css";

import "./leaflet-global";

import "@geoman-io/leaflet-geoman-free";

import "@geoman-io/leaflet-geoman-free/dist/leaflet-geoman.css";

import L from "leaflet";

import {
  Circle,
  CircleMarker,
  MapContainer,
  Polygon,
  TileLayer,
  Tooltip,
  useMap,
  useMapEvents,
} from "react-leaflet";

/*
 * ==========================================
 * ZONE MAP (Leaflet + Geoman, OpenStreetMap)
 * ==========================================
 *
 * Loaded only on the zones screen (lazy).
 *
 * - shows the branch and its zones
 *   (polygons, circles around the branch)
 * - drawing: a new polygon (click the
 *   points, click the first one to close) or
 *   moving the points of the one being edited
 * - a click on the map reports the point
 *   (to test an address)
 *
 * Coordinates here are [lat, lng]; GeoJSON
 * conversion happens in delivery-logic.
 */
const AMMAN: [number, number] = [31.9539, 35.9106];

export interface MapZone {
  id: string;
  name: string;
  color: string;
  polygon: [number, number][] | null;
  center: [number, number] | null;
  radiusM: number | null;
  dimmed?: boolean;
}

export interface ZoneMapProps {
  branch: [number, number] | null;
  branchLabel: string;
  zones: MapZone[];
  /*
   * The zone being edited.
   */
  editing?: {
    type: "polygon" | "radius";
    polygon: [number, number][];
    radiusM: number | null;
    color: string;
  } | null;
  drawMode?: "idle" | "draw" | "edit";
  onPolygonChange?: (points: [number, number][]) => void;
  onDrawEnd?: () => void;
  onMapClick?: (point: [number, number]) => void;
  marker?: [number, number] | null;
  /*
   * Branch pin, tested point and pin ring
   * (from the design tokens).
   */
  pins: { branch: string; point: string; ring: string };
  className?: string;
}

function toPoints(layer: L.Polygon): [number, number][] {
  const rings = layer.getLatLngs() as L.LatLng[][];

  return (rings[0] ?? []).map((point) => [Number(point.lat.toFixed(6)), Number(point.lng.toFixed(6))]);
}

/*
 * Starts / stops Geoman drawing and point
 * editing on the polygon being edited.
 */
function DrawControl({
  mode,
  color,
  polygonRef,
  onPolygonChange,
  onDrawEnd,
}: {
  mode: "idle" | "draw" | "edit";
  color: string;
  polygonRef: React.RefObject<L.Polygon | null>;
  onPolygonChange?: (points: [number, number][]) => void;
  onDrawEnd?: () => void;
}) {
  const map = useMap();

  useEffect(() => {
    const created = (event: { layer: L.Layer }) => {
      const layer = event.layer as L.Polygon;

      onPolygonChange?.(toPoints(layer));
      // the controlled <Polygon> takes over
      map.removeLayer(layer);
      onDrawEnd?.();
    };

    map.on("pm:create", created);

    return () => {
      map.off("pm:create", created);
    };
  }, [map, onPolygonChange, onDrawEnd]);

  useEffect(() => {
    if (mode === "draw") {
      map.pm.enableDraw("Polygon", { tooltips: false, snappable: false, templineStyle: { color }, hintlineStyle: { color, dashArray: "5,5" }, pathOptions: { color } });
    } else {
      map.pm.disableDraw();
    }

    const layer = polygonRef.current;

    if (!layer) {
      return undefined;
    }

    if (mode === "edit") {
      layer.pm.enable({ allowSelfIntersection: false, snappable: false });

      const edited = () => onPolygonChange?.(toPoints(layer));

      layer.on("pm:edit", edited);

      return () => {
        layer.off("pm:edit", edited);
        layer.pm.disable();
      };
    }

    layer.pm.disable();

    return undefined;
  }, [map, mode, color, polygonRef, onPolygonChange]);

  return null;
}

function ClickReporter({
  onMapClick,
  disabled,
}: {
  onMapClick?: (point: [number, number]) => void;
  disabled: boolean;
}) {
  useMapEvents({
    click(event) {
      if (!disabled && onMapClick) {
        onMapClick([Number(event.latlng.lat.toFixed(6)), Number(event.latlng.lng.toFixed(6))]);
      }
    },
  });

  return null;
}

/*
 * Fits the view to what's shown, once per
 * set of zones.
 */
function FitView({
  points,
  signature,
}: {
  points: [number, number][];
  signature: string;
}) {
  const map = useMap();

  useEffect(() => {
    if (points.length === 1) {
      map.setView(points[0]!, 13);
    } else if (points.length > 1) {
      map.fitBounds(L.latLngBounds(points), { padding: [24, 24], maxZoom: 15 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, signature]);

  return null;
}

function circleBounds(center: [number, number], radiusM: number): [number, number][] {
  const dLat = radiusM / 111_320;
  const dLng = radiusM / (111_320 * Math.cos((center[0] * Math.PI) / 180));

  return [
    [center[0] - dLat, center[1] - dLng],
    [center[0] + dLat, center[1] + dLng],
  ];
}

export function ZoneMap({
  branch,
  branchLabel,
  zones,
  editing,
  drawMode = "idle",
  onPolygonChange,
  onDrawEnd,
  onMapClick,
  marker,
  pins,
  className,
}: ZoneMapProps) {
  const polygonRef =
    useRef<L.Polygon | null>(null);

  const points: [number, number][] = [
    ...(branch ? [branch] : []),
    ...zones.flatMap((zone) => [...(zone.polygon ?? []), ...(zone.center && zone.radiusM ? circleBounds(zone.center, zone.radiusM) : [])]),
    ...(editing?.type === "polygon" ? editing.polygon : []),
    ...(editing?.type === "radius" && branch && editing.radiusM ? circleBounds(branch, editing.radiusM) : []),
  ];

  const signature =
    `${zones.map((zone) => zone.id).join(",")}|${editing ? editing.type : ""}|${branch?.join(",") ?? ""}`;

  return (
    <div
      dir="ltr"
      // isolate: Leaflet's panes (z-index 400–1000) stay inside the map, under sheet headers and footers
      className={`isolate overflow-hidden rounded-card border border-border ${className ?? "h-80"}`}
    >
      <MapContainer
        center={branch ?? AMMAN}
        zoom={13}
        scrollWheelZoom
        className="size-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {zones.map((zone) =>
          zone.polygon ? (
            <Polygon
              key={zone.id}
              positions={zone.polygon}
              pathOptions={{ color: zone.color, weight: 2, fillOpacity: zone.dimmed ? 0.05 : 0.15, opacity: zone.dimmed ? 0.4 : 1 }}
            >
              <Tooltip sticky>{zone.name}</Tooltip>
            </Polygon>
          ) : zone.center && zone.radiusM ? (
            <Circle
              key={zone.id}
              center={zone.center}
              radius={zone.radiusM}
              pathOptions={{ color: zone.color, weight: 2, fillOpacity: zone.dimmed ? 0.05 : 0.12, opacity: zone.dimmed ? 0.4 : 1 }}
            >
              <Tooltip sticky>{zone.name}</Tooltip>
            </Circle>
          ) : null,
        )}

        {editing?.type === "polygon" && editing.polygon.length >= 3 && (
          <Polygon
            ref={polygonRef}
            positions={editing.polygon}
            pathOptions={{ color: editing.color, weight: 3, fillOpacity: 0.2 }}
          />
        )}

        {editing?.type === "radius" && branch && editing.radiusM && (
          <Circle
            center={branch}
            radius={editing.radiusM}
            pathOptions={{ color: editing.color, weight: 3, fillOpacity: 0.18 }}
          />
        )}

        {branch && (
          <CircleMarker
            center={branch}
            radius={7}
            pathOptions={{ color: pins.ring, weight: 2, fillColor: pins.branch, fillOpacity: 1 }}
          >
            <Tooltip direction="top">{branchLabel}</Tooltip>
          </CircleMarker>
        )}

        {marker && (
          <CircleMarker
            center={marker}
            radius={6}
            pathOptions={{ color: pins.ring, weight: 2, fillColor: pins.point, fillOpacity: 1 }}
          />
        )}

        <DrawControl
          mode={drawMode}
          color={editing?.color ?? pins.point}
          polygonRef={polygonRef}
          onPolygonChange={onPolygonChange}
          onDrawEnd={onDrawEnd}
        />
        <ClickReporter
          onMapClick={onMapClick}
          disabled={drawMode !== "idle"}
        />
        <FitView
          points={points}
          signature={signature}
        />
      </MapContainer>
    </div>
  );
}

export default ZoneMap;
