/*
 * ==========================================
 * IMAGE LINKS
 * ==========================================
 *
 * The server answers relative paths
 * ("/uploads/menu/items/x.jpg", Menu v1.1 §4);
 * they open without a token on the API's own
 * host. `base` is that host ("" when the app
 * and the API share one).
 */
export function mediaUrl(path: string | null | undefined, base = ""): string | null {
  if (!path) {
    return null;
  }

  if (/^(https?:|data:|blob:)/.test(path)) {
    return path;
  }

  return `${base.replace(/\/$/, "")}${path.startsWith("/") ? "" : "/"}${path}`;
}

export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
}
