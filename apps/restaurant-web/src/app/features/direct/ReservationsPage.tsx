import {
  useState,
} from "react";

import {
  Ban,
  CalendarClock,
  Settings2,
  Users,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  FormField,
  Input,
  Select,
  Skeleton,
  StatTile,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@onsetway/ui";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  usePageBranch,
} from "../dining/dining-common";

import {
  BookingContact,
  BranchMessageEditor,
} from "@onsetway/self-service";

import {
  BranchSelect,
  ReasonSheet,
} from "../pos/pos-ui";

import {
  canCancelReservation,
  reservationName,
  reservationPhone,
  daySummary,
  DRC,
  RESERVATION_STATUSES,
  reservationProblems,
  useCancelReservation,
  useReservations,
  useReservationSettings,
  lastBookingStart,
  useSaveReservationSettings,
  type Reservation,
  type ReservationSettings,
} from "./direct-common";

const STATUS_TONE: Record<string, "info" | "success" | "neutral" | "danger" | "warning"> = {
  booked: "info",
  seated: "success",
  completed: "neutral",
  cancelled: "neutral",
  no_show: "danger",
};

const today = () => {
  const now = new Date();

  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};

function SettingsSheet({
  branchId,
  data,
  onClose,
}: {
  branchId: string;
  data: ReservationSettings;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/dining");
  const showError = useErrorToast();
  const save = useSaveReservationSettings();
  const [enabled, setEnabled] = useState(data.enabled);
  const [values, setValues] = useState({
    slot: String(data.slot_minutes ?? 30),
    duration: String(data.duration_minutes ?? 90),
    open: data.open_time ?? "12:00",
    close: data.close_time ?? "23:00",
    party: String(data.max_party_size ?? 10),
    advance: String(data.advance_days ?? 14),
    notice: String(data.min_notice_minutes ?? 60),
    capacity: String(data.capacity_percent ?? 100),
  });
  const [dirty, setDirty] = useState(false);
  const [tried, setTried] = useState(false);
  const problems = reservationProblems(values);
  // the last time a guest can pick: a booking must end by closing (what the server offers)
  const lastStart = lastBookingStart(values.open, values.close, Number(values.slot), Number(values.duration));
  const field = (key: keyof typeof values, numeric = true) => ({
    id: `rsv-${key}`,
    dir: "ltr" as const,
    inputMode: numeric ? ("numeric" as const) : undefined,
    type: numeric ? undefined : "time",
    value: values[key],
    onChange: (event: { target: { value: string } }) => {
      setDirty(true);
      setValues((current) => ({ ...current, [key]: numeric ? event.target.value.replace(/\D/g, "") : event.target.value }));
    },
  });
  const error = (key: keyof typeof values) => (tried && problems[key] ? t(problems[key]) : undefined);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("reservations.settingsTitle")}
      description={t("reservations.settingsHint")}
      submitLabel={t("common.save")}
      isSubmitting={save.isPending}
      isDirty={dirty}
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length > 0) return;

        try {
          await save.mutateAsync({
            branchId,
            body: { enabled, slot_minutes: Number(values.slot), duration_minutes: Number(values.duration), open_time: values.open, close_time: values.close, max_party_size: Number(values.party), advance_days: Number(values.advance), min_notice_minutes: Number(values.notice), capacity_percent: Number(values.capacity) },
          });
          toast.success(t("reservations.settingsSaved"));
          onClose();
        } catch (failure) {
          showError(failure);
        }
      }}
    >
      <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3">
        <span>
          <span className="block type-body-sm font-semibold text-fg">{t("reservations.enabled")}</span>
          <span className="type-caption text-fg-secondary">{t("reservations.enabledHint")}</span>
        </span>
        <Switch
          checked={enabled}
          onCheckedChange={(value) => {
            setDirty(true);
            setEnabled(value);
          }}
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField id="rsv-open" label={t("reservations.open")} error={error("open")}>
          <Input {...field("open", false)} />
        </FormField>
        <FormField id="rsv-close" label={t("reservations.close")} description={lastStart ? t("reservations.closeHint", { time: lastStart }) : t("reservations.closeHintNone")} error={error("close")}>
          <Input {...field("close", false)} />
        </FormField>
        <FormField id="rsv-slot" label={t("reservations.slot")} description={t("reservations.slotHint")} error={error("slot")}>
          <Input {...field("slot")} />
        </FormField>
        <FormField id="rsv-duration" label={t("reservations.duration")} description={t("reservations.durationHint")} error={error("duration")}>
          <Input {...field("duration")} />
        </FormField>
        <FormField id="rsv-party" label={t("reservations.maxParty")} error={error("party")}>
          <Input {...field("party")} />
        </FormField>
        <FormField id="rsv-capacity" label={t("reservations.capacity")} description={t("reservations.capacityHint")} error={error("capacity")}>
          <Input {...field("capacity")} />
        </FormField>
        <FormField id="rsv-advance" label={t("reservations.advance")} description={t("reservations.advanceHint")} error={error("advance")}>
          <Input {...field("advance")} />
        </FormField>
        <FormField id="rsv-notice" label={t("reservations.notice")} description={t("reservations.noticeHint")} error={error("notice")}>
          <Input {...field("notice")} />
        </FormField>
      </div>

      {/* the WhatsApp confirmation message (saved on its own) */}
      <BranchMessageEditor branchId={branchId} />
    </FormSheet>
  );
}

/*
 * ==========================================
 * TABLE BOOKINGS — /dining/reservations (C1 §9)
 * ==========================================
 *
 * The day's bookings from the guest booking
 * page: time, who, how many. Seats are held, not
 * a given table. Cancel with a reason; the
 * booking rules sit behind "Booking settings".
 */
export function ReservationsPage() {
  const { t } = useTranslation("restaurant/dining");
  const language = i18n.resolvedLanguage ?? "en";
  const canSettings = useCan(DRC.settings);
  const [branchId, setBranchId] = usePageBranch();
  const [date, setDate] = useState(today);
  const [status, setStatus] = useState("all");
  const query = useReservations({ branch_id: branchId, date, ...(status !== "all" ? { status } : {}) });
  const settings = useReservationSettings(branchId, canSettings);
  const cancel = useCancelReservation();
  const [cancelling, setCancelling] = useState<Reservation | null>(null);
  const [editing, setEditing] = useState(false);
  const rows = query.data ?? [];
  const summary = daySummary(rows);
  const time = (iso: string) => formatDateTime(iso, language, { timeStyle: "short" });

  return (
    <>
      <ListPageTemplate
        title={t("reservations.title")}
        description={t("reservations.description")}
        total={rows.length}
        primaryAction={
          canSettings ? (
            <Button variant="outline" disabled={!settings.data} onClick={() => setEditing(true)}>
              <Settings2 aria-hidden="true" className="size-4" />
              {t("reservations.settings")}
            </Button>
          ) : undefined
        }
        summary={
          settings.isPending && canSettings ? (
            <Skeleton className="h-16 w-full" />
          ) : (
            <div className="grid gap-3 sm:grid-cols-3">
              <StatTile icon={<CalendarClock aria-hidden="true" />} label={t("reservations.bookings")} value={summary.bookings} />
              <StatTile icon={<Users aria-hidden="true" />} label={t("reservations.seats")} value={summary.seats} />
              {canSettings && settings.data && <StatTile icon={<Settings2 aria-hidden="true" />} label={t("reservations.booking")} value={settings.data.enabled ? t("reservations.on") : t("reservations.off")} tone={settings.data.enabled ? "success" : "neutral"} />}
            </div>
          )
        }
        filters={
          <div className="flex w-full flex-col gap-2 sm:flex-row">
            <BranchSelect value={branchId} onChange={setBranchId} />
            <div className="w-full sm:max-w-[11rem]">
              <Input type="date" aria-label={t("reservations.date")} dir="ltr" value={date} onChange={(event) => setDate(event.target.value || today())} />
            </div>
            <div className="w-full sm:max-w-[12rem]">
              <Select
                aria-label={t("reservations.status")}
                dir={i18n.dir()}
                value={status}
                onValueChange={setStatus}
                options={[{ value: "all", label: t("reservations.allStatuses") }, ...RESERVATION_STATUSES.map((value) => ({ value, label: t(`reservations.statuses.${value}`) }))]}
              />
            </div>
          </div>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isFiltered={status !== "all"}
        onClearFilters={() => setStatus("all")}
        isEmpty={rows.length === 0}
        empty={{ icon: <CalendarClock aria-hidden="true" className="size-6" />, title: t("reservations.empty"), description: t("reservations.emptyHint") }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("reservations.time")}</TableHead>
                <TableHead>{t("reservations.guest")}</TableHead>
                <TableHead>{t("reservations.phone")}</TableHead>
                <TableHead>{t("reservations.party")}</TableHead>
                <TableHead>{t("reservations.status")}</TableHead>
                <TableHead>{t("common.actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const who = reservationName(row) || t("reservations.noName");
                const phone = reservationPhone(row);

                return (
                  <TableRow key={row.id}>
                    <TableCell>
                      <bdi dir="ltr" className="font-semibold tabular-nums text-fg">{`${time(row.starts_at)} – ${time(row.ends_at)}`}</bdi>
                    </TableCell>
                    <TableCell>
                      <bdi className="font-semibold text-fg">{who}</bdi>
                      <p className="type-caption text-fg-secondary">
                        {t("reservations.codeLabel", { code: row.code })}
                        {row.table_code ? <> · <bdi>{row.table_code}</bdi></> : null}
                      </p>
                      {row.notes && <p className="type-caption text-fg-secondary"><bdi>{row.notes}</bdi></p>}
                    </TableCell>
                    <TableCell>
                      {/* its own column; the number itself dials */}
                      {phone ? (
                        <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className="whitespace-nowrap type-body-sm font-semibold tabular-nums text-brand-primary underline-offset-2 hover:underline" dir="ltr">
                          {phone}
                        </a>
                      ) : (
                        <span className="type-caption text-fg-muted">—</span>
                      )}
                    </TableCell>
                    <TableCell className="tabular-nums">{t("reservations.people", { count: row.party_size })}</TableCell>
                    <TableCell><Badge variant={STATUS_TONE[row.status] ?? "neutral"}>{t(`reservations.statuses.${row.status}`, { defaultValue: row.status })}</Badge></TableCell>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {phone && row.status === "booked" && (
                          <BookingContact compact branchId={branchId} booking={{ name: reservationName(row), phone, partySize: row.party_size, startsAt: row.starts_at, code: row.code, table: row.table_code ?? null }} />
                        )}
                        {canCancelReservation(row) && (
                          // a word, not a bare icon: "إلغاء الحجز"
                          <Button size="sm" variant="outline" className="border-danger/40 text-danger hover:bg-danger/10" aria-label={t("reservations.cancelNamed", { name: who })} onClick={() => setCancelling(row)}>
                            <Ban aria-hidden="true" className="size-4" />
                            {t("reservations.cancel")}
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {cancelling && (
        <ReasonSheet
          title={t("reservations.cancelTitle", { time: time(cancelling.starts_at) })}
          description={t("reservations.cancelHint")}
          label={t("reservations.reason")}
          submitLabel={t("reservations.cancel")}
          destructive
          onClose={() => setCancelling(null)}
          onSubmit={async (reason) => {
            await cancel.mutateAsync({ id: cancelling.id, reason });
            toast.success(t("reservations.cancelled"));
          }}
        />
      )}
      {editing && settings.data && <SettingsSheet key={branchId} branchId={branchId} data={settings.data} onClose={() => setEditing(false)} />}
    </>
  );
}
