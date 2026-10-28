/*
 * ==========================================
 * LOGO FILE — CHECKED BEFORE UPLOAD
 * ==========================================
 *
 * Same rules as the server (PNG / JPG / WebP,
 * up to 5 MB), so the owner hears it at once
 * instead of after a slow upload.
 */
export const LOGO_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;

export const LOGO_MAX_BYTES = 5 * 1024 * 1024;

export type LogoFileIssue = "type" | "size";

export function checkLogoFile(file: Pick<File, "type" | "size">): LogoFileIssue | null {
  if (!(LOGO_TYPES as readonly string[]).includes(file.type)) {
    return "type";
  }

  return file.size > LOGO_MAX_BYTES ? "size" : null;
}
