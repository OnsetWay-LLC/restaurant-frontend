/*
 * ==========================================
 * RETURN-TO (post sign-in destination)
 * ==========================================
 *
 * /login?returnTo=/apps/restaurant/menu
 *
 * returnTo comes from the URL, so it is
 * untrusted input. Only same-origin staff
 * application paths are accepted:
 *
 * /apps
 * /apps/<anything>
 *
 * Everything else (other origins,
 * protocol-relative //host, javascript:,
 * /login, …) is rejected to prevent open
 * redirects.
 */
const DEFAULT_DESTINATION =
  "/apps";

/*
 * Parsing base only. Never navigated to.
 */
const PARSE_BASE =
  "http://onsetway.invalid";

export function sanitizeReturnTo(
  value:
    unknown,
): string | null {
  if (
    typeof value !==
    "string"
  ) {
    return null;
  }

  const raw =
    value.trim();

  if (
    !raw.startsWith("/") ||
    raw.startsWith("//") ||
    raw.includes("\\")
  ) {
    return null;
  }

  let url: URL;

  try {
    url =
      new URL(
        raw,
        PARSE_BASE,
      );
  } catch {
    return null;
  }

  /*
   * The URL parser strips tabs/newlines, so
   * "/\t/evil.com" would become "//evil.com".
   * Re-checking the origin catches that.
   */
  if (
    url.origin !==
    PARSE_BASE
  ) {
    return null;
  }

  if (
    url.pathname !==
      DEFAULT_DESTINATION &&
    !url.pathname.startsWith(
      `${DEFAULT_DESTINATION}/`,
    )
  ) {
    return null;
  }

  return (
    url.pathname +
    url.search +
    url.hash
  );
}

/*
 * ==========================================
 * LOGIN URL
 * ==========================================
 */
export function buildLoginUrl(
  returnTo?:
    string
    | null,
): string {
  const safe =
    sanitizeReturnTo(
      returnTo,
    );

  if (
    !safe ||
    safe ===
      DEFAULT_DESTINATION
  ) {
    return "/login";
  }

  return `/login?returnTo=${encodeURIComponent(safe)}`;
}

/*
 * Same query string, for the Login → MFA
 * hand-over.
 */
export function buildMfaUrl(
  returnTo?:
    string
    | null,
): string {
  return buildLoginUrl(
    returnTo,
  ).replace(
    /^\/login/,
    "/mfa",
  );
}

/*
 * ==========================================
 * CURRENT PAGE AS RETURN-TO
 * ==========================================
 *
 * null when the current page is not a
 * staff application page (e.g. /login).
 */
export function getCurrentReturnTo(): string | null {
  if (
    typeof window ===
    "undefined"
  ) {
    return null;
  }

  const {
    pathname,
    search,
    hash,
  } =
    window.location;

  return sanitizeReturnTo(
    pathname +
      search +
      hash,
  );
}

/*
 * ==========================================
 * GO TO DESTINATION AFTER SIGN-IN
 * ==========================================
 *
 * /apps lives in platform-web, so the
 * in-app router is enough.
 *
 * /apps/restaurant, /apps/pos, … are
 * separate applications behind the
 * Gateway: they need a full document
 * navigation.
 */
export type SignInNavigate =
  (
    to: string,
    options?: {
      replace?: boolean;
    },
  ) => void;

export function goToAfterSignIn(
  returnTo:
    unknown,
  navigate:
    SignInNavigate,
): void {
  const destination =
    sanitizeReturnTo(
      returnTo,
    ) ??
    DEFAULT_DESTINATION;

  const pathname =
    destination.split(
      /[?#]/,
    )[0];

  if (
    pathname ===
    DEFAULT_DESTINATION
  ) {
    navigate(
      destination,
      {
        replace:
          true,
      },
    );

    return;
  }

  window.location.assign(
    destination,
  );
}
