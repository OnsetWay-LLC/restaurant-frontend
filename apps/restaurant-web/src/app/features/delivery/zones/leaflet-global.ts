import L from "leaflet";

/*
 * Geoman (the drawing tools) attaches itself
 * to the global `L`: it must exist before
 * Geoman is imported.
 */
declare global {
  interface Window {
    L: typeof L;
  }
}

window.L = L;

export {};
