import {
  Check,
  CircleDashed,
  Hourglass,
  ShieldCheck,
  Undo2,
  Users,
} from "lucide-react";

import {
  formatDateTime,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  InfoBanner,
  SectionCard,
} from "@onsetway/ui";

import {
  isParentBranchLevel,
  pastRounds,
} from "../approvals-logic";

import type {
  ApprovalLevel,
  ApprovalSignature,
  DocumentApproval,
} from "../approvals.types";

import {
  useRoleName,
} from "./use-role-name";

/*
 * ==========================================
 * APPROVAL PATH (APR §4)
 * ==========================================
 *
 * On a voucher, a transfer or a stock count:
 *
 * - "policy": every level in order — signed
 *   (who, when, how they matched, the note),
 *   the one under way, the ones still ahead;
 *   who may sign each (roles and people)
 * - earlier rounds: each rejection starts a
 *   new round; the old signatures stay
 * - "none": takes effect without approval
 * - "permission": no setting — the old way
 */
function Signer({
  signature,
}: {
  signature: ApprovalSignature;
}) {
  const {
    t,
    i18n,
  } =
    useTranslation(
      "restaurant/approvals",
    );

  const roleName =
    useRoleName();

  return (
    <p className="type-caption text-fg-secondary">
      {/* each part isolated: a Latin name next to a date would otherwise mix in RTL */}
      <bdi className={`font-semibold ${signature.decision === "rejected" ? "text-danger" : "text-success"}`}>
        {t(`path.${signature.decision}`, { name: signature.userName })}
      </bdi>
      {signature.at && <> · <bdi>{formatDateTime(signature.at, i18n.resolvedLanguage ?? "en")}</bdi></>}
      {signature.matchedBy === "role" && signature.matchedRoleCode && <> · <bdi>{t("path.asRole", { role: roleName(signature.matchedRoleCode) })}</bdi></>}
      {signature.matchedBy === "user" && <> · {t("path.byName")}</>}
      {signature.matchedBy === "permission" && <> · {t("path.byPermission")}</>}
      {signature.note && <bdi className="mt-0.5 block text-fg">«{signature.note}»</bdi>}
    </p>
  );
}

function LevelRow({
  level,
  total,
}: {
  level: ApprovalLevel;
  total: number;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/approvals",
    );

  const roleName =
    useRoleName();

  const who = [
    ...level.roleCodes.map(roleName),
    ...level.users.map((user) => user.name),
  ];

  const tone =
    level.state === "signed"
      ? "bg-success text-white"
      : level.state === "current"
        ? "bg-brand-primary text-white ring-4 ring-brand-soft"
        : "bg-surface-muted text-fg-muted";

  return (
    <li className="relative flex gap-3 pb-4 last:pb-0">
      <span
        aria-hidden="true"
        className="absolute start-4 top-9 bottom-0 w-px bg-border last:hidden"
      />
      <span
        aria-hidden="true"
        className={`relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full [&>svg]:size-4 ${tone}`}
      >
        {level.state === "signed" ? <Check /> : level.state === "current" ? <Hourglass /> : <CircleDashed />}
      </span>
      <div className="min-w-0 flex-1 pt-1">
        <p className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-fg">{isParentBranchLevel(level.name) ? t("path.parentBranch") : level.name || t("path.levelN", { n: level.levelNo })}</span>
          <span className="type-caption text-fg-muted">{t("path.levelOf", { n: level.levelNo, total })}</span>
          {level.state === "current" && <Badge variant="warning">{t("path.now")}</Badge>}
        </p>
        {who.length > 0 && (
          <p className="mt-0.5 flex items-start gap-1 type-caption text-fg-muted">
            <Users
              aria-hidden="true"
              className="mt-0.5 size-3.5 shrink-0"
            />
            <span>{t("path.whoSigns", { who: who.join("، ") })}</span>
          </p>
        )}
        {level.signature && (
          <div className="mt-1">
            <Signer signature={level.signature} />
          </div>
        )}
      </div>
    </li>
  );
}

export function ApprovalPath({
  approval,
}: {
  approval: DocumentApproval | null;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/approvals",
    );

  if (!approval) {
    return null;
  }

  if (approval.mode !== "policy") {
    return (
      <InfoBanner
        tone="neutral"
        icon={<ShieldCheck />}
        title={t(`path.mode.${approval.mode}.title`)}
        description={t(`path.mode.${approval.mode}.description`)}
      />
    );
  }

  const rounds =
    pastRounds(approval);

  return (
    <SectionCard
      title={t("path.title")}
      icon={<ShieldCheck />}
    >
      <p className="mb-3 type-caption text-fg-muted">
        {approval.roundNo > 1
          ? t("path.round", { n: approval.roundNo })
          : t("path.description")}
      </p>
      <ol
        aria-label={t("path.title")}
        className="space-y-0"
      >
        {approval.levels.map((level) => (
          <LevelRow
            key={level.levelNo}
            level={level}
            total={approval.totalLevels}
          />
        ))}
      </ol>

      {rounds.length > 0 && (
        <div className="mt-4 space-y-3 border-t border-border pt-4">
          <p className="flex items-center gap-1.5 type-label font-semibold text-fg">
            <Undo2
              aria-hidden="true"
              className="size-4 text-fg-muted"
            />
            {t("path.earlier")}
          </p>
          {rounds.map((round) => (
            <div
              key={round.roundNo}
              className="space-y-1.5 rounded-card bg-surface-muted/50 p-3"
            >
              <p className="type-caption font-semibold text-fg-secondary">{t("path.roundN", { n: round.roundNo })}</p>
              {round.signatures.map((signature, index) => (
                <div key={`${signature.levelNo}-${index}`}>
                  <p className="type-caption text-fg-muted">{t("path.levelOf", { n: signature.levelNo, total: signature.totalLevels })}</p>
                  <Signer signature={signature} />
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </SectionCard>
  );
}
