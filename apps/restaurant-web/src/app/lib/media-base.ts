import {
  APP_API_CONFIG,
} from "../../config/api.config";

/*
 * ==========================================
 * WHERE UPLOADED IMAGES LIVE
 * ==========================================
 *
 * The server answers image paths relative to
 * its own host ("/uploads/…", Menu v1.1 §4),
 * opened without a token. With an absolute
 * API URL that's its origin; with a relative
 * one ("/api/v1", same host) nothing is added.
 */
export function apiMediaBase(): string {
  try {
    return new URL(APP_API_CONFIG.baseURL).origin;
  } catch {
    return "";
  }
}
