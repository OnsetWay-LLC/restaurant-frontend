import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  menuGet,
  menuSend,
} from "../menu/menu-common";

/*
 * ==========================================
 * ONLINE STORE SEO (C1 §7)
 * ==========================================
 *
 * PUT /direct/seo/:type/:id {locale, title ≤70,
 * description ≤170, slug, keywords[], noindex}
 * and DELETE …?locale= for the branch, a
 * category or an item. There's no GET: the
 * current values come from the branch's public
 * menu (GET /public/menu/:branch_code → `seo`,
 * keyed by the record's id, then the locale).
 */
export const SEO_TYPES = ["branch", "category", "item"] as const;

export type SeoType = (typeof SEO_TYPES)[number];

export const SEO_LOCALES = ["ar", "en"] as const;

export type SeoLocale = (typeof SEO_LOCALES)[number];

export const SEO_TITLE_MAX = 70;
export const SEO_DESCRIPTION_MAX = 170;
export const SEO_SLUG_MAX = 120;
export const SEO_KEYWORD_MAX = 50;
export const SEO_KEYWORDS_MAX = 20;

export interface SeoEntry {
  title: string | null;
  description: string | null;
  slug: string | null;
  keywords: string[];
  noindex: boolean;
}

export interface SeoValues {
  title: string;
  description: string;
  slug: string;
  keywords: string;
  noindex: boolean;
}

export type SeoMap = Record<string, Partial<Record<SeoLocale, Partial<SeoEntry>>>>;

/*
 * The `seo` part of a public menu reply.
 */
export function seoMapOf(data: unknown): SeoMap {
  const seo = data && typeof data === "object" ? (data as { seo?: unknown }).seo : null;

  return seo && typeof seo === "object" && !Array.isArray(seo) ? (seo as SeoMap) : {};
}

export function seoValues(map: SeoMap, entityId: string, locale: SeoLocale): SeoValues {
  const entry = map[entityId]?.[locale];

  return {
    title: entry?.title ?? "",
    description: entry?.description ?? "",
    slug: entry?.slug ?? "",
    keywords: Array.isArray(entry?.keywords) ? entry.keywords.join(", ") : "",
    noindex: entry?.noindex === true,
  };
}

export const hasSeo = (map: SeoMap, entityId: string, locale: SeoLocale) => Boolean(map[entityId]?.[locale]);

/*
 * A slug from a name: letters (any script) and
 * digits joined by single hyphens, lower case.
 */
export function slugify(text: string): string {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, SEO_SLUG_MAX)
    .replace(/-+$/g, "");
}

const SLUG = /^[\p{Ll}\p{Lo}\p{N}]+(?:-[\p{Ll}\p{Lo}\p{N}]+)*$/u;

export function keywordList(text: string): string[] {
  const seen = new Set<string>();

  return text
    .split(/[,،\n]/)
    .map((word) => word.trim())
    .filter((word) => {
      const key = word.toLowerCase();

      if (!word || seen.has(key)) return false;
      seen.add(key);

      return true;
    });
}

export type SeoField = "title" | "description" | "slug" | "keywords";

export function seoProblems(values: SeoValues): Partial<Record<SeoField, string>> {
  const out: Partial<Record<SeoField, string>> = {};
  const words = keywordList(values.keywords);

  if (values.title.trim().length > SEO_TITLE_MAX) out.title = "seo.errors.title";
  if (values.description.trim().length > SEO_DESCRIPTION_MAX) out.description = "seo.errors.description";
  if (values.slug.trim() && (values.slug.trim().length > SEO_SLUG_MAX || !SLUG.test(values.slug.trim()))) out.slug = "seo.errors.slug";
  if (words.length > SEO_KEYWORDS_MAX) out.keywords = "seo.errors.keywordsMany";
  else if (words.some((word) => word.length > SEO_KEYWORD_MAX)) out.keywords = "seo.errors.keywordLong";
  if (!values.title.trim() && !values.description.trim() && !values.slug.trim() && words.length === 0 && !values.noindex) out.title = "seo.errors.empty";

  return out;
}

export function seoBody(values: SeoValues, locale: SeoLocale): { locale: SeoLocale; title: string; description: string; slug: string; keywords: string[]; noindex: boolean } {
  return {
    locale,
    title: values.title.trim(),
    description: values.description.trim(),
    slug: values.slug.trim(),
    keywords: keywordList(values.keywords),
    noindex: values.noindex,
  };
}

export function sameSeo(a: SeoValues, b: SeoValues): boolean {
  return a.title.trim() === b.title.trim() && a.description.trim() === b.description.trim() && a.slug.trim() === b.slug.trim() && keywordList(a.keywords).join("|") === keywordList(b.keywords).join("|") && a.noindex === b.noindex;
}

// ---------- plumbing ----------
/*
 * The branch's public menu (only its `seo` is
 * used). A branch not taking online orders
 * answers 404 DRC_ONLINE_DISABLED.
 */
export const usePublicSeo = (branchCode: string) =>
  useQuery({
    queryKey: ["direct", "public-seo", branchCode],
    queryFn: async () => seoMapOf(await menuGet<unknown>(`/public/menu/${encodeURIComponent(branchCode)}`, { include_unavailable: true })),
    enabled: Boolean(branchCode),
    retry: false,
  });

function useSeoMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["direct", "public-seo"] });
    },
  });
}

export const useSaveSeo = () =>
  useSeoMutation(({ type, id, values, locale }: { type: SeoType; id: string; values: SeoValues; locale: SeoLocale }) => menuSend<unknown>("put", `/direct/seo/${type}/${id}`, seoBody(values, locale)));

export const useDeleteSeo = () =>
  useSeoMutation(({ type, id, locale }: { type: SeoType; id: string; locale: SeoLocale }) => menuSend<unknown>("delete", `/direct/seo/${type}/${id}?locale=${locale}`));
