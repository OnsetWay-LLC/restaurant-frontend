import {
  getApiClient,
  toApiError,
} from "@onsetway/api-client";

import {
  BackendPendingError,
} from "@onsetway/app-kit";

import {
  mapBrandingState,
} from "@onsetway/menu-renderer";

import type {
  BrandingUpload,
  MenuBrandingBodyDto,
  MenuBrandingResponseDto,
  MenuBrandingState,
} from "@onsetway/menu-renderer";

import {
  createIdempotencyKey,
  IDEMPOTENCY_HEADER,
} from "../../../lib/idempotency";

import {
  discardLocalDraft,
  localBranding,
  saveLocalDraft,
  setLocalLogo,
} from "./branding-local-store";

/*
 * ==========================================
 * MENU BRANDING API (M1 v2.1 §2)
 * ==========================================
 *
 *   GET    /menu/branding                       mnu.branding.view
 *   PUT    /menu/branding/draft                 mnu.branding.configure (tenant)
 *   POST   /menu/branding/draft/logo?variant=   multipart "file" (png/jpeg/webp ≤ 5 MB, bytes checked)
 *   DELETE /menu/branding/draft/logo?variant=   (Idempotency-Key)
 *   POST   /menu/branding/draft/cover           multipart "file" (png/jpeg/webp ≤ 5 MB)
 *   DELETE /menu/branding/draft/cover           (Idempotency-Key)
 *   POST   /menu/branding/publish
 *   POST   /menu/branding/draft/discard
 *
 * Every write answers the whole state
 * ({ menu_languages, published, draft }).
 *
 * Errors: 422 INVALID_COLOR / INVALID_TEMPLATE
 * / INVALID_FONT / LANGUAGE_NOT_ENABLED /
 * TEXT_TOO_LONG / INVALID_URL / INVALID_EMAIL
 * / INVALID_PHONE / IMAGE_TOO_LARGE /
 * IMAGE_TYPE_NOT_ALLOWED / IMAGE_REQUIRED,
 * 409 BRANDING_NO_DRAFT (publish / discard
 * without a draft; an upload with neither a
 * draft nor a live version). Unknown keys or
 * a missing section answer 400; empty contact
 * texts must go as null (toBrandingBody).
 * Image links are relative /uploads/… (the
 * renderer adds the host).
 */
/*
 * Built per M1 v2.1, but not yet tried on a
 * live database: a server still without these
 * endpoints (404 / 405 / 501) keeps the page
 * working "not connected" — the draft stays in
 * this browser and publishing waits
 * (branding-local-store).
 */
export type BrandingState = MenuBrandingState & {
  connected: boolean;
};

let offline = false;

const missing = (error: unknown) => {
  const status = toApiError(error).status;

  return status === 404 || status === 405 || status === 501;
};

const online = (data: MenuBrandingResponseDto): BrandingState => ({ ...mapBrandingState(data), connected: true });

const local = (data: MenuBrandingResponseDto): BrandingState => ({ ...mapBrandingState(data), connected: false });

async function call(request: () => Promise<MenuBrandingResponseDto>, fallback: () => MenuBrandingResponseDto | Promise<MenuBrandingResponseDto>): Promise<BrandingState> {
  if (offline) {
    return local(await fallback());
  }

  try {
    return online(await request());
  } catch (error) {
    if (!missing(error)) {
      throw error;
    }

    offline = true;

    return local(await fallback());
  }
}

export function getMenuBranding(): Promise<BrandingState> {
  return call(async () => (await getApiClient().get<MenuBrandingResponseDto>("/menu/branding")).data, localBranding);
}

export function saveMenuBrandingDraft(body: MenuBrandingBodyDto): Promise<BrandingState> {
  return call(async () => (await getApiClient().put<MenuBrandingResponseDto>("/menu/branding/draft", body)).data, () => saveLocalDraft(body));
}

/*
 * Logos go to /logo?variant=, the design's
 * cover to /cover.
 */
const uploadPath = (variant: BrandingUpload) => (variant === "cover" ? "/menu/branding/draft/cover" : "/menu/branding/draft/logo");

export function uploadMenuBrandingLogo(variant: BrandingUpload, file: Blob, fileName = "logo"): Promise<BrandingState> {
  return call(
    async () => {
      const body = new FormData();

      body.append("file", file, fileName);

      return (
        await getApiClient().post<MenuBrandingResponseDto>(uploadPath(variant), body, {
          params: variant === "cover" ? undefined : { variant },
          headers: { "Content-Type": "multipart/form-data" },
        })
      ).data;
    },
    () => setLocalLogo(variant, file),
  );
}

export function removeMenuBrandingLogo(variant: BrandingUpload): Promise<BrandingState> {
  return call(
    async () =>
      (
        await getApiClient().delete<MenuBrandingResponseDto>(uploadPath(variant), {
          params: variant === "cover" ? undefined : { variant },
          headers: { [IDEMPOTENCY_HEADER]: createIdempotencyKey() },
        })
      ).data,
    () => setLocalLogo(variant, null),
  );
}

/*
 * Publishing needs the server: never faked.
 */
export async function publishMenuBranding(): Promise<BrandingState> {
  if (offline) {
    throw new BackendPendingError("POST /menu/branding/publish");
  }

  return online((await getApiClient().post<MenuBrandingResponseDto>("/menu/branding/publish")).data);
}

export function discardMenuBrandingDraft(): Promise<BrandingState> {
  return call(async () => (await getApiClient().post<MenuBrandingResponseDto>("/menu/branding/draft/discard")).data, discardLocalDraft);
}
