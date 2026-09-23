import { getApiClient } from "@onsetway/api-client";

import type { AccessProfile } from "../types";

import type { AccessProfileApiResponse } from "./access-control-api.types";

import { mapAccessProfile } from "./access-control.mapper";

/*
 * ==========================================
 * GET MY ACCESS PROFILE
 * ==========================================
 *
 * GET /security/me/access-profile
 *
 * Authorization:
 * Bearer <access_token>
 *
 * IMPORTANT:
 *
 * Access Token is NOT attached here
 * manually.
 *
 * @onsetway/api-client already attaches
 * the current Access Token.
 *
 * If Access Token expires:
 *
 * api-client
 * → refresh single-flight
 * → rotated tokens
 * → retry request
 */
export async function getMyAccessProfile(): Promise<AccessProfile> {
  const client = getApiClient();

  const { data } = await client.get<AccessProfileApiResponse>(
    "/security/me/access-profile",
  );

  return mapAccessProfile(data);
}
