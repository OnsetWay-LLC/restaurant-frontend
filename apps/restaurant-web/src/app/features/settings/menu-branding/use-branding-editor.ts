import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  brandingChanged,
  toBrandingBody,
  workingBranding,
} from "@onsetway/menu-renderer";

import type {
  BrandingUpload,
  MenuBranding,
  MenuBrandingState,
} from "@onsetway/menu-renderer";

import {
  useDiscardMenuBrandingDraft,
  useMenuBranding,
  usePublishMenuBranding,
  useRemoveMenuBrandingLogo,
  useSaveMenuBrandingDraft,
  useUploadMenuBrandingLogo,
} from "./menu-branding.queries";

/*
 * ==========================================
 * THE OWNER'S WORKING COPY
 * ==========================================
 *
 * Every change shows in the preview at once
 * and is saved as a DRAFT a moment later
 * (no save button to forget). Guests keep
 * seeing the published look until the owner
 * presses "Approve and publish".
 */
export type SaveState = "idle" | "saving" | "saved" | "error";

const AUTOSAVE_MS = 900;

export function useBrandingEditor() {
  const query = useMenuBranding();
  const save = useSaveMenuBrandingDraft();
  const upload = useUploadMenuBrandingLogo();
  const removeLogo = useRemoveMenuBrandingLogo();
  const publish = usePublishMenuBranding();
  const discard = useDiscardMenuBrandingDraft();

  const [branding, setBranding] = useState<MenuBranding | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [saveError, setSaveError] = useState<unknown>(null);

  // what the server holds now (draft or live), to skip saving no-ops
  const savedRef = useRef<MenuBranding | null>(null);
  const timer = useRef<number | null>(null);

  // first load: open the draft, else the live look, else a template
  const [loadedFrom, setLoadedFrom] = useState<MenuBrandingState | null>(null);

  if (query.data && loadedFrom === null) {
    setLoadedFrom(query.data);
    setBranding(workingBranding(query.data));
  }

  useEffect(() => {
    if (loadedFrom) {
      savedRef.current = workingBranding(loadedFrom);
    }
  }, [loadedFrom]);

  const saveNow = useCallback(
    async (next: MenuBranding): Promise<MenuBrandingState | null> => {
      setSaveState("saving");
      setSaveError(null);

      try {
        // connected: keep texts to the restaurant's menu languages (M1 v2.1 §2)
        const languages = query.data?.connected ? query.data.menuLanguages : undefined;
        const state = await save.mutateAsync(toBrandingBody(next, languages));

        savedRef.current = state.draft?.branding ?? next;
        setSaveState("saved");

        return state;
      } catch (error) {
        setSaveState("error");
        setSaveError(error);

        return null;
      }
    },
    [save, query.data],
  );

  /*
   * Debounced autosave: the last change wins.
   */
  useEffect(() => {
    if (!branding || !savedRef.current) {
      return;
    }

    if (!brandingChanged(branding, savedRef.current)) {
      return;
    }

    if (timer.current) {
      window.clearTimeout(timer.current);
    }

    timer.current = window.setTimeout(() => {
      timer.current = null;
      void saveNow(branding);
    }, AUTOSAVE_MS);

    return () => {
      if (timer.current) {
        window.clearTimeout(timer.current);
      }
    };
  }, [branding, saveNow]);

  const update = useCallback((change: (current: MenuBranding) => MenuBranding) => {
    setBranding((current) => (current ? change(current) : current));
  }, []);

  /*
   * Pending typing is saved before anything
   * that depends on the draft (logo, publish).
   */
  const flush = useCallback(async () => {
    if (timer.current) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }

    if (branding && (!query.data?.draft || (savedRef.current && brandingChanged(branding, savedRef.current)))) {
      return saveNow(branding);
    }

    return query.data ?? null;
  }, [branding, query.data, saveNow]);

  const uploadLogo = useCallback(
    async (variant: BrandingUpload, file: Blob, fileName?: string) => {
      await flush();

      const state = await upload.mutateAsync({ variant, file, fileName });
      const logos = state.draft?.branding;

      if (logos) {
        setBranding((current) => (current ? { ...current, logoUrl: logos.logoUrl, logoDarkUrl: logos.logoDarkUrl, coverUrl: logos.coverUrl } : current));
        savedRef.current = logos;
      }
    },
    [flush, upload],
  );

  const deleteLogo = useCallback(
    async (variant: BrandingUpload) => {
      await flush();

      const state = await removeLogo.mutateAsync(variant);
      const logos = state.draft?.branding;

      if (logos) {
        setBranding((current) => (current ? { ...current, logoUrl: logos.logoUrl, logoDarkUrl: logos.logoDarkUrl, coverUrl: logos.coverUrl } : current));
        savedRef.current = logos;
      }
    },
    [flush, removeLogo],
  );

  const publishNow = useCallback(async () => {
    const flushed = await flush();

    if (flushed === null) {
      return false;
    }

    const state = await publish.mutateAsync();

    savedRef.current = state.published?.branding ?? savedRef.current;

    // nothing is a draft any more
    setSaveState("idle");

    return true;
  }, [flush, publish]);

  const discardNow = useCallback(async () => {
    if (timer.current) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }

    const state = await discard.mutateAsync();
    const back = workingBranding(state);

    savedRef.current = back;
    setBranding(back);
    setSaveState("idle");
  }, [discard]);

  return {
    query,
    state: query.data ?? null,
    branding,
    update,
    saveState,
    saveError,
    uploadLogo,
    uploading: upload.isPending,
    deleteLogo,
    publishNow,
    publishing: publish.isPending,
    publishError: publish.error,
    discardNow,
    discarding: discard.isPending,
  };
}

export type BrandingEditor = ReturnType<typeof useBrandingEditor>;
