import {
  useLocation,
} from "react-router-dom";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  PageGuide,
  type PageGuideFlow,
} from "@onsetway/ui";

const NAMESPACE =
  "restaurant/guides";

/*
 * One page's guide in restaurant/guides.json
 * under pages["<route>"] (the route as in the
 * menu, e.g. "purchasing/suppliers"):
 *
 *   title, intro,
 *   flows.<id>.{ title, steps.{1,2,…}, example?, result? },
 *   tips.{1,2,…}
 *
 * Steps and tips are numbered keys (not
 * arrays) so the nine languages are checked
 * line by line.
 */
interface GuideText {
  title?: string;
  intro?: string;
  story?: string;
  flows?: Record<string, { title?: string; steps?: Record<string, string>; example?: string; result?: string }>;
  tips?: Record<string, string>;
}

const inOrder = (record: Record<string, string> | undefined): string[] =>
  Object.entries(record ?? {})
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([, text]) => text)
    .filter(Boolean);

function guideFlows(guide: GuideText): PageGuideFlow[] {
  return Object.entries(guide.flows ?? {})
    .map(([id, flow]) => ({
      id,
      title: flow.title ?? id,
      steps: inOrder(flow.steps),
      example: flow.example || undefined,
      result: flow.result || undefined,
    }))
    .filter((flow) => flow.steps.length > 0);
}

/*
 * The (?) button for a page header. Nothing
 * shows while the page has no guide yet.
 */
export function PageGuideButton({
  page,
}: {
  page: string;
}) {
  const {
    t,
    i18n,
  } =
    useTranslation(
      NAMESPACE,
    );

  if (!i18n.exists(`pages.${page}.title`, { ns: NAMESPACE })) return null;

  const guide =
    t(`pages.${page}`, { returnObjects: true }) as GuideText;

  return (
    <PageGuide
      key={page}
      title={guide.title ?? ""}
      intro={guide.intro}
      story={guide.story || undefined}
      flows={guideFlows(guide)}
      tips={inOrder(guide.tips)}
      labels={{
        open: t("labels.open"),
        close: t("labels.close"),
        flows: t("labels.flows"),
        tips: t("labels.tips"),
        result: t("labels.result"),
        example: t("labels.example"),
        story: t("labels.story"),
      }}
    />
  );
}

/*
 * The guide for the page on screen: the
 * longest menu route the address starts with
 * ("purchasing/suppliers/12" → the suppliers
 * guide), so detail pages share their list's.
 */
export function RouteGuide() {
  const {
    pathname,
  } =
    useLocation();

  const {
    t,
  } =
    useTranslation(
      NAMESPACE,
    );

  const pages =
    t("pages", { returnObjects: true }) as Record<string, unknown> | string;

  if (!pages || typeof pages !== "object") return null;

  const path =
    pathname.replace(/^\/+|\/+$/g, "");

  const match =
    Object.keys(pages)
      .filter((key) => path === key || path.startsWith(`${key}/`))
      .sort((a, b) => b.length - a.length)[0];

  return match ? <PageGuideButton page={match} /> : null;
}
