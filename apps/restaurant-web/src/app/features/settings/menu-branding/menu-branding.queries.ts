import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import type {
  BrandingUpload,
  MenuBrandingBodyDto,
} from "@onsetway/menu-renderer";

import {
  discardMenuBrandingDraft,
  getMenuBranding,
  publishMenuBranding,
  removeMenuBrandingLogo,
  saveMenuBrandingDraft,
  uploadMenuBrandingLogo,
} from "./menu-branding.api";

import type {
  BrandingState,
} from "./menu-branding.api";

export const menuBrandingKey = ["menu", "branding"] as const;

export function useMenuBranding() {
  return useQuery({
    queryKey: menuBrandingKey,
    queryFn: getMenuBranding,
  });
}

/*
 * Every write answers the whole state, so the
 * cache is replaced, not refetched.
 */
function useBrandingWrite<TVariables>(write: (variables: TVariables) => Promise<BrandingState>) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: write,
    onSuccess: (state) => client.setQueryData(menuBrandingKey, state),
  });
}

export function useSaveMenuBrandingDraft() {
  return useBrandingWrite((body: MenuBrandingBodyDto) => saveMenuBrandingDraft(body));
}

export function useUploadMenuBrandingLogo() {
  return useBrandingWrite(({ variant, file, fileName }: { variant: BrandingUpload; file: Blob; fileName?: string }) =>
    uploadMenuBrandingLogo(variant, file, fileName),
  );
}

export function useRemoveMenuBrandingLogo() {
  return useBrandingWrite((variant: BrandingUpload) => removeMenuBrandingLogo(variant));
}

export function usePublishMenuBranding() {
  return useBrandingWrite(() => publishMenuBranding());
}

export function useDiscardMenuBrandingDraft() {
  return useBrandingWrite(() => discardMenuBrandingDraft());
}
