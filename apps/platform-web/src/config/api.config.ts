const apiBaseURL = import.meta.env.VITE_API_BASE_URL;

if (!apiBaseURL) {
  throw new Error("Missing VITE_API_BASE_URL.");
}

export const APP_API_CONFIG = {
  baseURL: apiBaseURL,

  timeoutMs: 15_000,
} as const;
