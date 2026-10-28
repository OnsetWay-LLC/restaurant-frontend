import {
  readdirSync,
  readFileSync,
} from "node:fs";

import {
  describe,
  expect,
  it,
} from "vitest";

import {
  ERROR_PAGE_CATALOG,
  ERROR_PAGE_KINDS,
} from "./error-page-catalog";

import {
  errorPageKindFromError,
  errorReferenceFromError,
} from "./error-page-kind";

function httpError(
  status: number,
  data: Record<string, unknown> = {},
) {
  return {
    isAxiosError: true,
    response: {
      status,
      data,
    },
  };
}

describe("errorPageKindFromError", () => {
  it.each([
    ["network", { isAxiosError: true, message: "Network Error" }, "offline"],
    ["503", httpError(503), "serviceUnavailable"],
    ["403", httpError(403, { code: "PERMISSION_DENIED" }), "forbidden"],
    ["404", httpError(404), "notFound"],
    ["500", httpError(500), "serverError"],
    ["502", httpError(502), "serverError"],
    // A page that broke while drawing (no HTTP status): not "500".
    ["plain Error", new Error("boom"), "appError"],
  ])("%s → page", (_label, error, kind) => {
    expect(errorPageKindFromError(error)).toBe(kind);
  });
});

describe("errorReferenceFromError", () => {
  it("prefers the Backend code, then HTTP status", () => {
    expect(
      errorReferenceFromError(httpError(403, { code: "PERMISSION_DENIED" })),
    ).toBe("PERMISSION_DENIED");

    expect(errorReferenceFromError(httpError(502))).toBe("HTTP_502");

    expect(
      errorReferenceFromError({ isAxiosError: true, message: "x" }),
    ).toBeNull();
  });
});

/*
 * Every kind and every action the catalog can
 * render must have text in every language.
 */
describe("error page translations", () => {
  const localesDir = new URL(
    "../../i18n/src/locales/",
    import.meta.url,
  );

  const languages = readdirSync(localesDir);

  const actions = new Set(
    ERROR_PAGE_KINDS.flatMap((kind) =>
      [
        ERROR_PAGE_CATALOG[kind].primaryAction,
        ERROR_PAGE_CATALOG[kind].secondaryAction,
      ].filter(Boolean),
    ),
  );

  it.each(languages)("%s has all error page keys", (language) => {
    const errors = JSON.parse(
      readFileSync(new URL(`${language}/errors.json`, localesDir), "utf8"),
    );

    const pages = errors.pages;

    for (const kind of ERROR_PAGE_KINDS) {
      for (const field of ["badge", "title", "description"]) {
        expect(pages[kind]?.[field], `${kind}.${field}`).toBeTypeOf("string");
      }
    }

    for (const action of actions) {
      expect(pages.actions?.[action as string], action as string).toBeTypeOf(
        "string",
      );
    }

    for (const key of ["label", "copy", "copied"]) {
      expect(pages.reference?.[key], `reference.${key}`).toBeTypeOf("string");
    }

    expect(pages.helpLine).toBeTypeOf("string");
    expect(pages.loading).toBeTypeOf("string");
    expect(pages.noAppAccess.description).toContain("{{application}}");
  });
});
