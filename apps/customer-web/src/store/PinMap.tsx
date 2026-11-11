import {
  useEffect,
  useRef,
} from "react";

import {
  MapPin,
} from "lucide-react";

import L from "leaflet";

import "leaflet/dist/leaflet.css";

/*
 * ==========================================
 * PIN THE DOOR (Leaflet, OpenStreetMap)
 * ==========================================
 *
 * Loaded only when an address is being placed.
 * The pin stays in the middle; the guest moves
 * the map under it (easy with one thumb). The
 * point is reported when the map stops.
 */
const AMMAN: [number, number] = [31.9539, 35.9106];

export interface PinMapProps {
  point: { latitude: number; longitude: number } | null;
  onChange: (point: { latitude: number; longitude: number }) => void;
  label: string;
}

export default function PinMap({ point, onChange, label }: PinMapProps) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const report = useRef(onChange);

  useEffect(() => {
    report.current = onChange;
  });

  useEffect(() => {
    if (!box.current) return;

    const start: [number, number] = point ? [point.latitude, point.longitude] : AMMAN;
    const made = L.map(box.current, { center: start, zoom: point ? 17 : 12, zoomControl: true, attributionControl: true });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(made);

    made.on("moveend", () => {
      const center = made.getCenter();

      report.current({ latitude: Number(center.lat.toFixed(6)), longitude: Number(center.lng.toFixed(6)) });
    });
    map.current = made;

    return () => {
      made.remove();
      map.current = null;
    };
    // the map is made once; later points move it (below)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A point from outside (the device's location) moves the map there.
  const latitude = point?.latitude;
  const longitude = point?.longitude;

  useEffect(() => {
    const current = map.current;

    if (!current || latitude === undefined || longitude === undefined) return;

    const center = current.getCenter();

    if (Math.abs(center.lat - latitude) > 1e-5 || Math.abs(center.lng - longitude) > 1e-5) current.setView([latitude, longitude], Math.max(current.getZoom(), 16));
  }, [latitude, longitude]);

  return (
    <div className="relative isolate h-64 w-full overflow-hidden rounded-2xl ring-1 ring-(--mr-border)" role="application" aria-label={label}>
      <div ref={box} dir="ltr" className="absolute inset-0 z-0" />
      <MapPin aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 z-[500] size-10 -translate-x-1/2 -translate-y-full fill-(--mr-primary) text-(--mr-on-primary) drop-shadow-lg" />
    </div>
  );
}
