/*
 * ==========================================
 * APPLICATION API CONFIG
 * ==========================================
 *
 * This application provides the runtime
 * Backend URL to the shared API client.
 */

const apiBaseURL =
  import.meta.env
    .VITE_API_BASE_URL;

if (
  !apiBaseURL
) {
  throw new Error(
    [
      "Missing VITE_API_BASE_URL.",
      "Create the app .env.local file",
      "and configure the Backend API URL.",
    ].join(
      " ",
    ),
  );
}

export const APP_API_CONFIG =
  {
    baseURL:
      apiBaseURL,

    timeoutMs:
      15_000,
  } as const;