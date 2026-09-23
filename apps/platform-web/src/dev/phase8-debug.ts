import {
  getApiClient,
} from "@onsetway/api-client";

/*
 * TEMPORARY DEVELOPMENT TEST ONLY.
 *
 * Delete after PHASE 8 verification.
 */

declare global {
  interface Window {
    __phase8?: {
      protectedRequest:
        () =>
          Promise<unknown>;
    };
  }
}

export function installPhase8DebugProbe():
  void {
  if (
    !import.meta.env.DEV
  ) {
    return;
  }

  window.__phase8 =
    {
      async protectedRequest() {
        const client =
          getApiClient();

        const {
          data,
        } =
          await client.get(
            "/security/me/access-profile",
          );

        return data;
      },
    };
}