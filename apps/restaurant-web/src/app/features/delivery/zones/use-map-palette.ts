import {
  useEffect,
  useState,
} from "react";

/*
 * The map colours from the design tokens
 * (--map-*), read at runtime because SVG
 * attributes can't use var(); read again
 * when the theme switches.
 */
export interface MapPalette {
  zones: string[];
  branch: string;
  point: string;
  ring: string;
}

function readPalette(): MapPalette {
  const style = getComputedStyle(document.documentElement);
  const token = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback;

  return {
    zones: [1, 2, 3, 4, 5, 6].map((index) => token(`--map-zone-${index}`, "#2563EB")),
    branch: token("--map-branch", "#C2410C"),
    point: token("--map-point", "#1D4ED8"),
    ring: token("--map-pin-ring", "#FFFFFF"),
  };
}

export function useMapPalette(): MapPalette {
  const [
    palette,
    setPalette,
  ] =
    useState(readPalette);

  useEffect(() => {
    const observer = new MutationObserver(() => setPalette(readPalette()));

    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class"] });

    return () => observer.disconnect();
  }, []);

  return palette;
}

export const zoneColor = (palette: MapPalette, index: number): string => palette.zones[index % palette.zones.length]!;
