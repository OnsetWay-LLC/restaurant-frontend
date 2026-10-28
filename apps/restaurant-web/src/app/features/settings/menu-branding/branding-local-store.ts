import type {
  BrandingUpload,
  MenuBrandingBodyDto,
  MenuBrandingResponseDto,
  MenuBrandingVersionDto,
} from "@onsetway/menu-renderer";

/*
 * ==========================================
 * "NOT CONNECTED YET" — THE DRAFT LIVES HERE
 * ==========================================
 *
 * The branding endpoints are a front-end
 * proposal; a server without them answers
 * 404. Until they exist, the owner can still
 * design and preview: the draft is kept in
 * this browser (localStorage), the logo as a
 * small data URL. Publishing waits for the
 * server (BackendPendingError).
 */
const KEY = "onsetway:menu-branding:local-draft";

function read(): MenuBrandingVersionDto | null {
  try {
    const raw = window.localStorage.getItem(KEY);

    return raw ? (JSON.parse(raw) as MenuBrandingVersionDto) : null;
  } catch {
    return null;
  }
}

function write(draft: MenuBrandingVersionDto | null): void {
  try {
    if (draft) {
      window.localStorage.setItem(KEY, JSON.stringify(draft));
    } else {
      window.localStorage.removeItem(KEY);
    }
  } catch {
    // full or blocked storage: the page still works for this visit
  }
}

let memory: MenuBrandingVersionDto | null = null;

function current(): MenuBrandingVersionDto | null {
  return memory ?? read();
}

function state(draft: MenuBrandingVersionDto | null): MenuBrandingResponseDto {
  return { menu_languages: [], published: null, draft };
}

export function localBranding(): MenuBrandingResponseDto {
  return state(current());
}

export function saveLocalDraft(body: MenuBrandingBodyDto): MenuBrandingResponseDto {
  const previous = current();
  const draft: MenuBrandingVersionDto = {
    ...body,
    version: 1,
    status: "draft",
    logo_url: previous?.logo_url ?? null,
    logo_dark_url: previous?.logo_dark_url ?? null,
    cover_url: previous?.cover_url ?? null,
    updated_at: new Date().toISOString(),
    updated_by_name: null,
    published_at: null,
    published_by_name: null,
  };

  memory = draft;
  write(draft);

  return state(draft);
}

function asDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

const UPLOAD_KEYS = { light: "logo_url", dark: "logo_dark_url", cover: "cover_url" } as const;

export async function setLocalLogo(variant: BrandingUpload, file: Blob | null): Promise<MenuBrandingResponseDto> {
  const draft = current();

  if (!draft) {
    return state(null);
  }

  const url = file ? await asDataUrl(file) : null;
  const next = { ...draft, [UPLOAD_KEYS[variant]]: url };

  memory = next;
  write(next);

  return state(next);
}

export function discardLocalDraft(): MenuBrandingResponseDto {
  memory = null;
  write(null);

  return state(null);
}
