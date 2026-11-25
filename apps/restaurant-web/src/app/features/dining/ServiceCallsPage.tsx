import {
  useMemo,
  useState,
} from "react";

import {
  BellOff,
  BellRing,
  Clock,
  Pencil,
  Plus,
  Siren,
  Sparkles,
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
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  FormField,
  IconButton,
  Input,
  PageHeader,
  Select,
  Skeleton,
  StatTile,
  Switch,
  toast,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../branch/branch-context";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  LeavePageGuard,
} from "../../templates/LeavePageGuard";

import {
  Section as Card,
} from "../menu/menu-ui";

import {
  DIN,
  usePageBranch,
} from "./dining-common";

import {
  ServiceHistoryCard,
} from "./ServiceHistoryCard";

import {
  serviceCode,
  serviceItemProblems,
  serviceSettingsProblems,
  splitSeconds,
  useDeleteServiceItem,
  useSaveServiceItem,
  useSaveServiceSettings,
  useSeedServiceItems,
  useServiceCatalog,
  useServiceReport,
  useServiceSettings,
  type ServiceItem,
  type ServiceSettings,
} from "./service-common";

function ItemSheet({
  branchId,
  item,
  nextOrder,
  onClose,
}: {
  branchId: string;
  item: ServiceItem | null;
  nextOrder: number;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/dining");
  const showError = useErrorToast();
  const save = useSaveServiceItem();
  const [ar, setAr] = useState(item?.names.ar ?? "");
  const [en, setEn] = useState(item?.names.en ?? "");
  const [defaultQty, setDefaultQty] = useState(String(item?.default_qty ?? 1));
  const [maxQty, setMaxQty] = useState(String(item?.max_qty ?? 10));
  const [active, setActive] = useState(item?.is_active ?? true);
  const [tried, setTried] = useState(false);
  const problems = serviceItemProblems({ ar, en, defaultQty, maxQty });
  const show = (key: keyof typeof problems) => (tried && problems[key] ? t(problems[key]) : undefined);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={item ? t("service.editNamed", { name: i18n.language === "ar" ? item.names.ar : item.names.en || item.names.ar }) : t("service.add")}
      submitLabel={t("common.save")}
      isSubmitting={save.isPending}
      isDirty={tried || ar !== (item?.names.ar ?? "") || en !== (item?.names.en ?? "")}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length > 0) return;

        const names = { ar: ar.trim(), en: en.trim() };
        const body = { names, default_qty: Number(defaultQty), max_qty: Number(maxQty), is_active: active };

        try {
          await save.mutateAsync(item ? { id: item.id, body } : { body: { ...body, branch_id: branchId, code: serviceCode(names), sort_order: nextOrder } });
          toast.success(t("service.saved"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="service-ar" label={t("service.nameAr")} required error={show("ar")}>
        <Input id="service-ar" dir="rtl" lang="ar" maxLength={60} value={ar} onChange={(event) => setAr(event.target.value)} />
      </FormField>
      <FormField id="service-en" label={t("service.nameEn")} required error={show("en")}>
        <Input id="service-en" dir="ltr" lang="en" maxLength={60} value={en} onChange={(event) => setEn(event.target.value)} />
      </FormField>
      <div className="grid grid-cols-2 gap-3">
        <FormField id="service-default" label={t("service.defaultQty")} error={show("defaultQty")}>
          <Input id="service-default" inputMode="numeric" dir="ltr" value={defaultQty} onChange={(event) => setDefaultQty(event.target.value.replace(/\D/g, ""))} />
        </FormField>
        <FormField id="service-max" label={t("service.maxQty")} error={show("maxQty")}>
          <Input id="service-max" inputMode="numeric" dir="ltr" value={maxQty} onChange={(event) => setMaxQty(event.target.value.replace(/\D/g, ""))} />
        </FormField>
      </div>
      <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3">
        <span className="type-body-sm font-semibold text-fg">{t("service.active")}</span>
        <Switch checked={active} onCheckedChange={setActive} />
      </label>
    </FormSheet>
  );
}

function SettingsCard({
  branchId,
  data,
}: {
  branchId: string;
  data: ServiceSettings;
}) {
  const { t } = useTranslation("restaurant/dining");
  const showError = useErrorToast();
  const save = useSaveServiceSettings();
  const [ring, setRing] = useState(String(data.ring_interval_seconds ?? 15));
  const [escalate, setEscalate] = useState(String(data.escalate_after_seconds ?? 60));
  const [maxRings, setMaxRings] = useState(String(data.max_rings ?? 40));
  const [allowNote, setAllowNote] = useState(data.allow_note !== false);
  const [dirty, setDirty] = useState(false);
  const problems = serviceSettingsProblems({ ring, escalate, maxRings });
  const digits = (set: (value: string) => void) => (event: { target: { value: string } }) => {
    setDirty(true);
    set(event.target.value.replace(/\D/g, ""));
  };

  return (
    <Card title={t("service.settingsTitle")} description={t("service.settingsHint")}>
      <LeavePageGuard when={dirty} />
      <div className="grid gap-4 sm:grid-cols-3">
        <FormField id="service-ring" label={t("service.ring")} description={t("service.ringHint")} error={problems.ring ? t(problems.ring) : undefined}>
          <Input id="service-ring" inputMode="numeric" dir="ltr" value={ring} onChange={digits(setRing)} />
        </FormField>
        <FormField id="service-escalate" label={t("service.escalate")} description={t("service.escalateHint")} error={problems.escalate ? t(problems.escalate) : undefined}>
          <Input id="service-escalate" inputMode="numeric" dir="ltr" value={escalate} onChange={digits(setEscalate)} />
        </FormField>
        <FormField id="service-max-rings" label={t("service.maxRings")} description={t("service.maxRingsHint")} error={problems.maxRings ? t(problems.maxRings) : undefined}>
          <Input id="service-max-rings" inputMode="numeric" dir="ltr" value={maxRings} onChange={digits(setMaxRings)} />
        </FormField>
      </div>
      <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3">
        <span>
          <span className="block type-body-sm font-semibold text-fg">{t("service.allowNote")}</span>
          <span className="type-caption text-fg-secondary">{t("service.allowNoteHint")}</span>
        </span>
        <Switch
          checked={allowNote}
          onCheckedChange={(value) => {
            setDirty(true);
            setAllowNote(value);
          }}
        />
      </label>
      <div className="flex justify-end">
        <Button
          disabled={!dirty || Object.keys(problems).length > 0 || save.isPending}
          onClick={() => {
            void save
              .mutateAsync({ branchId, body: { ring_interval_seconds: Number(ring), escalate_after_seconds: Number(escalate), max_rings: Number(maxRings), allow_note: allowNote } })
              .then(() => {
                setDirty(false);
                toast.success(t("service.settingsSaved"));
              })
              .catch(showError);
          }}
        >
          {save.isPending ? t("common.saving") : t("common.save")}
        </Button>
      </div>
    </Card>
  );
}

const isoDay = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/*
 * How fast calls were answered, last 30 days.
 */
function ReportCard({
  branchId,
}: {
  branchId: string;
}) {
  const { t } = useTranslation("restaurant/dining");
  const language = i18n.resolvedLanguage ?? "en";
  const params = useMemo(() => {
    const today = new Date();

    return { branch_id: branchId, from: isoDay(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 29)), to: isoDay(today), tz: Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Amman" };
  }, [branchId]);
  const report = useServiceReport(params);
  const duration = (value: number | null | undefined) => {
    const parts = splitSeconds(value);

    return parts ? t("service.duration", { minutes: parts.minutes, seconds: parts.seconds }) : "—";
  };

  if (report.isPending) return <Skeleton className="h-40 w-full" />;

  if (report.isError || !report.data) return null;

  const { overall, per_waiter: waiters, items_requested: items } = report.data;

  return (
    <Card title={t("service.reportTitle")} description={t("service.reportHint")}>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile icon={<BellRing aria-hidden="true" />} label={t("service.total")} value={overall.total} />
        <StatTile icon={<BellOff aria-hidden="true" />} label={t("service.unanswered")} value={overall.unanswered} tone={overall.unanswered > 0 ? "warning" : "neutral"} />
        <StatTile icon={<Siren aria-hidden="true" />} label={t("service.escalated")} value={overall.escalated} tone={overall.escalated > 0 ? "danger" : "neutral"} />
        <StatTile icon={<Clock aria-hidden="true" />} label={t("service.avg")} value={duration(overall.avg_seconds)} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-2">
          <p className="type-body-sm font-semibold text-fg">{t("service.byWaiter")}</p>
          {waiters.length === 0 ? (
            <p className="type-body-sm text-fg-secondary">{t("service.noData")}</p>
          ) : (
            <ul className="divide-y divide-border rounded-card border border-border">
              {waiters.map((row) => (
                <li key={row.user_id} className="flex items-center justify-between gap-2 p-2.5 type-body-sm">
                  <bdi className="font-semibold text-fg">{row.name}</bdi>
                  <span className="text-fg-secondary">{t("service.waiterLine", { count: row.answered, avg: duration(row.avg_seconds) })}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="space-y-2">
          <p className="type-body-sm font-semibold text-fg">{t("service.topItems")}</p>
          {items.length === 0 ? (
            <p className="type-body-sm text-fg-secondary">{t("service.noData")}</p>
          ) : (
            <ul className="divide-y divide-border rounded-card border border-border">
              {items.map((row) => (
                <li key={row.code} className="flex items-center justify-between gap-2 p-2.5 type-body-sm">
                  <span className="text-fg">{row.names?.[language] || row.names?.ar || row.names?.en}</span>
                  <span className="tabular-nums text-fg-secondary">{t("service.itemLine", { count: row.times, quantity: row.total_quantity })}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Card>
  );
}

/*
 * ==========================================
 * TABLE SERVICE — /dining/service (C1 §8)
 * ==========================================
 *
 * What guests can ask for from the table QR,
 * how the waiter's screen rings, and how fast
 * calls get answered.
 */
export function ServiceCallsPage() {
  const { t } = useTranslation("restaurant/dining");
  const { branches } = useBranchContext();
  const showError = useErrorToast();
  const [branchId, setBranchId] = usePageBranch();
  const canReport = useCan("pos.qr.report");
  const canManage = useCan(DIN.qrManage);
  const catalog = useServiceCatalog(branchId);
  const settings = useServiceSettings(branchId);
  const seed = useSeedServiceItems();
  const remove = useDeleteServiceItem();
  const [editing, setEditing] = useState<ServiceItem | "new" | null>(null);
  const [deleting, setDeleting] = useState<ServiceItem | null>(null);
  const items = catalog.data ?? [];
  const label = (item: ServiceItem) => (i18n.language === "ar" ? item.names.ar || item.names.en : item.names.en || item.names.ar) ?? "";

  return (
    <section className="space-y-5">
      <PageHeader title={t("service.title")} description={t("service.description")} />
      <div className="max-w-xs">
        <Select aria-label={t("common.branch")} dir={i18n.dir()} value={branchId} onValueChange={setBranchId} options={branches.map((row) => ({ value: row.id, label: row.name }))} />
      </div>

      <Card
        title={t("service.catalogTitle")}
        description={t("service.catalogHint")}
        aside={
          canManage && (
            <Button size="sm" onClick={() => setEditing("new")}>
              <Plus aria-hidden="true" className="size-4" />
              {t("service.add")}
            </Button>
          )
        }
      >
        {catalog.isPending ? (
          <Skeleton className="h-32 w-full" />
        ) : catalog.isError ? (
          <QueryErrorState error={catalog.error} onRetry={() => void catalog.refetch()} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<BellRing aria-hidden="true" className="size-6" />}
            title={t("service.empty")}
            description={t("service.emptyHint")}
            action={
              canManage ? (
                <Button
                  variant="outline"
                  disabled={seed.isPending}
                  onClick={() => {
                    void seed
                      .mutateAsync(branchId)
                      .then(() => toast.success(t("service.seeded")))
                      .catch(showError);
                  }}
                >
                  <Sparkles aria-hidden="true" className="size-4" />
                  {t("service.seed")}
                </Button>
              ) : undefined
            }
          />
        ) : (
          <ul className="divide-y divide-border rounded-card border border-border">
            {items.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
                <span className="min-w-0">
                  <span className="block type-body-sm font-semibold text-fg">{label(item)}</span>
                  <span className="type-caption text-fg-secondary">{t("service.qtyLine", { def: item.default_qty, max: item.max_qty })}</span>
                </span>
                <span className="flex items-center gap-1">
                  {!item.is_active && <Badge variant="neutral">{t("service.inactive")}</Badge>}
                  {canManage && (
                    <>
                      <IconButton variant="ghost" aria-label={t("service.editNamed", { name: label(item) })} icon={<Pencil />} onClick={() => setEditing(item)} />
                      <IconButton variant="ghost" aria-label={t("service.deleteNamed", { name: label(item) })} icon={<Trash2 />} onClick={() => setDeleting(item)} />
                    </>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {settings.data && <SettingsCard key={`settings:${branchId}`} branchId={branchId} data={settings.data} />}

      {canReport && branchId && <ReportCard branchId={branchId} />}

      {canReport && branchId && <ServiceHistoryCard key={`history:${branchId}`} branchId={branchId} />}

      {editing && <ItemSheet branchId={branchId} item={editing === "new" ? null : editing} nextOrder={items.length + 1} onClose={() => setEditing(null)} />}
      {deleting && (
        <ConfirmDialog
          open
          onOpenChange={() => setDeleting(null)}
          title={t("service.deleteTitle", { name: label(deleting) })}
          description={t("service.deleteHint")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("service.delete")}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await remove.mutateAsync(deleting.id);
            toast.success(t("service.deleted"));
          }}
          onConfirmError={showError}
        />
      )}
    </section>
  );
}
