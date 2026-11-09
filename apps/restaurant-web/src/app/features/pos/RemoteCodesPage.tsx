import {
  useState,
} from "react";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  FormField,
  InfoBanner,
  Input,
  PageHeader,
  Select,
  Textarea,
} from "@onsetway/ui";

import {
  Section as Card,
} from "../menu/menu-ui";

import {
  usePageBranch,
} from "../dining/dining-common";

import {
  useIssueRemoteCode,
} from "./pos-common";

import {
  usePosErrorToast,
} from "./pos-errors";

import {
  permissionKey,
  REMOTE_PERMISSIONS,
  wholeProblem,
} from "./pos-logic";

import type {
  RemoteCode,
} from "./pos-types";

import {
  BranchSelect,
  OneTimeSecret,
} from "./pos-ui";

/*
 * ==========================================
 * REMOTE APPROVAL — /pos/remote-approval (§1.3)
 * ==========================================
 *
 * A manager away from the till makes a one-time
 * 8-digit code for one kind of approval; the
 * cashier types it where the POS asks for a
 * manager PIN.
 */
export function RemoteCodesPage() {
  const { t } = useTranslation("restaurant/pos");
  const language = i18n.resolvedLanguage ?? "en";
  const showError = usePosErrorToast();
  const issue = useIssueRemoteCode();
  const [branchId, setBranchId] = usePageBranch();
  const [permission, setPermission] = useState<string>(REMOTE_PERMISSIONS[0]);
  const [minutes, setMinutes] = useState("5");
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);
  const [code, setCode] = useState<RemoteCode | null>(null);
  const minutesProblem = wholeProblem(minutes, 1, 30);

  return (
    <section className="space-y-5">
      <PageHeader title={t("remote.title")} description={t("remote.description")} />
      <BranchSelect value={branchId} onChange={setBranchId} />

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title={t("remote.new")} description={t("remote.newHint")}>
          <FormField id="remote-permission" label={t("remote.for")} required>
            <Select aria-label={t("remote.for")} dir={i18n.dir()} value={permission} onValueChange={setPermission} options={REMOTE_PERMISSIONS.map((code) => ({ value: code, label: t(`remote.permissions.${permissionKey(code)}`) }))} />
          </FormField>
          <FormField id="remote-minutes" label={t("remote.minutes")} description={t("remote.minutesHint")} required error={tried && minutesProblem ? t("errors.minutes") : undefined}>
            <Input id="remote-minutes" inputMode="numeric" dir="ltr" value={minutes} onChange={(event) => setMinutes(event.target.value.replace(/\D/g, ""))} />
          </FormField>
          <FormField id="remote-note" label={t("remote.note")} description={t("remote.noteHint")}>
            <Textarea id="remote-note" rows={2} maxLength={200} value={note} onChange={(event) => setNote(event.target.value)} />
          </FormField>
          <Button
            disabled={issue.isPending || !branchId}
            onClick={() => {
              setTried(true);

              if (minutesProblem) return;

              void issue
                .mutateAsync({ branch_id: branchId, permission, minutes: Number(minutes), ...(note.trim() ? { note: note.trim() } : {}) })
                .then((result) => {
                  setCode(result);
                  setNote("");
                  setTried(false);
                })
                .catch(showError);
            }}
          >
            {t("remote.issue")}
          </Button>
        </Card>

        <Card title={t("remote.code")}>
          {code ? (
            <div className="space-y-3">
              <OneTimeSecret value={code.code} large />
              <InfoBanner tone="warning" title={t("remote.once")} description={t("remote.onceHint", { what: t(`remote.permissions.${permissionKey(code.permission)}`), time: formatDateTime(code.expires_at, language) })} />
            </div>
          ) : (
            <p className="type-body-sm text-fg-secondary">{t("remote.none")}</p>
          )}
        </Card>
      </div>
    </section>
  );
}
