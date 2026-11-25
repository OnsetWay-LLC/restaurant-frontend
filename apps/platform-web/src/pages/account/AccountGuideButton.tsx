import {
  useTranslation,
} from "@onsetway/i18n";

import {
  PageGuide,
  type PageGuideFlow,
} from "@onsetway/ui";

const NAMESPACE =
  "platform/guides";

/*
 * One section's guide in platform/guides.json
 * under pages["<section>"] (home, schedule,
 * attendance, requests, advances, payslips,
 * statement, security), same shape as
 * the restaurant guides: title, intro, story,
 * flows.<id>.{ title, steps.{1,…}, example?,
 * result? }, tips.{1,…}.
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
 * The (?) button in «My account»'s header
 * for the section on screen. Nothing shows while a view has no
 * guide yet.
 */
export function AccountGuideButton({
  view,
}: {
  view: string;
}) {
  const {
    t,
    i18n,
  } =
    useTranslation(
      NAMESPACE,
    );

  if (!i18n.exists(`pages.${view}.title`, { ns: NAMESPACE })) return null;

  const guide =
    t(`pages.${view}`, { returnObjects: true }) as GuideText;

  return (
    <PageGuide
      key={view}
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
