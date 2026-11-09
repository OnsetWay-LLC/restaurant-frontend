import {
  useState,
} from "react";

import {
  formatDay,
  todayDay,
} from "@onsetway/app-kit";

import {
  CalendarCheck,
  HandCoins,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  FormField,
  IconButton,
  InfoBanner,
  Input,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@onsetway/ui";

import {
  shouldKeepIdempotencyKey,
  useIdempotencyKey,
} from "../../lib/idempotency";

import {
  useMoney,
} from "../../lib/money";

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
  HandoverSheet,
} from "./HandoverSheet";

import {
  POS,
  useBusinessDays,
  useCloseDay,
  useStaff,
} from "./pos-common";

import {
  usePosErrorToast,
} from "./pos-errors";

import type {
  BusinessDay,
} from "./pos-types";

import {
  BranchSelect,
  DayInput,
} from "./pos-ui";

function CloseDaySheet({
  branchId,
  onClose,
}: {
  branchId: string;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/pos");
  const showError = usePosErrorToast();
  const close = useCloseDay();
  const idempotency = useIdempotencyKey();
  const [day, setDay] = useState(todayDay());

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("days.close")}
      description={t("days.closeHint")}
      submitLabel={t("days.closeConfirm")}
      submitDisabled={!day}
      isSubmitting={close.isPending}
      isDirty={false}
      size="sm"
      onSubmit={async () => {
        try {
          await close.mutateAsync({ body: { branch_id: branchId, business_date: day }, key: idempotency.key });
          toast.success(t("days.closed"));
          onClose();
        } catch (error) {
          showError(error);
          if (!shouldKeepIdempotencyKey(error)) idempotency.renew();
        }
      }}
    >
      <InfoBanner tone="warning" title={t("days.checkFirst")} description={t("days.checkFirstHint")} />
      <FormField id="close-day" label={t("common.businessDate")} required>
        <Input id="close-day" type="date" dir="ltr" max={todayDay()} value={day} onChange={(event) => setDay(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}

/*
 * ==========================================
 * BUSINESS DAYS — /pos/business-days (§2.6)
 * ==========================================
 *
 * End of day: every shift of the day must be
 * closed first. A closed day takes no new
 * shifts.
 */
export function BusinessDaysPage() {
  const { t } = useTranslation("restaurant/pos");
  const language = i18n.resolvedLanguage ?? "en";
  const { format } = useMoney();
  const staff = useStaff();
  const canClose = useCan(POS.dayUpdate);
  const canHandover = useCan(POS.handoverCreate);
  const [branchId, setBranchId] = usePageBranch();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const query = useBusinessDays({ branch_id: branchId || undefined, from: from || undefined, to: to || undefined });
  const [closing, setClosing] = useState(false);
  const [handover, setHandover] = useState<BusinessDay | null>(null);
  const rows = query.data ?? [];

  return (
    <>
      <ListPageTemplate
        title={t("days.title")}
        description={t("days.description")}
        total={rows.length}
        primaryAction={canClose ? <Button disabled={!branchId} onClick={() => setClosing(true)}>{t("days.close")}</Button> : undefined}
        filters={
          <div className="flex w-full flex-col gap-2 sm:flex-row">
            <BranchSelect value={branchId} onChange={setBranchId} />
            <DayInput id="days-from" label={t("common.from")} value={from} onChange={setFrom} />
            <DayInput id="days-to" label={t("common.to")} value={to} onChange={setTo} />
          </div>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isFiltered={Boolean(from || to)}
        onClearFilters={() => { setFrom(""); setTo(""); }}
        isEmpty={rows.length === 0}
        empty={{ icon: <CalendarCheck aria-hidden="true" className="size-6" />, title: t("days.empty"), description: t("days.emptyHint") }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("common.businessDate")}</TableHead>
                <TableHead>{t("days.shifts")}</TableHead>
                <TableHead>{t("days.variance")}</TableHead>
                <TableHead>{t("days.closedBy")}</TableHead>
                <TableHead>{t("days.closedAt")}</TableHead>
                {canHandover && <TableHead>{t("common.actions")}</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <span className="font-semibold text-fg">{formatDay(row.business_date, language)}</span>
                    {row.late_close && <Badge variant="warning" className="ms-2">{t("days.late")}</Badge>}
                  </TableCell>
                  <TableCell className="tabular-nums">{row.total_shifts_included}</TableCell>
                  <TableCell className="tabular-nums">{format(row.total_approved_variance, { signed: true })}</TableCell>
                  <TableCell><bdi>{staff.nameOf(row.closed_by)}</bdi></TableCell>
                  <TableCell>{formatDateTime(row.closed_at, language)}</TableCell>
                  {canHandover && (
                    <TableCell>
                      <IconButton variant="ghost" aria-label={t("handovers.addFor", { day: formatDay(row.business_date, language) })} icon={<HandCoins />} onClick={() => setHandover(row)} />
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {closing && <CloseDaySheet branchId={branchId} onClose={() => setClosing(false)} />}
      {handover && <HandoverSheet source={{ businessDayId: handover.id }} counted={null} onClose={() => setHandover(null)} />}
    </>
  );
}
