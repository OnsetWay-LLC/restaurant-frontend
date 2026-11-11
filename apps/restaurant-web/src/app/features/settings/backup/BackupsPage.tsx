import {
  useState,
} from "react";

import {
  CalendarClock,
  DatabaseBackup,
  Download,
  Hourglass,
  Lock,
  Plus,
  RotateCcw,
  Trash2,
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
  Select,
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
  BACKUP_KINDS,
  INTERVAL_HOURS,
  RESTORE_PHRASE,
  backupActions,
  formatBytes,
  scheduleProblems,
  isEncrypted,
  restoreProblems,
  restoreStep,
  type Backup,
  type RestoreStep,
} from "./backup-logic";

import {
  downloadBackup,
  useBackupSchedule,
  useBackupSettings,
  useBackups,
  useDeleteBackup,
  useSaveBackupSchedule,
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

/*
 * SYS §3.6 nightly backup (hour, keeping) +
 * R1 §9 schedule (every 6/12/24 h) when the
 * server offers it.
 */
function NightlyCard() {
  const { t } = useTranslation("restaurant/security");
  const locale = i18n.resolvedLanguage ?? "en";
  const settings = useBackupSettings(true);
  const schedule = useBackupSchedule(true);
  const save = useSaveBackupSettings();
  const saveSchedule = useSaveBackupSchedule();
  const showError = useErrorToast();
  const [hour, setHour] = useState<string | null>(null);
  const [retention, setRetention] = useState<string | null>(null);

  if (settings.isPending || !settings.data) return null;

  const data = settings.data;
  const hourValue = hour ?? String(data.backup_hour ?? 3);
  const retentionValue = retention ?? String(data.retention_days ?? 30);
  const problems = scheduleProblems(hourValue, retentionValue);
  const dirty = Number(hourValue) !== (data.backup_hour ?? 3) || Number(retentionValue) !== (data.retention_days ?? 30);
  const done = () => toast.success(t("backup.settings.saved"));

  return (
    <SectionCard title={t("backup.nightly.title")} icon={<CalendarClock />}>
      <div className="space-y-4">
        <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3 type-body-sm text-fg">
          <span>
            {t("backup.nightly.enabled")}
            <span className="block type-caption text-fg-secondary">
              {data.last_auto_backup_at ? t("backup.nightly.last", { date: formatDateTime(data.last_auto_backup_at, locale) }) : t("backup.nightly.hint")}
            </span>
          </span>
          <Switch
            checked={Boolean(data.backup_enabled)}
            disabled={save.isPending}
            onCheckedChange={(checked) => {
              void save.mutateAsync({ backup_enabled: checked }).then(done).catch(showError);
            }}
          />
        </label>
        <div className="grid gap-3 sm:grid-cols-3">
          <FormField id="backup-hour" label={t("backup.nightly.hour")} error={problems.hour ? t("backup.nightly.hourError") : undefined}>
            <Input id="backup-hour" type="number" dir="ltr" min={0} max={23} value={hourValue} onChange={(event) => setHour(event.target.value)} />
          </FormField>
          <FormField id="backup-retention" label={t("backup.nightly.retention")} description={t("backup.nightly.retentionHint")} error={problems.retention ? t("backup.nightly.retentionError") : undefined}>
            <Input id="backup-retention" type="number" dir="ltr" min={1} max={3650} value={retentionValue} onChange={(event) => setRetention(event.target.value)} />
          </FormField>
          {schedule.isSuccess && (
            <FormField id="backup-interval" label={t("backup.nightly.interval")}>
              <Select
                aria-label={t("backup.nightly.interval")}
                dir={i18n.dir()}
                disabled={saveSchedule.isPending}
                value={String(schedule.data.interval_hours ?? 24)}
                onValueChange={(value) => {
                  void saveSchedule.mutateAsync({ interval_hours: Number(value) }).then(done).catch(showError);
                }}
                options={INTERVAL_HOURS.map((value) => ({ value: String(value), label: t("backup.nightly.every", { count: value }) }))}
              />
            </FormField>
          )}
        </div>
        {dirty && (
          <div className="flex justify-end">
            <Button
              disabled={save.isPending || Boolean(problems.hour || problems.retention)}
              onClick={() => {
                void save
                  .mutateAsync({ backup_hour: Number(hourValue), retention_days: Number(retentionValue) })
                  .then(() => {
                    setHour(null);
                    setRetention(null);
                    done();
                  })
                  .catch(showError);
              }}
            >
              {t("backup.nightly.save")}
            </Button>
          </div>
        )}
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
          // SYS §3.5: after a restore, sign in again and reload the app
          toast.info(t("backup.restore.signInAgain"));
          setTimeout(() => window.location.reload(), 2_500);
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

function BackupRow({ backup, step, onRestore, onRequest, onCancel, onDelete, busy }: { backup: Backup; step: RestoreStep; onRestore: () => void; onRequest: () => void; onCancel: () => void; onDelete: () => void; busy: boolean }) {
  const { t } = useTranslation("restaurant/security");
  const locale = i18n.resolvedLanguage ?? "en";
  const size = formatBytes(backup.size_bytes, locale);
  const showError = useErrorToast();
  const actions = backupActions(backup);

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
          {backup.kind && <span className="rounded-full bg-surface-muted px-2 py-0.5">{t(`backup.kinds.${backup.kind}`, { defaultValue: backup.kind })}</span>}
          {backup.status && <span>{t(`backup.statuses.${backup.status}`, { defaultValue: backup.status })}</span>}
          {backup.file_exists === false && backup.status !== "running" && <span className="text-danger">{t("backup.fileMissing")}</span>}
          {size && <bdi dir="ltr">{size}</bdi>}
          {backup.note && <bdi>{backup.note}</bdi>}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {actions.download && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              void downloadBackup(backup)
                .then(() => toast.info(t("backup.downloadWarning")))
                .catch(showError);
            }}
          >
            <Download aria-hidden="true" className="size-4" />
            {t("backup.download")}
          </Button>
        )}
        {actions.remove && (
          <Button size="sm" variant="ghost" disabled={busy} onClick={onDelete}>
            <Trash2 aria-hidden="true" className="size-4" />
            {t("backup.delete")}
          </Button>
        )}
        {!actions.restore ? null : step.step === "pending" ? (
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
  const [kind, setKind] = useState("");
  const backups = useBackups(true, kind || undefined);
  const remove = useDeleteBackup();
  const [deleting, setDeleting] = useState<Backup | null>(null);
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
      <NightlyCard />
      {requiresApproval && <InfoBanner tone="info" title={t("backup.approvalOn")} description={t("backup.approvalOnHint")} />}
      <SectionCard title={t("backup.list")} icon={<DatabaseBackup />} bodyClassName="px-0 pb-2">
        <div className="px-5 pb-3 sm:max-w-xs">
          <Select
            aria-label={t("backup.kindFilter")}
            dir={i18n.dir()}
            value={kind || "all"}
            onValueChange={(value) => setKind(value === "all" ? "" : value)}
            options={[{ value: "all", label: t("backup.allKinds") }, ...BACKUP_KINDS.map((value) => ({ value, label: t(`backup.kinds.${value}`) }))]}
          />
        </div>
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
                  busy={decide.isPending || remove.isPending}
                  onDelete={() => setDeleting(backup)}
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
      {deleting && (
        <FormSheet
          open
          onOpenChange={() => setDeleting(null)}
          title={t("backup.deleteTitle")}
          description={t("backup.deleteHint", { date: deleting.created_at ? formatDateTime(deleting.created_at, i18n.resolvedLanguage ?? "en") : "—" })}
          submitLabel={t("backup.delete")}
          submitVariant="destructive"
          isSubmitting={remove.isPending}
          isDirty={false}
          size="sm"
          onSubmit={async () => {
            try {
              await remove.mutateAsync(deleting.id);
              toast.success(t("backup.deleted"));
              setDeleting(null);
            } catch (error) {
              showError(error);
            }
          }}
        >
          <InfoBanner tone="danger" title={t("backup.deleteWarning")} />
        </FormSheet>
      )}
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
