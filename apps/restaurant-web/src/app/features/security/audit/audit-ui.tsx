import {
  describePermission,
} from "@onsetway/app-kit";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  StatusBadge,
} from "@onsetway/ui";

import {
  useActionText,
} from "./use-action-text";

import {
  changesOf,
  humanize,
  permissionDeltas,
  severityTone,
  splitGrant,
  valueKind,
  type AuditEvent,
} from "./audit-logic";

/*
 * ==========================================
 * AUDIT — SHARED PIECES
 * ==========================================
 */
function Value({ value }: { value: unknown }) {
  const { t } = useTranslation("restaurant/security");
  const { kind, text } = valueKind(value);

  if (kind === "empty") return <span className="text-fg-muted">{t("audit.empty")}</span>;
  if (kind === "redacted") return <span className="italic text-fg-muted">{t("audit.redacted")}</span>;
  if (kind === "yes") return <span>{t("common.yes")}</span>;
  if (kind === "no") return <span>{t("common.no")}</span>;

  return <bdi className="break-words">{text}</bdi>;
}

function GrantList({ title, entries }: { title: string; entries: string[] }) {
  const { t } = useTranslation("restaurant/security");

  if (entries.length === 0) return null;

  return (
    <div className="space-y-1">
      <p className="font-medium text-fg-secondary">{title}</p>
      <ul className="flex flex-wrap gap-1.5">
        {entries.map((entry) => {
          const { code, effect } = splitGrant(entry);

          return (
            <li key={entry} className="rounded-full border border-border bg-surface px-2 py-0.5">
              {describePermission(code)}
              {effect === "deny" && <span className="text-danger"> · {t("matrix.deny")}</span>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function AuditEventRow({
  event,
  showActor = true,
}: {
  event: AuditEvent;
  showActor?: boolean;
}) {
  const { t } = useTranslation("restaurant/security");
  const actionText = useActionText();
  const locale = i18n.resolvedLanguage ?? "en";
  const changes = changesOf(event.before_data, event.after_data);
  const grants = permissionDeltas(event.details);
  const hasMore = changes.length > 0 || grants.added.length > 0 || grants.removed.length > 0 || Boolean(event.ip);
  const arrow = i18n.dir() === "rtl" ? "←" : "→";

  return (
    <li className="space-y-2 px-4 py-3">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-semibold text-fg">{actionText(event.action)}</span>
        <span className="rounded-full bg-surface-muted px-2 py-0.5 type-caption text-fg-secondary">{t(`audit.modules.${event.module}`, { defaultValue: event.module })}</span>
        {event.severity !== "info" && (
          <StatusBadge status={severityTone(event.severity)}>{t(`audit.severity.${event.severity}`, { defaultValue: event.severity })}</StatusBadge>
        )}
      </div>
      <p className="type-caption text-fg-muted">
        <bdi>{formatDateTime(event.occurred_at, locale)}</bdi>
        {showActor && (
          <>
            {" · "}
            <bdi>{event.actor_name || t("audit.system")}</bdi>
          </>
        )}
      </p>
      {hasMore && (
        <details className="group rounded-card bg-surface-muted/50 p-2.5 type-caption">
          <summary className="cursor-pointer select-none font-medium text-brand-primary">{t("audit.showDetails")}</summary>
          <div className="mt-2 space-y-3">
            {changes.length > 0 && (
              <dl className="grid gap-1">
                {changes.map((change) => (
                  <div key={change.field} className="flex flex-wrap gap-x-2">
                    <dt className="font-medium text-fg-secondary">{humanize(change.field)}:</dt>
                    <dd className="flex min-w-0 flex-wrap items-center gap-1.5 text-fg">
                      <span className="text-fg-muted line-through"><Value value={change.before} /></span>
                      <span aria-hidden="true">{arrow}</span>
                      <span className="sr-only">{t("audit.to")}</span>
                      <span className="font-medium"><Value value={change.after} /></span>
                    </dd>
                  </div>
                ))}
              </dl>
            )}
            <GrantList title={t("audit.permissionsAdded")} entries={grants.added} />
            <GrantList title={t("audit.permissionsRemoved")} entries={grants.removed} />
            {event.ip && (
              <p className="text-fg-secondary">
                {t("audit.ip")}: <bdi dir="ltr">{event.ip}</bdi>
              </p>
            )}
          </div>
        </details>
      )}
    </li>
  );
}
