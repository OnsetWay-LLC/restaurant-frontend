import {
  useState,
} from "react";

import {
  CalendarClock,
  History,
  PackageX,
} from "lucide-react";

import {
  useParams,
} from "react-router-dom";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useAuthSession,
} from "@onsetway/auth";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  EmptyState,
  FormField,
  Input,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  shouldKeepIdempotencyKey,
  useIdempotencyKey,
} from "../../../lib/idempotency";

import {
  DetailPageTemplate,
} from "../../../templates/DetailPageTemplate";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  useStaff,
} from "../../pos/pos-common";

import {
  useBooks,
  usePostableAccounts,
} from "../accounting.queries";

import type {
  Book,
} from "../accounting.types";

import {
  AccountPicker,
  Amount,
} from "../components/accounting-ui";

import {
  useCostCenterNames,
} from "../cost-centers/cost-centers.api";

import {
  N7,
  humanize,
} from "../n7-common";

import {
  useN7ErrorToast,
} from "../n7-errors";

import {
  EntryLink,
  Fact,
  NoteSheet,
  ToneBadge,
} from "../n7-ui";

import {
  useBranchName,
  useDay,
  useMonthLabel,
} from "../n7-hooks";

import {
  useAdjustCost,
  useAssetSchedule,
  useDisposalAction,
  useDisposeAsset,
  useFixedAsset,
} from "./fixed-assets.api";

import {
  ASSET_TONE,
  DISPOSAL_TONE,
  adjustBody,
  adjustProblems,
  canDecideDisposal,
  canDispose,
  canEditAsset,
  disposeBody,
  disposeProblems,
  type AdjustValues,
  type DisposeValues,
} from "./fixed-assets.logic";

import type {
  Disposal,
  FixedAsset,
} from "./fixed-assets.types";

import {
  FixedAssetFormSheet,
} from "./FixedAssetFormSheet";

/*
 * The book an asset's entries go to: its
 * branch's own book, else the mother's.
 */
function bookOf(books: readonly Book[], branchId: string | undefined): Book | null {
  const own = books.find((book) => book.branchId === branchId && book.initialized && !book.isMother && !book.linkedToMother);

  return own ?? books.find((book) => book.isMother) ?? null;
}

function AdjustCostSheet({
  asset,
  bookId,
  onClose,
}: {
  asset: FixedAsset;
  bookId: string | null;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/accounting");
  const showError = useN7ErrorToast();
  const adjust = useAdjustCost();
  const idempotency = useIdempotencyKey();
  const accounts = usePostableAccounts(true, bookId);
  const [values, setValues] = useState<AdjustValues>({ amount: "", offset_account_id: "", effective_date: "", reason: "" });
  const [tried, setTried] = useState(false);
  const problems = adjustProblems(values);
  const set = (patch: Partial<AdjustValues>) => setValues((current) => ({ ...current, ...patch }));
  const error = (key: keyof AdjustValues) => (tried && problems[key] ? t(problems[key] ?? "", { min: 3, max: 500 }) : undefined);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("fixedAssets.adjust.title")}
      description={t("fixedAssets.adjust.hint")}
      submitLabel={t("fixedAssets.adjust.submit")}
      isSubmitting={adjust.isPending}
      isDirty={Boolean(values.amount || values.reason)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          await adjust.mutateAsync({ id: asset.id, body: adjustBody(values), key: idempotency.key });
          toast.success(t("fixedAssets.adjust.done"));
          onClose();
        } catch (failure) {
          showError(failure);
          if (!shouldKeepIdempotencyKey(failure)) idempotency.renew();
        }
      }}
    >
      <FormField id="adj-amount" label={t("fixedAssets.adjust.amount")} required error={error("amount")}>
        <Input id="adj-amount" inputMode="decimal" dir="ltr" value={values.amount} onChange={(event) => set({ amount: event.target.value })} />
      </FormField>
      <FormField id="adj-account" label={t("fixedAssets.form.offsetAccount")} required error={error("offset_account_id")}>
        <AccountPicker id="adj-account" accounts={accounts.data ?? []} value={values.offset_account_id} onChange={(id) => set({ offset_account_id: id })} isInvalid={Boolean(error("offset_account_id"))} />
      </FormField>
      <FormField id="adj-date" label={t("fixedAssets.adjust.date")} required error={error("effective_date")}>
        <Input id="adj-date" type="date" dir="ltr" value={values.effective_date} onChange={(event) => set({ effective_date: event.target.value })} />
      </FormField>
      <FormField id="adj-reason" label={t("n7.reason")} required error={error("reason")}>
        <Textarea id="adj-reason" rows={3} maxLength={500} value={values.reason} onChange={(event) => set({ reason: event.target.value })} />
      </FormField>
    </FormSheet>
  );
}

function DisposeSheet({
  asset,
  bookId,
  onClose,
}: {
  asset: FixedAsset;
  bookId: string | null;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/accounting");
  const showError = useN7ErrorToast();
  const dispose = useDisposeAsset();
  const idempotency = useIdempotencyKey();
  const accounts = usePostableAccounts(true, bookId);
  const [values, setValues] = useState<DisposeValues>({ disposal_date: "", proceeds: "", proceeds_account_id: "", reason: "" });
  const [tried, setTried] = useState(false);
  const problems = disposeProblems(values);
  const set = (patch: Partial<DisposeValues>) => setValues((current) => ({ ...current, ...patch }));
  const error = (key: keyof DisposeValues) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("fixedAssets.dispose.title")}
      description={t("fixedAssets.dispose.hint")}
      submitLabel={t("fixedAssets.dispose.submit")}
      submitVariant="destructive"
      isSubmitting={dispose.isPending}
      isDirty={Boolean(values.disposal_date || values.proceeds || values.reason)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          await dispose.mutateAsync({ id: asset.id, body: disposeBody(values), key: idempotency.key });
          toast.success(t("fixedAssets.dispose.done"));
          onClose();
        } catch (failure) {
          showError(failure);
          if (!shouldKeepIdempotencyKey(failure)) idempotency.renew();
        }
      }}
    >
      <FormField id="dsp-date" label={t("fixedAssets.dispose.date")} required error={error("disposal_date")}>
        <Input id="dsp-date" type="date" dir="ltr" value={values.disposal_date} onChange={(event) => set({ disposal_date: event.target.value })} />
      </FormField>
      <FormField id="dsp-proceeds" label={t("fixedAssets.dispose.proceeds")} description={t("fixedAssets.dispose.proceedsHint")} error={error("proceeds")}>
        <Input id="dsp-proceeds" inputMode="decimal" dir="ltr" value={values.proceeds} onChange={(event) => set({ proceeds: event.target.value })} />
      </FormField>
      <FormField id="dsp-account" label={t("fixedAssets.dispose.proceedsAccount")} error={error("proceeds_account_id")}>
        <AccountPicker id="dsp-account" accounts={accounts.data ?? []} value={values.proceeds_account_id} onChange={(id) => set({ proceeds_account_id: id })} isInvalid={Boolean(error("proceeds_account_id"))} />
      </FormField>
      <FormField id="dsp-reason" label={t("n7.reason")} error={error("reason")}>
        <Textarea id="dsp-reason" rows={3} maxLength={500} value={values.reason} onChange={(event) => set({ reason: event.target.value })} />
      </FormField>
    </FormSheet>
  );
}

/*
 * One disposal request row with its buttons
 * (shared with the disposals queue).
 */
export function DisposalActions({
  disposal,
}: {
  disposal: Disposal;
}) {
  const { t } = useTranslation("restaurant/accounting");
  const session = useAuthSession();
  const canApprove = useCan(N7.assetApprove);
  const canUpdate = useCan(N7.assetUpdate);
  const run = useDisposalAction();
  const [action, setAction] = useState<"approve" | "reject" | "cancel" | null>(null);
  const canDecide = canDecideDisposal(disposal, session?.user.id, canApprove);
  const canCancel = canUpdate && disposal.status === "pending";

  if (!canDecide && !canCancel) return null;

  return (
    <>
      <div className="flex flex-wrap gap-1">
        {canDecide && <Button size="sm" onClick={() => setAction("approve")}>{t("fixedAssets.disposals.approve")}</Button>}
        {canDecide && <Button size="sm" variant="destructive-outline" onClick={() => setAction("reject")}>{t("fixedAssets.disposals.reject")}</Button>}
        {canCancel && <Button size="sm" variant="ghost" onClick={() => setAction("cancel")}>{t("fixedAssets.disposals.cancel")}</Button>}
      </div>
      {action && (
        <NoteSheet
          title={t(`fixedAssets.disposals.${action}Title`)}
          description={t(`fixedAssets.disposals.${action}Hint`)}
          label={t("n7.noteOptional")}
          submitLabel={t(`fixedAssets.disposals.${action}`)}
          destructive={action !== "approve"}
          onSubmit={async (note) => {
            await run.mutateAsync({ id: disposal.id, action, note: note || undefined });
            toast.success(t(`fixedAssets.disposals.${action}Done`));
          }}
          onClose={() => setAction(null)}
        />
      )}
    </>
  );
}

/*
 * ==========================================
 * FIXED ASSET — /accounting/fixed-assets/:assetId
 * ==========================================
 *
 * N7 §2: the asset, its depreciation
 * schedule (planned / posted), its events and
 * disposal requests. Edit (description always,
 * money fields until locked), adjust the cost
 * (BR-ACC-08) and ask to dispose.
 */
export function FixedAssetDetailPage() {
  const { t } = useTranslation("restaurant/accounting");
  const language = i18n.resolvedLanguage ?? "en";
  const { assetId } = useParams();
  const canUpdate = useCan(N7.assetUpdate);
  const query = useFixedAsset(assetId);
  const schedule = useAssetSchedule(assetId);
  const books = useBooks();
  const staff = useStaff();
  const centers = useCostCenterNames();
  const branchName = useBranchName();
  const day = useDay();
  const monthLabel = useMonthLabel();
  const [sheet, setSheet] = useState<"edit" | "adjust" | "dispose" | null>(null);
  const asset = query.data;
  const book = bookOf(books.data ?? [], asset?.branch_id);
  const rows = schedule.data?.length ? schedule.data : (asset?.schedule ?? []);
  const notFound = query.isError && toApiError(query.error).status === 404;
  const methodLabel = asset?.depreciation_method ? t(`fixedAssets.methods.${asset.depreciation_method}`) : "—";
  const eventLabel = (value: string | undefined) => t(`fixedAssets.events.${value ?? ""}`, { defaultValue: humanize(value) });

  return (
    <>
      <DetailPageTemplate
        status={query.isPending ? "loading" : notFound ? "notFound" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        back={{ to: "/accounting/fixed-assets", label: t("fixedAssets.back") }}
        tabsLabel={t("fixedAssets.title")}
        header={{
          title: asset ? <bdi>{asset.name}</bdi> : "",
          subtitle: asset?.asset_no ? <bdi dir="ltr">{asset.asset_no}</bdi> : undefined,
          status: asset ? <ToneBadge tone={ASSET_TONE[asset.status]}>{t(`fixedAssets.statuses.${asset.status}`, { defaultValue: "—" })}</ToneBadge> : undefined,
          actions:
            asset && canUpdate ? (
              <div className="flex flex-wrap gap-2">
                {canEditAsset(asset) && <Button variant="outline" onClick={() => setSheet("edit")}>{t("fixedAssets.edit")}</Button>}
                {asset.status === "active" && <Button variant="outline" onClick={() => setSheet("adjust")}>{t("fixedAssets.adjust.title")}</Button>}
                {canDispose(asset) && <Button variant="destructive-outline" onClick={() => setSheet("dispose")}>{t("fixedAssets.dispose.title")}</Button>}
              </div>
            ) : undefined,
        }}
        tabs={[
          {
            value: "overview",
            label: t("fixedAssets.tabs.overview"),
            content: asset ? (
              <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Fact label={t("n7.branch")} value={<bdi>{branchName(asset.branch_id)}</bdi>} />
                <Fact label={t("fixedAssets.category")} value={<bdi>{asset.category_name ?? "—"}</bdi>} />
                <Fact label={t("costCenters.center")} value={<bdi>{centers.nameOf(asset.cost_center_id)}</bdi>} />
                <Fact label={t("fixedAssets.acquisitionDate")} value={day(asset.acquisition_date)} />
                <Fact label={t("fixedAssets.inServiceDate")} value={day(asset.in_service_date ?? asset.acquisition_date)} />
                <Fact label={t("fixedAssets.method")} value={methodLabel} />
                <Fact label={t("fixedAssets.lifeMonths")} value={asset.useful_life_months ? t("fixedAssets.months", { count: asset.useful_life_months }) : "—"} />
                {asset.depreciation_method === "declining_balance" && <Fact label={t("fixedAssets.factor")} value={<bdi dir="ltr">{String(asset.declining_factor ?? 2)}</bdi>} />}
                <Fact label={t("fixedAssets.cost")} value={<Amount value={asset.acquisition_cost} />} />
                <Fact label={t("fixedAssets.salvage")} value={<Amount value={asset.salvage_value ?? "0"} />} />
                <Fact label={t("fixedAssets.accumulated")} value={<Amount value={asset.accumulated_depreciation ?? null} />} />
                <Fact label={t("fixedAssets.bookValue")} value={<Amount value={asset.book_value ?? null} strong />} />
                <Fact label={t("fixedAssets.serialNo")} value={asset.serial_no ? <bdi dir="ltr">{asset.serial_no}</bdi> : "—"} />
                <Fact label={t("fixedAssets.reference")} value={asset.reference ? <bdi>{asset.reference}</bdi> : "—"} />
                <Fact label={t("fixedAssets.purchaseEntry")} value={<EntryLink id={asset.acquisition_entry_id} />} />
                {asset.description && <div className="sm:col-span-2 lg:col-span-3"><Fact label={t("fixedAssets.descriptionField")} value={<bdi className="whitespace-pre-line">{asset.description}</bdi>} /></div>}
              </dl>
            ) : null,
          },
          {
            value: "schedule",
            label: t("fixedAssets.tabs.schedule"),
            icon: <CalendarClock aria-hidden="true" className="size-4" />,
            count: rows.length,
            content: rows.length ? (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("fixedAssets.month")}</TableHead>
                      <TableHead>{t("fixedAssets.depreciation")}</TableHead>
                      <TableHead>{t("fixedAssets.accumulated")}</TableHead>
                      <TableHead>{t("fixedAssets.bookValue")}</TableHead>
                      <TableHead>{t("n7.status")}</TableHead>
                      <TableHead>{t("n7.entry")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((row) => (
                      <TableRow key={row.id ?? row.period_month}>
                        <TableCell>{monthLabel(row.period_month)}</TableCell>
                        <TableCell><Amount value={row.amount} /></TableCell>
                        <TableCell><Amount value={row.accumulated ?? null} /></TableCell>
                        <TableCell><Amount value={row.book_value ?? null} /></TableCell>
                        <TableCell><ToneBadge tone={row.status === "posted" ? "success" : "neutral"}>{t(`fixedAssets.scheduleStatus.${row.status}`, { defaultValue: "—" })}</ToneBadge></TableCell>
                        <TableCell><EntryLink id={row.journal_entry_id} number={row.entry_number} /></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <EmptyState icon={<CalendarClock aria-hidden="true" className="size-6" />} title={t("fixedAssets.scheduleEmpty")} />
            ),
          },
          {
            value: "events",
            label: t("fixedAssets.tabs.events"),
            icon: <History aria-hidden="true" className="size-4" />,
            count: asset?.events?.length ?? 0,
            content: asset?.events?.length ? (
              <ul className="space-y-2">
                {asset.events.map((event, index) => (
                  <li key={event.id ?? index} className="rounded-input border border-border p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="type-body-sm font-semibold text-fg">{eventLabel(event.event_type ?? event.event)}</span>
                      <span className="type-caption text-fg-secondary">{event.occurred_at || event.created_at ? new Date(event.occurred_at ?? event.created_at ?? "").toLocaleString(language) : "—"}</span>
                    </div>
                    <p className="type-caption text-fg-secondary">
                      <bdi>{staff.nameOf(event.created_by ?? event.actor)}</bdi>
                      {event.amount && <> · <Amount value={event.amount} /></>}
                    </p>
                    {(event.reason || event.note) && <p className="type-body-sm text-fg"><bdi>{event.reason ?? event.note}</bdi></p>}
                    {event.journal_entry_id && <EntryLink id={event.journal_entry_id} />}
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon={<History aria-hidden="true" className="size-6" />} title={t("fixedAssets.eventsEmpty")} />
            ),
          },
          {
            value: "disposals",
            label: t("fixedAssets.tabs.disposals"),
            icon: <PackageX aria-hidden="true" className="size-4" />,
            count: asset?.disposals?.length ?? 0,
            content: asset?.disposals?.length ? (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("fixedAssets.dispose.date")}</TableHead>
                      <TableHead>{t("fixedAssets.dispose.proceeds")}</TableHead>
                      <TableHead>{t("fixedAssets.disposals.requestedBy")}</TableHead>
                      <TableHead>{t("n7.status")}</TableHead>
                      <TableHead>{t("n7.entry")}</TableHead>
                      <TableHead><span className="sr-only">{t("n7.actions")}</span></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {asset.disposals.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell>{day(row.disposal_date)}</TableCell>
                        <TableCell><Amount value={row.proceeds ?? "0"} /></TableCell>
                        <TableCell><bdi>{staff.nameOf(row.requested_by)}</bdi></TableCell>
                        <TableCell><ToneBadge tone={DISPOSAL_TONE[row.status]}>{t(`fixedAssets.disposalStatuses.${row.status}`, { defaultValue: "—" })}</ToneBadge></TableCell>
                        <TableCell><EntryLink id={row.journal_entry_id} /></TableCell>
                        <TableCell><DisposalActions disposal={row} /></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <EmptyState icon={<PackageX aria-hidden="true" className="size-6" />} title={t("fixedAssets.disposals.emptyAsset")} />
            ),
          },
        ]}
      />

      {asset && sheet === "edit" && <FixedAssetFormSheet asset={asset} bookId={book?.branchId ?? null} onClose={() => setSheet(null)} />}
      {asset && sheet === "adjust" && <AdjustCostSheet asset={asset} bookId={book?.branchId ?? null} onClose={() => setSheet(null)} />}
      {asset && sheet === "dispose" && <DisposeSheet asset={asset} bookId={book?.branchId ?? null} onClose={() => setSheet(null)} />}
    </>
  );
}
