import {
  getApiClient,
  toApiError,
} from "@onsetway/api-client";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  isValidMapPoint,
  MapLinkResolveError,
  parseMapLink,
  roundCoordinate,
  type MapLinkFieldLabels,
  type MapPoint,
} from "@onsetway/ui";

/*
 * ==========================================
 * GOOGLE MAPS SHORT LINK → POSITION
 * ==========================================
 *
 * POST /geo/resolve-map-link { url }
 *   → { latitude, longitude, resolved_url }
 *   422 MAP_LINK_INVALID / MAP_LINK_NO_COORDINATES
 *
 * Proposed (docs/backend-requests/
 * branch-map-link-2026-11-23.md); the dev
 * gateway mocks it with
 * ONSETWAY_DEV_MOCK_PAGER=1. Without it (404,
 * network…) the field says "enter the numbers
 * by hand".
 */
interface ResolveMapLinkDto {
  latitude?: number | string | null;
  longitude?: number | string | null;
  resolved_url?: string | null;
}

export async function resolveMapLink(url: string, signal: AbortSignal): Promise<MapPoint> {
  let data: ResolveMapLinkDto;

  try {
    ({ data } = await getApiClient().post<ResolveMapLinkDto>("/geo/resolve-map-link", { url }, { signal }));
  } catch (error) {
    const code = toApiError(error).code;

    if (code === "MAP_LINK_INVALID") throw new MapLinkResolveError("invalid");

    if (code === "MAP_LINK_NO_COORDINATES") throw new MapLinkResolveError("noCoordinates");

    throw new MapLinkResolveError("unreachable");
  }

  const latitude = Number(data.latitude ?? Number.NaN);
  const longitude = Number(data.longitude ?? Number.NaN);

  if (isValidMapPoint(latitude, longitude)) return { latitude: roundCoordinate(latitude), longitude: roundCoordinate(longitude) };

  // only the final URL came back: read it here
  const fromUrl = data.resolved_url ? parseMapLink(data.resolved_url) : null;

  if (fromUrl?.kind === "point") return { latitude: fromUrl.latitude, longitude: fromUrl.longitude };

  throw new MapLinkResolveError("noCoordinates");
}

/*
 * What two coordinate inputs hold now, for the
 * field's "edited by hand" check.
 */
export function pointOfInputs(latitude: string | null | undefined, longitude: string | null | undefined): MapPoint | null {
  const lat = latitude?.trim() ? Number(latitude) : Number.NaN;
  const lng = longitude?.trim() ? Number(longitude) : Number.NaN;

  return isValidMapPoint(lat, lng) ? { latitude: lat, longitude: lng } : null;
}

/*
 * The field's words (restaurant/organization
 * → mapLink.*), for any form with a position.
 */
export function useMapLinkLabels(): MapLinkFieldLabels {
  const {
    t,
  } =
    useTranslation(
      "restaurant/organization",
    );

  return {
    label: t("mapLink.label"),
    placeholder: t("mapLink.placeholder"),
    helper: t("mapLink.helper"),
    howTo: t("mapLink.howTo"),
    resolving: t("mapLink.resolving"),
    located: t("mapLink.located"),
    openInMaps: t("mapLink.openInMaps"),
    editedByHand: t("mapLink.editedByHand"),
    errors: {
      invalid: t("mapLink.errors.invalid"),
      noCoordinates: t("mapLink.errors.noCoordinates"),
      ambiguous: t("mapLink.errors.ambiguous"),
      outOfRange: t("mapLink.errors.outOfRange"),
      unreachable: t("mapLink.errors.unreachable"),
    },
  };
}
