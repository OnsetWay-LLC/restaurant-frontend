import {
  useState,
} from "react";

import {
  DatabaseBackup,
  Hourglass,
  Lock,
  Plus,
  RotateCcw,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  QueryErrorState,
  useErrorToast,
} from "@onsetway/app-kit";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  EmptyState,
  FormField,
  InfoBanner,
  Input,
  PageHeader,
  PasswordInput,
  SectionCard,
  Skeleton,
  StatusBadge,
  Switch,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  shouldKeepIdempotencyKey,
  useIdempotencyKey,
} from "../../../lib/idempotency";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  ReasonSheet,
} from "../../pos/pos-ui";

import {
  BACKUP,
  RESTORE_PHRASE,
  formatBytes,
  isEncrypted,
  restoreProblems,
  restoreStep,
  type Backup,
  type RestoreStep,
} from "./backup-logic";

import {
  useBackupSettings,
  useBackups,
  useCreateBackup,
  useDecideRestore,
  useRequestRestore,
  useRestoreBackup,
  useRestoreRequests,
  useSaveBackupSettings,
} from "./backup.queries";

/*
 * ==========================================
 * BACKUPS — /settings/backups (W5 §5)
 * ==========================================
 *
 * Owner only. Take a backup (encrypted or not),
 * and restore one — when "a second person must
 * approve" is on, ask first, wait for the owner
 * or general manager to approve (valid 2 h),
 * then restore with the phrase and password.
 */
function SettingsCard() {
  const { t } = useTranslation("restaurant/security");
  const settings = useBackupSettings(true);
  const save = useSaveBackupSettings();
  const showError = useErrorToast();

  if (settings.isPending) return <Skeleton className="h-32 w-full" />;
  if (settings.isError) return <QueryErrorState error={settings.error} onRetry={() => void settings.refetch()} />;

  const toggle = (field: "backup_encrypt" | "restore_requires_approval", checked: boolean) => {
    void save
      .mutateAsync({ [field]: checked })
      .then(() => toast.success(t("backup.settings.saved")))
      .catch(showError);
  };

  return (
    <SectionCard title={t("backup.settings.title")} icon={<Lock />}>
      <div className="grid gap-3 lg:grid-cols-2">
        <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3 type-body-sm text-fg">
          <span>
            {t("backup.settings.encrypt")}
            <span className="block type-caption text-fg-secondary">{t("backup.settings.encryptHint")}</span>
          </span>
          <Switch checked={Boolean(settings.data.backup_encrypt)} disabled={save.isPending} onCheckedChange={(checked) => toggle("backup_encrypt", checked)} />
        </label>
        <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3 type-body-sm text-fg">
          <span>
            {t("backup.settings.approval")}
            <span className="block type-caption text-fg-secondary">{t("backup.settings.approvalHint")}</span>
          </span>
          <Switch checked={Boolean(settings.data.restore_requires_approval)} disabled={save.isPending} onCheckedChange={(checked) => toggle("restore_requires_approval", checked)} />
        </label>
      </div>
    </SectionCard>
  );
}

function CreateSheet({ encryptByDefault, onClose }: { encryptByDefault: boolean; onClose: () => void }) {
  const { t } = useTranslation("restaurant/security");
  const create = useCreateBackup();
  const showError = useErrorToast();
  const idem = useIdempotencyKey();
  const [note, setNote] = useState("");
  const [encrypt, setEncrypt] = useState(encryptByDefault);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("backup.create.title")}
      description={t("backup.create.hint")}
      submitLabel={t("backup.create.submit")}
      isSubmitting={create.isPending}
      isDirty={Boolean(note)}
      size="sm"
      onSubmit={async () => {
        try {
          await create.mutateAsync({ note: note.trim() || undefined, encrypt, key: idem.key });
          toast.success(t("backup.create.done"));
          onClose();
        } catch (error) {
          if (!shouldKeepIdempotencyKey(error)) idem.renew();

          showError(error);
        }
      }}
    >
      <div className="space-y-4">
        <FormField id="backup-note" label={t("backup.create.note")}>
          <Textarea id="backup-note" rows={2} maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} />
        </FormField>
        <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3 type-body-sm text-fg">
          <span>
            {t("backup.create.encrypt")}
            <span className="block type-caption text-fg-secondary">{t("backup.create.encryptHint")}</span>
          </span>
          <Switch checked={encrypt} onCheckedChange={setEncrypt} />
        </label>
      </div>
    </FormSheet>
  );
}

function RestoreSheet({ backup, approvalRequestId, onClose }: { backup: Backup; approvalRequestId?: string; onClose: () => void }) {
  const { t } = useTranslation("restaurant/security");
  const restore = useRestoreBackup();
  const showError = useErrorToast();
  const idem = useIdempotencyKey();
  const [phrase, setPhrase] = useState("");
  const [password, setPassword] = useState("");
  const [tried, setTried] = useState(false);
  const problems = restoreProblems(phrase, password);
  const locale = i18n.resolvedLanguage ?? "en";

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("backup.restore.title")}
      description={t("backup.restore.hint", { date: backup.created_at ? formatDateTime(backup.created_at, locale) : "—" })}
      submitLabel={t("backup.restore.submit")}
      submitVariant="destructive"
      isSubmitting={restore.isPending}
      isDirty={Boolean(phrase || password)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (problems.phrase || problems.password) return;

        try {
          await restore.mutateAsync({ backupId: backup.id, password, approvalRequestId, key: idem.key });
          toast.success(t("backup.restore.done"));
          onClose();
        } catch (error) {
          if (!shouldKeepIdempotencyKey(error)) idem.renew();

          showError(error);
        }
      }}
    >
      <div className="space-y-4">
        <InfoBanner tone="danger" title={t("backup.restore.warning")} description={t("backup.restore.warningHint")} />
        <FormField id="restore-phrase" label={t("backup.restore.phrase", { phrase: RESTORE_PHRASE })} required error={tried && problems.phrase ? t(problems.phrase, { phrase: RESTORE_PHRASE }) : undefined}>
          <Input id="restore-phrase" dir="ltr" autoComplete="off" value={phrase} onChange={(event) => setPhrase(event.target.value)} />
        </FormField>
        <FormField id="restore-password" label={t("backup.restore.password")} required error={tried && problems.password ? t(problems.password) : undefined}>
          <PasswordInput showLabel={t("common.showPassword")} hideLabel={t("common.hidePassword")} id="restore-password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
        </FormField>
      </div>
    </FormSheet>
  );
}

function BackupRow({ backup, step, onRestore, onRequest, onCancel, busy }: { backup: Backup; step: RestoreStep; onRestore: () => void; onRequest: () => void; onCancel: () => void; busy: boolean }) {
  const { t } = useTranslation("restaurant/security");
  const locale = i18n.resolvedLanguage ?? "en";
  const size = formatBytes(backup.size_bytes, locale);

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
      <div className="min-w-0 space-y-1">
        <p className="font-semibold text-fg"><bdi>{backup.created_at ? formatDateTime(backup.created_at, locale) : "—"}</bdi></p>
        <p className="flex flex-wrap items-center gap-2 type-caption text-fg-muted">
          {isEncrypted(backup) && (
            <span className="inline-flex items-center gap-1 rounded-full bg-success/10 px-2 py-0.5 text-success">
              <Lock aria-hidden="true" className="size-3" />
              {t("backup.encrypted")}
            </span>
          )}
          {backup.status && <span>{t(`backup.statuses.${backup.status}`, { defaultValue: backup.status })}</span>}
          {size && <bdi dir="ltr">{size}</bdi>}
          {backup.note && <bdi>{backup.note}</bdi>}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {step.step === "pending" ? (
          <>
            <StatusBadge status="pending" icon={<Hourglass aria-hidden="true" className="size-3" />}>{t("backup.waitingApproval")}</StatusBadge>
            <Button size="sm" variant="ghost" disabled={busy} onClick={onCancel}>{t("backup.cancelRequest")}</Button>
          </>
        ) : step.step === "request" ? (
          <Button size="sm" variant="outline" onClick={onRequest}>{t("backup.askApproval")}</Button>
        ) : (
          <>
            {step.step === "approved" && <StatusBadge status="success">{t("backup.approved")}</StatusBadge>}
            <Button size="sm" variant="outline" onClick={onRestore}>
              <RotateCcw aria-hidden="true" className="size-4" />
              {t("backup.restoreAction")}
            </Button>
          </>
        )}
      </div>
    </li>
  );
}

export function BackupsPage() {
  const { t } = useTranslation("restaurant/security");
  const canApprove = useCan(BACKUP.approve);
  const settings = useBackupSettings(true);
  const backups = useBackups(true);
  const requests = useRestoreRequests(undefined, canApprove);
  const ask = useRequestRestore();
  const decide = useDecideRestore();
  const showError = useErrorToast();
  const [creating, setCreating] = useState(false);
  const [restoring, setRestoring] = useState<{ backup: Backup; approvalRequestId?: string } | null>(null);
  const [requesting, setRequesting] = useState<Backup | null>(null);
  const requiresApproval = Boolean(settings.data?.restore_requires_approval);
  const rows = backups.data ?? [];

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("backup.title")}
        description={t("backup.description")}
        actions={
          <Button onClick={() => setCreating(true)}>
            <Plus aria-hidden="true" className="size-4" />
            {t("backup.create.open")}
          </Button>
        }
      />
      <SettingsCard />
      {requiresApproval && <InfoBanner tone="info" title={t("backup.approvalOn")} description={t("backup.approvalOnHint")} />}
      <SectionCard title={t("backup.list")} icon={<DatabaseBackup />} bodyClassName="px-0 pb-2">
        {backups.isPending ? (
          <Skeleton className="mx-5 h-32" />
        ) : backups.isError ? (
          <QueryErrorState error={backups.error} onRetry={() => void backups.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState icon={<DatabaseBackup aria-hidden="true" className="size-6" />} title={t("backup.empty")} />
        ) : (
          <ul className="divide-y divide-table-divider">
            {rows.map((backup) => {
              const step = restoreStep(backup.id, requiresApproval, requests.data ?? []);

              return (
                <BackupRow
                  key={backup.id}
                  backup={backup}
                  step={step}
                  busy={decide.isPending}
                  onRestore={() => setRestoring({ backup, approvalRequestId: step.step === "approved" ? step.request.id : undefined })}
                  onRequest={() => setRequesting(backup)}
                  onCancel={() => {
                    if (step.step !== "pending") return;

                    void decide
                      .mutateAsync({ id: step.request.id, decision: "cancel" })
                      .then(() => toast.success(t("backup.requestCancelled")))
                      .catch(showError);
                  }}
                />
              );
            })}
          </ul>
        )}
      </SectionCard>
      {creating && <CreateSheet encryptByDefault={Boolean(settings.data?.backup_encrypt)} onClose={() => setCreating(false)} />}
      {restoring && <RestoreSheet backup={restoring.backup} approvalRequestId={restoring.approvalRequestId} onClose={() => setRestoring(null)} />}
      {requesting && (
        <ReasonSheet
          title={t("backup.askTitle")}
          description={t("backup.askHint")}
          label={t("backup.askReason")}
          submitLabel={t("backup.askApproval")}
          onSubmit={async (reason) => {
            await ask.mutateAsync({ backupId: requesting.id, reason });
            toast.success(t("backup.asked"));
          }}
          onClose={() => setRequesting(null)}
        />
      )}
    </section>
  );
}
