import {
  useState,
} from "react";

import {
  CalendarClock,
  Gauge,
  Pencil,
  Plus,
  RefreshCw,
  Scale,
  Trash2,
  Undo2,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  formatDate,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  ConfirmDialog,
  FormField,
  IconButton,
  Input,
  Select,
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
  todayDay,
} from "../../../lib/calendar-day";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  Amount,
} from "../../accounting/components/accounting-ui";

import {
  ItemPicker,
} from "../../inventory/items/components/ItemPicker";

import type {
  KnownItem,
} from "../../inventory/stock/stock.types";

import {
  PUR,
} from "../purchasing-permissions";

import {
  clampDays,
  daysLeftTone,
  finalTone,
  overrideProblem,
  PUR_GAPS,
  recalcBody,
  useDeleteItemWeight,
  useExpiringAgreements,
  useItemWeights,
  useOverrideScore,
  useRecalculateScores,
  useRemoveOverride,
  useSaveItemWeight,
  useStoredScores,
  weightValue,
  type ItemWeight,
  type StoredScore,
} from "../pur-gaps";

import {
  ScoreRange,
} from "../scores/score-ui";

const pct = (value: string | null) => (value === null ? "—" : `${Number(value).toFixed(1)}%`);

/*
 * ==========================================
 * EXPIRING AGREEMENTS — /purchasing/expiring-agreements
 * ==========================================
 *
 * GET /purchasing/supplier-items/expiring?days
 * (pur.supplieritem.alerts): agreed prices that
 * end within the window (1–365, 30 by default).
 */
const DAY_CHOICES = ["7", "14", "30", "60", "90"] as const;

export function ExpiringAgreementsPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  const list =
    useListUrlState(["days"]);

  const days =
    clampDays(list.filters.days);

  const query =
    useExpiringAgreements(days);

  const needle =
    list.search.trim().toLowerCase();

  const rows =
    (query.data ?? [])
      .filter((row) => !needle || `${row.supplier_name ?? ""} ${row.item_name ?? ""}`.toLowerCase().includes(needle))
      .sort((a, b) => a.days_left - b.days_left);

  return (
    <ListPageTemplate
      title={t("gaps.expiring.title")}
      description={t("gaps.expiring.description")}
      search={{ value: list.search, onChange: list.setSearch, placeholder: t("gaps.expiring.search") }}
      filters={
        <Select
          aria-label={t("gaps.expiring.window")}
          dir={i18n.dir()}
          value={String(days)}
          onValueChange={(value) => list.setFilter("days", value)}
          options={DAY_CHOICES.map((value) => ({ value, label: t("gaps.expiring.within", { count: Number(value) }) }))}
        />
      }
      status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
      error={query.error}
      onRetry={() => {
        void query.refetch();
      }}
      isFiltered={Boolean(list.search)}
      onClearFilters={list.clearAll}
      isEmpty={rows.length === 0}
      empty={{
        icon: (
          <CalendarClock
            aria-hidden="true"
            className="size-6"
          />
        ),
        title: t("gaps.expiring.empty"),
        description: t("gaps.expiring.emptyHint"),
      }}
    >
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("docs.fields.supplier")}</TableHead>
              <TableHead>{t("docs.fields.item")}</TableHead>
              <TableHead className="text-end">{t("items.columns.price")}</TableHead>
              <TableHead>{t("items.fields.validTo")}</TableHead>
              <TableHead>{t("gaps.expiring.left")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell>
                  <Link
                    to={`/purchasing/suppliers/${row.supplier_id}?tab=items`}
                    className="font-medium text-fg hover:text-brand-primary hover:underline"
                  >
                    <bdi>{row.supplier_name ?? "—"}</bdi>
                  </Link>
                </TableCell>
                <TableCell><bdi>{row.item_name ?? "—"}</bdi></TableCell>
                <TableCell className="text-end">{row.agreed_price === null ? "—" : <Amount value={row.agreed_price} />}</TableCell>
                <TableCell>{formatDate(row.valid_to, locale)}</TableCell>
                <TableCell>
                  <Badge variant={daysLeftTone(row.days_left)}>{t("gaps.expiring.daysLeft", { count: row.days_left })}</Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </ListPageTemplate>
  );
}

/*
 * ==========================================
 * ITEM WEIGHTS — /purchasing/item-weights
 * ==========================================
 *
 * FR-PUR-013: kg per base unit (up to 6
 * decimals) for landed costs spread by weight
 * (ITEM_WEIGHT_MISSING when one is missing).
 */
export function ItemWeightsPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const canManage =
    useCan(PUR_GAPS.weightManage);

  const query =
    useItemWeights();

  const remove =
    useDeleteItemWeight();

  const showError =
    useErrorToast();

  const list =
    useListUrlState([]);

  const [
    editing,
    setEditing,
  ] =
    useState<ItemWeight | "new" | null>(null);

  const [
    removing,
    setRemoving,
  ] =
    useState<ItemWeight | null>(null);

  const needle =
    list.search.trim().toLowerCase();

  const rows =
    (query.data ?? []).filter((row) => !needle || (row.item_name ?? "").toLowerCase().includes(needle));

  const nameOf =
    (row: ItemWeight) => row.item_name ?? t("gaps.weights.unnamed");

  return (
    <>
      <ListPageTemplate
        title={t("gaps.weights.title")}
        description={t("gaps.weights.description")}
        search={{ value: list.search, onChange: list.setSearch, placeholder: t("gaps.weights.search") }}
        primaryAction={
          canManage ? (
            <Button onClick={() => setEditing("new")}>
              <Plus
                aria-hidden="true"
                className="size-4"
              />
              {t("gaps.weights.add")}
            </Button>
          ) : undefined
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        isFiltered={Boolean(list.search)}
        onClearFilters={list.clearAll}
        isEmpty={rows.length === 0}
        empty={{
          icon: (
            <Scale
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t("gaps.weights.empty"),
          description: t("gaps.weights.emptyHint"),
        }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("docs.fields.item")}</TableHead>
                <TableHead className="text-end">{t("gaps.weights.weight")}</TableHead>
                <TableHead><span className="sr-only">{t("common.actions")}</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.item_id}>
                  <TableCell><bdi>{nameOf(row)}</bdi></TableCell>
                  <TableCell className="text-end tabular-nums">
                    <span dir="ltr">{t("gaps.weights.perUnit", { weight: Number(row.weight_per_base_unit) })}</span>
                  </TableCell>
                  <TableCell className="text-end">
                    {canManage && (
                      <span className="inline-flex gap-1">
                        <IconButton
                          aria-label={t("gaps.weights.edit", { name: nameOf(row) })}
                          variant="ghost"
                          onClick={() => setEditing(row)}
                          icon={<Pencil />}
                        />
                        <IconButton
                          aria-label={t("gaps.weights.remove", { name: nameOf(row) })}
                          variant="ghost"
                          onClick={() => setRemoving(row)}
                          icon={<Trash2 />}
                        />
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {editing && (
        <WeightSheet
          row={editing === "new" ? null : editing}
          onOpenChange={() => setEditing(null)}
        />
      )}

      {removing && (
        <ConfirmDialog
          open
          onOpenChange={() => setRemoving(null)}
          title={t("gaps.weights.removeTitle", { name: nameOf(removing) })}
          description={t("gaps.weights.removeDescription")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("items.removeConfirm")}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await remove.mutateAsync(removing.item_id);
            toast.success(t("gaps.weights.removed", { name: nameOf(removing) }));
          }}
          onConfirmError={showError}
        />
      )}
    </>
  );
}

function WeightSheet({
  row,
  onOpenChange,
}: {
  row: ItemWeight | null;
  onOpenChange: () => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const save =
    useSaveItemWeight();

  const showError =
    useErrorToast();

  const [
    picked,
    setPicked,
  ] =
    useState<KnownItem | null>(row ? { id: row.item_id, name: row.item_name ?? "", sku: null, baseUomId: "" } : null);

  const [
    weight,
    setWeight,
  ] =
    useState(row ? String(Number(row.weight_per_base_unit)) : "");

  const value =
    weightValue(weight);

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={row ? t("gaps.weights.edit", { name: row.item_name ?? t("gaps.weights.unnamed") }) : t("gaps.weights.add")}
      description={t("gaps.weights.formDescription")}
      submitLabel={t("common.save")}
      submitDisabled={!picked || !value}
      isSubmitting={save.isPending}
      isDirty
      onSubmit={async () => {
        if (!picked || !value) return;

        try {
          await save.mutateAsync({ itemId: picked.id, weight: value });
          toast.success(t("gaps.weights.saved", { name: picked.name }));
          onOpenChange();
        } catch (error) {
          showError(error);
        }
      }}
      size="sm"
    >
      <FormField
        id="weight-item"
        label={t("docs.fields.item")}
        required
      >
        <ItemPicker
          id="weight-item"
          value={picked?.id ?? ""}
          selected={picked}
          placeholder={t("items.pickItem")}
          disabled={Boolean(row)}
          onSelect={setPicked}
        />
      </FormField>
      <FormField
        id="weight-value"
        label={t("gaps.weights.weight")}
        description={t("gaps.weights.weightHint")}
        error={weight.trim() && !value ? t("gaps.weights.invalid") : undefined}
        required
      >
        <Input
          id="weight-value"
          inputMode="decimal"
          dir="ltr"
          value={weight}
          isInvalid={Boolean(weight.trim() && !value)}
          onChange={(event) => setWeight(event.target.value)}
        />
      </FormField>
    </FormSheet>
  );
}

/*
 * ==========================================
 * MONTHLY SUPPLIER SCORES — /purchasing/supplier-scores/monthly
 * ==========================================
 *
 * FR-PUR-003 / BR-PUR-15: the stored score per
 * supplier and period (a monthly job, or
 * recalculated here). The owner can override
 * one with a reason; final = override or
 * computed. Below 60 alerts.
 */
export function StoredScoresPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  const canRecalc =
    useCan(PUR_GAPS.scoreRecalculate);

  const canOverride =
    useCan(PUR_GAPS.scoreOverride);

  const canLive =
    useCan(PUR.reportView);

  const list =
    useListUrlState(["period_to"]);

  const query =
    useStoredScores({ period_to: list.filters.period_to ?? undefined, limit: 200 });

  const removeOverride =
    useRemoveOverride();

  const showError =
    useErrorToast();

  const [
    recalculating,
    setRecalculating,
  ] =
    useState(false);

  const [
    overriding,
    setOverriding,
  ] =
    useState<StoredScore | null>(null);

  const [
    clearing,
    setClearing,
  ] =
    useState<StoredScore | null>(null);

  const needle =
    list.search.trim().toLowerCase();

  const rows =
    (query.data ?? []).filter((row) => !needle || (row.supplier_name ?? "").toLowerCase().includes(needle));

  return (
    <>
      <ListPageTemplate
        title={t("gaps.scores.title")}
        description={t("gaps.scores.description")}
        search={{ value: list.search, onChange: list.setSearch, placeholder: t("scores.search") }}
        primaryAction={
          <div className="flex flex-wrap gap-2">
            {canLive && (
              <Link
                to="/purchasing/supplier-scores"
                className="inline-flex items-center gap-1 self-center type-body-sm text-brand-primary hover:underline"
              >
                <Gauge
                  aria-hidden="true"
                  className="size-4"
                />
                {t("gaps.scores.live")}
              </Link>
            )}
            {canRecalc && (
              <Button onClick={() => setRecalculating(true)}>
                <RefreshCw
                  aria-hidden="true"
                  className="size-4"
                />
                {t("gaps.scores.recalculate")}
              </Button>
            )}
          </div>
        }
        filters={
          <FormField
            id="scores-period-to"
            label={t("gaps.scores.periodTo")}
            className="gap-1 sm:w-44"
          >
            <Input
              id="scores-period-to"
              type="date"
              value={list.filters.period_to ?? ""}
              onChange={(event) => list.setFilter("period_to", event.target.value || null)}
            />
          </FormField>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        isFiltered={Boolean(list.search || list.filters.period_to)}
        onClearFilters={list.clearAll}
        isEmpty={rows.length === 0}
        empty={{
          icon: (
            <Gauge
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t("gaps.scores.empty"),
          description: t("gaps.scores.emptyHint"),
        }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("scores.columns.supplier")}</TableHead>
                <TableHead>{t("gaps.scores.period")}</TableHead>
                <TableHead>{t("gaps.scores.final")}</TableHead>
                <TableHead className="text-end">{t("score.axes.on_time_pct")}</TableHead>
                <TableHead className="text-end">{t("score.axes.reject_pct")}</TableHead>
                <TableHead className="text-end">{t("score.axes.price_adherence_pct")}</TableHead>
                <TableHead className="text-end">{t("score.axes.return_pct")}</TableHead>
                <TableHead className="text-end">{t("score.receipts")}</TableHead>
                <TableHead><span className="sr-only">{t("common.actions")}</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <Link
                      to={`/purchasing/suppliers/${row.supplier_id}?tab=score`}
                      className="font-medium text-fg hover:text-brand-primary hover:underline"
                    >
                      <bdi>{row.supplier_name ?? "—"}</bdi>
                    </Link>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{`${formatDate(row.period_from, locale)} – ${formatDate(row.period_to, locale)}`}</TableCell>
                  <TableCell>
                    <span className="flex flex-wrap items-center gap-1.5">
                      <Badge variant={finalTone(row.final_score)}>
                        {row.grade ? <span className="me-1">{t("score.grade", { grade: row.grade })}</span> : null}
                        <span
                          dir="ltr"
                          className="tabular-nums"
                        >
                          {row.final_score === null ? "—" : Number(row.final_score).toFixed(1)}
                        </span>
                      </Badge>
                      {row.override_score !== null && (
                        <Badge
                          variant="neutral"
                          title={row.override_reason ?? undefined}
                        >
                          {t("gaps.scores.overridden", { computed: row.computed_score === null ? "—" : Number(row.computed_score).toFixed(1) })}
                        </Badge>
                      )}
                    </span>
                  </TableCell>
                  <TableCell className="text-end tabular-nums"><span dir="ltr">{pct(row.on_time_pct)}</span></TableCell>
                  <TableCell className="text-end tabular-nums"><span dir="ltr">{pct(row.reject_pct)}</span></TableCell>
                  <TableCell className="text-end tabular-nums"><span dir="ltr">{pct(row.price_adherence_pct)}</span></TableCell>
                  <TableCell className="text-end tabular-nums"><span dir="ltr">{pct(row.return_pct)}</span></TableCell>
                  <TableCell className="text-end tabular-nums">{row.receipts}</TableCell>
                  <TableCell className="text-end">
                    {canOverride && (
                      <span className="inline-flex gap-1">
                        <IconButton
                          aria-label={t("gaps.scores.override", { name: row.supplier_name ?? "" })}
                          variant="ghost"
                          onClick={() => setOverriding(row)}
                          icon={<Pencil />}
                        />
                        {row.override_score !== null && (
                          <IconButton
                            aria-label={t("gaps.scores.clearOverride", { name: row.supplier_name ?? "" })}
                            variant="ghost"
                            onClick={() => setClearing(row)}
                            icon={<Undo2 />}
                          />
                        )}
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {recalculating && <RecalculateDialog onOpenChange={() => setRecalculating(false)} />}

      {overriding && (
        <OverrideDialog
          row={overriding}
          onOpenChange={() => setOverriding(null)}
        />
      )}

      {clearing && (
        <ConfirmDialog
          open
          onOpenChange={() => setClearing(null)}
          title={t("gaps.scores.clearTitle", { name: clearing.supplier_name ?? "" })}
          description={t("gaps.scores.clearDescription")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("gaps.scores.clear")}
          confirmLoadingLabel={t("common.saving")}
          onConfirm={async () => {
            await removeOverride.mutateAsync(clearing.id);
            toast.success(t("gaps.scores.cleared"));
          }}
          onConfirmError={showError}
        />
      )}
    </>
  );
}

function RecalculateDialog({
  onOpenChange,
}: {
  onOpenChange: () => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const recalc =
    useRecalculateScores();

  const showError =
    useErrorToast();

  const [
    range,
    setRange,
  ] =
    useState({ from: "", to: "" });

  const body =
    recalcBody(range.from, range.to);

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t("gaps.scores.recalculateTitle")}
      description={t("gaps.scores.recalculateDescription")}
      cancelLabel={t("common.cancel")}
      confirmLabel={t("gaps.scores.recalculate")}
      confirmLoadingLabel={t("common.saving")}
      confirmVariant="primary"
      confirmDisabled={!body}
      onConfirm={async () => {
        if (!body) return;

        await recalc.mutateAsync(body);
        toast.success(t("gaps.scores.recalculated"));
      }}
      onConfirmError={showError}
    >
      <ScoreRange
        idPrefix="recalc"
        from={range.from}
        to={range.to || (range.from ? todayDay() : "")}
        onChange={setRange}
      />
    </ConfirmDialog>
  );
}

function OverrideDialog({
  row,
  onOpenChange,
}: {
  row: StoredScore;
  onOpenChange: () => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const override =
    useOverrideScore();

  const showError =
    useErrorToast();

  const [
    score,
    setScore,
  ] =
    useState(row.override_score === null ? "" : String(Number(row.override_score)));

  const [
    reason,
    setReason,
  ] =
    useState(row.override_reason ?? "");

  const problem =
    overrideProblem(score, reason);

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t("gaps.scores.overrideTitle", { name: row.supplier_name ?? "" })}
      description={t("gaps.scores.overrideDescription", { computed: row.computed_score === null ? "—" : Number(row.computed_score).toFixed(1) })}
      cancelLabel={t("common.cancel")}
      confirmLabel={t("common.save")}
      confirmLoadingLabel={t("common.saving")}
      confirmVariant="primary"
      confirmDisabled={Boolean(problem)}
      onConfirm={async () => {
        await override.mutateAsync({ id: row.id, score, reason });
        toast.success(t("gaps.scores.overrideSaved"));
      }}
      onConfirmError={showError}
    >
      <FormField
        id="override-score"
        label={t("gaps.scores.overrideScore")}
        description={t("gaps.scores.overrideScoreHint")}
        error={score.trim() && problem === "score" ? t("gaps.scores.badScore") : undefined}
        required
      >
        <Input
          id="override-score"
          inputMode="decimal"
          dir="ltr"
          value={score}
          onChange={(event) => setScore(event.target.value)}
        />
      </FormField>
      <FormField
        id="override-reason"
        label={t("docs.reason")}
        description={t("docs.reasonHintLong")}
        required
      >
        <Textarea
          id="override-reason"
          rows={3}
          maxLength={500}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
      </FormField>
    </ConfirmDialog>
  );
}
