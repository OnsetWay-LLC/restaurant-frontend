import {
  useState,
} from "react";

import {
  ArrowUpRight,
  CircleCheck,
  CircleDashed,
  Rocket,
  TriangleAlert,
} from "lucide-react";

import {
  formatDateTime,
  SUPPORTED_LANGUAGES,
  useTranslation,
} from "@onsetway/i18n";

import {
  FONT_ROLES,
  menuFont,
  resolveTheme,
  rolesInUse,
} from "@onsetway/menu-renderer";

import {
  Button,
  ConfirmDialog,
  InfoBanner,
  toast,
} from "@onsetway/ui";

import {
  FormAlertBox,
} from "../../../../templates/FormAlertBox";

import {
  mapServerError,
} from "../../../../lib/server-errors";

import {
  useBrandingPage,
} from "../branding-page-context";

import {
  StepCard,
} from "../components/StepCard";

import {
  brandingStatus,
  canPublish,
  publishChecks,
} from "../menu-branding-logic";

/*
 * ==========================================
 * STEP 7 — REVIEW & PUBLISH
 * ==========================================
 *
 * A last look: what's ready, what's only
 * recommended (with a jump to the step), a
 * summary of the look, then "Approve and
 * publish". Guests see the new look right
 * after; the owner can keep editing — it
 * becomes a new draft.
 */
export function ReviewStep() {
  const { t, i18n } = useTranslation("restaurant/menu-branding");
  const { branding, editor, languages, canEdit, goTo } = useBrandingPage();
  const [open, setOpen] = useState(false);
  const checks = publishChecks(branding, languages);
  const status = editor.state ? brandingStatus(editor.state) : { kind: "new" as const };
  const hasDraft = Boolean(editor.state?.draft) || editor.saveState === "saving";
  const connected = editor.state?.connected !== false;
  const ready = connected && canPublish(checks, hasDraft);
  const theme = resolveTheme(branding.colors, branding.colorCount);
  const published = editor.state?.published ?? null;

  return (
    <StepCard step="review" icon={<Rocket />}>
      <ul className="space-y-2">
        {checks.map((check) => (
          <li key={check.key} className="flex items-center gap-3 rounded-card border border-border p-3">
            {check.ok ? (
              <CircleCheck className="size-5 shrink-0 text-success" aria-hidden="true" />
            ) : check.optional ? (
              <CircleDashed className="size-5 shrink-0 text-fg-muted" aria-hidden="true" />
            ) : (
              <TriangleAlert className="size-5 shrink-0 text-warning" aria-hidden="true" />
            )}
            <span className="min-w-0 flex-1">
              <span className="block type-label font-semibold text-fg">{t(`review.checks.${check.key}.${check.ok ? "ok" : "missing"}`)}</span>
              {!check.ok && <span className="block type-caption text-fg-muted">{check.optional ? t("review.recommended") : t("review.required")}</span>}
            </span>
            {!check.ok && (
              <Button size="sm" variant="ghost" onClick={() => goTo(check.step)}>
                {t("review.fix")}
                <ArrowUpRight aria-hidden="true" className="rtl:-scale-x-100" />
              </Button>
            )}
          </li>
        ))}
      </ul>

      <dl className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-card bg-surface-muted p-3">
          <dt className="type-caption text-fg-muted">{t("review.summary.languages")}</dt>
          <dd className="type-label font-semibold text-fg">
            {languages.map((code) => SUPPORTED_LANGUAGES.find((entry) => entry.code === code)?.nativeName ?? code).join(" · ") || "—"}
          </dd>
        </div>
        <div className="rounded-card bg-surface-muted p-3">
          <dt className="type-caption text-fg-muted">{t("review.summary.design")}</dt>
          <dd className="type-label font-semibold text-fg">{t(`design.templates.${branding.template}.name`)}</dd>
        </div>
        <div className="rounded-card bg-surface-muted p-3">
          <dt className="type-caption text-fg-muted">{t("review.summary.colors")}</dt>
          <dd className="mt-1 flex gap-1">
            {rolesInUse(branding.colorCount).map((role) => (
              <span key={role} className="size-6 rounded-full border border-black/10 transition-[background-color] duration-700" style={{ backgroundColor: theme[role] }} />
            ))}
          </dd>
        </div>
        <div className="rounded-card bg-surface-muted p-3">
          <dt className="type-caption text-fg-muted">{t("review.summary.fonts")}</dt>
          <dd className="type-label font-semibold text-fg">
            {[...new Set(FONT_ROLES.map((role) => menuFont(branding.fonts.digital[role]).latinFamily))].join(" / ")}
          </dd>
        </div>
      </dl>

      {published && (
        <p className="type-caption text-fg-muted">
          {t("review.lastPublished", {
            version: published.version,
            date: published.publishedAt ? formatDateTime(published.publishedAt, i18n.language) : "—",
          })}
        </p>
      )}

      {status.kind === "published" && !editor.state?.draft && <InfoBanner tone="success" title={t("review.upToDate")} />}

      <FormAlertBox alert={editor.publishError ? (mapServerError(editor.publishError).alert ?? null) : null} />

      {canEdit && (
        <div className="flex flex-col items-stretch gap-3 rounded-card border border-brand-primary/30 bg-brand-soft p-4 sm:flex-row sm:items-center">
          <div className="flex-1">
            <p className="type-label font-semibold text-fg">{t("review.publishTitle")}</p>
            <p className="type-caption text-fg-secondary">{connected ? t("review.publishHint") : t("notConnected.publish")}</p>
          </div>
          <Button size="lg" disabled={!ready || editor.publishing} onClick={() => setOpen(true)}>
            <Rocket aria-hidden="true" />
            {t("review.publish")}
          </Button>
        </div>
      )}

      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={t("review.confirmTitle")}
        description={t("review.confirmBody")}
        cancelLabel={t("review.cancel")}
        confirmLabel={t("review.publish")}
        confirmLoadingLabel={t("review.publishing")}
        onConfirm={async () => {
          const done = await editor.publishNow();

          if (done) {
            toast.success(t("review.published"));
          }
        }}
      />
    </StepCard>
  );
}
