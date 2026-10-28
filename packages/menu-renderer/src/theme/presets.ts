import type {
  PaletteRole,
} from "../branding/branding.types";

/*
 * ==========================================
 * READY PALETTES
 * ==========================================
 *
 * Tried on both menus; every pair passes the
 * readability check. Names are translation
 * keys (menuBranding.palettes.<id>).
 */
export interface PalettePreset {
  id: string;
  colors: Record<PaletteRole, string>;
}

export const PALETTE_PRESETS: readonly PalettePreset[] = [
  { id: "olive-cafe", colors: { primary: "#2F4A2B", accent: "#B8894D", background: "#F7F1E6", surface: "#FFFDF8", text: "#2A2A24" } },
  { id: "espresso", colors: { primary: "#6F4E37", accent: "#C8A165", background: "#FBF6EF", surface: "#FFFFFF", text: "#2B1D14" } },
  { id: "burger-joint", colors: { primary: "#F5A524", accent: "#D62828", background: "#FFFFFF", surface: "#FFF6E5", text: "#1B1B1B" } },
  { id: "bordeaux", colors: { primary: "#7A1F2B", accent: "#E0B04A", background: "#FDF7F2", surface: "#FFFFFF", text: "#2A1215" } },
  { id: "sea-breeze", colors: { primary: "#0E6E7E", accent: "#F28C5B", background: "#F3FAFA", surface: "#FFFFFF", text: "#13292D" } },
  { id: "fresh-mint", colors: { primary: "#2E8B57", accent: "#F2C14E", background: "#F4FBF6", surface: "#FFFFFF", text: "#17301F" } },
  { id: "midnight-gold", colors: { primary: "#C9A86A", accent: "#8B5E3C", background: "#16110D", surface: "#231B15", text: "#F3EAD9" } },
  { id: "charcoal-lime", colors: { primary: "#B5D33D", accent: "#F25F5C", background: "#1C1F22", surface: "#26292D", text: "#F2F4F1" } },
];
