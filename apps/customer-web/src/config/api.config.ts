/*
 * ==========================================
 * APPLICATION API CONFIG
 * ==========================================
 *
 * Guests never sign in: only the public
 * endpoints are called, without a token.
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
  };
