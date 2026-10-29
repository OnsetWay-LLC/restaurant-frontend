import {
  useState,
} from "react";

import {
  Calculator,
  Plus,
  Trash2,
  TriangleAlert,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  Combobox,
  FormField,
  IconButton,
  InfoBanner,
  Input,
  SectionCard,
  SegmentedControl,
  Select,
} from "@onsetway/ui";

import {
  mapServerError,
} from "@onsetway/app-kit";

import {
  currencyDecimals,
  formatMoney,
} from "../../../../lib/money";

import {
  useDebouncedValue,
} from "../../../../lib/use-debounced-value";

import {
  useMenuItemSearch,
} from "../../../tax/tax.queries";

import {
  parseWarning,
} from "../providers-logic";

import {
  useMenuCategories,
  useSimulate,
} from "../providers.queries";

import {
  FEE_TYPES,
  type FeeType,
  type OrderType,
  type Provider,
  type SimulateResultDto,
} from "../providers.types";

/*
 * ==========================================
 * COMMISSION SIMULATOR (DLV §5)
 * ==========================================
 *
 * A pretend order (lines by item or
 * category, delivery fee, other fees) sent
 * to the server, which answers for each line
 * which rule won and why, the commission per
 * rule (and whether a cap applied), how each
 * fee is shared, and the expected payout
 * (total − commission − the restaurant's
 * share of fees; the tip isn't counted).
 */
let seq = 0;

type Line = { key: string; kind: "item" | "category"; id: string; label: string; amount: string; tax: string; discount: string };

type Fee = { key: string; type: FeeType; amount: string; campaign: string };

const newLine = (): Line => ({ key: `l${(seq += 1)}`, kind: "item", id: "", label: "", amount: "", tax: "", discount: "" });

const newFee = (): Fee => ({ key: `f${(seq += 1)}`, type: "promo_discount", amount: "", campaign: "" });

const n = (value: string) => Number(value.trim().replace(",", "."));

function LineEditor({
  line,
  index,
  onChange,
  onRemove,
}: {
  line: Line;
  index: number;
  onChange: (line: Line) => void;
  onRemove: (() => void) | null;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/delivery",
    );

  const [
    query,
    setQuery,
  ] =
    useState("");

  const items =
    useMenuItemSearch(useDebouncedValue(query, 300), line.kind === "item");

  const categories =
    useMenuCategories(line.kind === "category");

  return (
    <li className="grid gap-2 rounded-card border border-border p-3 md:grid-cols-[auto_2fr_1fr_1fr_1fr_auto] md:items-end">
      <SegmentedControl
        aria-label={t("simulator.lineKind", { n: index + 1 })}
        dir={i18n.dir()}
        size="sm"
        value={line.kind}
        onValueChange={(kind) => onChange({ ...line, kind: kind as Line["kind"], id: "", label: "" })}
        options={[
          { value: "item", label: t("simulator.item") },
          { value: "category", label: t("simulator.category") },
        ]}
      />
      {line.kind === "item" ? (
        <Combobox
          id={`${line.key}-item`}
          value={line.id}
          selectedLabel={line.label || undefined}
          onValueChange={(id) => onChange({ ...line, id, label: (items.data ?? []).find((item) => item.id === id)?.name ?? "" })}
          onQueryChange={setQuery}
          isLoading={items.isFetching}
          loadingLabel={t("rules.searching")}
          placeholder={t("rules.pickItem")}
          emptyLabel={t("rules.noItems")}
          options={(items.data ?? []).map((item) => ({ value: item.id, label: item.name }))}
        />
      ) : (
        <Select
          aria-label={t("simulator.category")}
          dir={i18n.dir()}
          value={line.id}
          onValueChange={(id) => onChange({ ...line, id })}
          placeholder={t("rules.pickCategory")}
          options={(categories.data ?? []).map((category) => ({ value: category.id, label: category.name }))}
        />
      )}
      <FormField
        id={`${line.key}-amount`}
        label={t("simulator.amount")}
        className="gap-1"
      >
        <Input
          id={`${line.key}-amount`}
          dir="ltr"
          inputMode="decimal"
          value={line.amount}
          onChange={(event) => onChange({ ...line, amount: event.target.value })}
        />
      </FormField>
      <FormField
        id={`${line.key}-tax`}
        label={t("simulator.tax")}
        className="gap-1"
      >
        <Input
          id={`${line.key}-tax`}
          dir="ltr"
          inputMode="decimal"
          value={line.tax}
          onChange={(event) => onChange({ ...line, tax: event.target.value })}
        />
      </FormField>
      <FormField
        id={`${line.key}-discount`}
        label={t("simulator.discount")}
        className="gap-1"
      >
        <Input
          id={`${line.key}-discount`}
          dir="ltr"
          inputMode="decimal"
          value={line.discount}
          onChange={(event) => onChange({ ...line, discount: event.target.value })}
        />
      </FormField>
      <div className="flex justify-end">
        {onRemove && (
          <IconButton
            aria-label={t("simulator.removeLine", { n: index + 1 })}
            variant="ghost"
            icon={<Trash2 />}
            onClick={onRemove}
          />
        )}
      </div>
    </li>
  );
}

function Result({
  result,
  labels,
}: {
  result: SimulateResultDto;
  labels: Map<number, string>;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/delivery",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  const money =
    (value: string | null | undefined) => `${formatMoney(value, locale, currencyDecimals(result.currency_code))} ${result.currency_code ?? ""}`.trim();

  const warning =
    (code: string) => {
      const parsed = parseWarning(code);

      return parsed.kind === "noRule"
        ? t("simulator.warnings.noRule", { line: labels.get(parsed.line) ?? `#${parsed.line}` })
        : parsed.kind === "noPolicy"
          ? t("simulator.warnings.noPolicy", { fee: t(`fees.type.${parsed.fee}`, { defaultValue: parsed.fee }) })
          : parsed.code;
    };

  return (
    <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
      <SectionCard
        title={t("simulator.whichRule")}
        icon={<Calculator />}
      >
        <ul className="divide-y divide-border">
          {result.lines.map((line) => (
            <li
              key={line.line_no}
              className="space-y-0.5 py-2"
            >
              <p className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium text-fg">{labels.get(line.line_no) ?? `#${line.line_no}`}</span>
                <bdi
                  dir="ltr"
                  className="type-body-sm text-fg-secondary"
                >
                  {t("simulator.base")}: {money(line.base)}
                </bdi>
              </p>
              {line.rule ? (
                <p className="type-caption text-fg-secondary">
                  <Badge variant="info">{t(`rules.scope.${line.rule.scope_type}`)}</Badge> {line.rule.scope_label ?? line.rule.name ?? ""}
                  {line.reason && <span className="text-fg-muted"> — {line.reason}</span>}
                </p>
              ) : (
                <p className="type-caption text-warning">{t("simulator.noRule")}</p>
              )}
            </li>
          ))}
        </ul>
        {result.groups.length > 0 && (
          <>
            <h3 className="mb-1 mt-4 type-label font-semibold text-fg">{t("simulator.perRule")}</h3>
            <ul className="space-y-1 type-body-sm">
              {result.groups.map((group) => (
                <li
                  key={group.rule_id}
                  className="flex flex-wrap items-center justify-between gap-2"
                >
                  <span className="text-fg-secondary">{t("simulator.lines", { list: group.line_nos.map((no) => labels.get(no) ?? `#${no}`).join("، ") })}</span>
                  <bdi
                    dir="ltr"
                    className="font-semibold text-fg"
                  >
                    {money(group.commission)}
                    {group.cap_applied && <span className="ms-1 type-caption font-normal text-warning">({t("simulator.capped")})</span>}
                  </bdi>
                </li>
              ))}
            </ul>
          </>
        )}
        {result.fee_lines.length > 0 && (
          <>
            <h3 className="mb-1 mt-4 type-label font-semibold text-fg">{t("simulator.fees")}</h3>
            <ul className="space-y-1 type-caption">
              {result.fee_lines.map((fee, index) => (
                <li
                  key={`${fee.fee_type}-${index}`}
                  className="flex flex-wrap items-center justify-between gap-2"
                >
                  <span className="text-fg">
                    {t(`fees.type.${fee.fee_type}`)} <bdi dir="ltr">({money(fee.amount)})</bdi> · {fee.bearer ? t(`fees.bearer.${fee.bearer}`) : t("simulator.noPolicyShort")}
                  </span>
                  <bdi
                    dir="ltr"
                    className="text-fg-secondary"
                  >
                    {t("simulator.restaurantPays", { amount: money(fee.restaurant_amount) })}
                  </bdi>
                </li>
              ))}
            </ul>
          </>
        )}
      </SectionCard>

      <SectionCard
        title={t("simulator.totals")}
        icon={<Calculator />}
      >
        <dl className="space-y-2">
          {[
            ["itemsTotal", result.items_total],
            ["commission", result.expected_commission],
            ["restaurantFees", result.restaurant_fee_share],
          ].map(([key, value]) => (
            <div
              key={key}
              className="flex items-center justify-between gap-3"
            >
              <dt className="text-fg-secondary">{t(`simulator.total.${key}`)}</dt>
              <dd>
                <bdi
                  dir="ltr"
                  className="font-medium text-fg"
                >
                  {money(value)}
                </bdi>
              </dd>
            </div>
          ))}
          <div className="flex items-center justify-between gap-3 border-t border-border pt-2">
            <dt className="font-semibold text-fg">{t("simulator.total.payout")}</dt>
            <dd>
              <bdi
                dir="ltr"
                className="type-section-title font-bold text-fg"
              >
                {money(result.expected_net_payout)}
              </bdi>
            </dd>
          </div>
        </dl>
        <p className="mt-2 type-caption text-fg-muted">{t("simulator.payoutHint")}</p>
        {result.warnings.length > 0 && (
          <ul className="mt-3 space-y-1">
            {result.warnings.map((code) => (
              <li
                key={code}
                className="flex items-start gap-1.5 type-caption text-warning"
              >
                <TriangleAlert
                  aria-hidden="true"
                  className="mt-0.5 size-3.5 shrink-0"
                />
                {warning(code)}
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </div>
  );
}

export function SimulatorTab({
  provider,
}: {
  provider: Provider;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/delivery",
    );

  const {
    t: tErrors,
  } =
    useTranslation(
      "errors",
    );

  const run =
    useSimulate(provider.id);

  const [
    branchId,
    setBranchId,
  ] =
    useState(provider.branches[0]?.branchId ?? "");

  const [
    orderType,
    setOrderType,
  ] =
    useState<OrderType>("delivery");

  const [
    lines,
    setLines,
  ] =
    useState<Line[]>(() => [newLine()]);

  const [
    deliveryFee,
    setDeliveryFee,
  ] =
    useState("");

  const [
    fees,
    setFees,
  ] =
    useState<Fee[]>([]);

  const [
    outcome,
    setOutcome,
  ] =
    useState<{ result: SimulateResultDto; labels: Map<number, string> } | { error: string } | null>(null);

  const usable =
    lines.filter((line) => line.id && line.amount.trim());

  const simulate =
    () => {
      const labels = new Map<number, string>();

      usable.forEach((line, index) => labels.set(index + 1, line.label || t("simulator.categoryLine")));

      run
        .mutateAsync({
          ...(branchId ? { branch_id: branchId } : {}),
          order_type: orderType,
          lines: usable.map((line) => ({
            ...(line.kind === "item" ? { menu_item_id: line.id } : { category_id: line.id }),
            amount: n(line.amount),
            ...(line.tax.trim() ? { tax_amount: n(line.tax) } : {}),
            ...(line.discount.trim() ? { discount_amount: n(line.discount) } : {}),
          })),
          ...(deliveryFee.trim() ? { delivery_fee: n(deliveryFee) } : {}),
          fees: fees.filter((fee) => fee.amount.trim()).map((fee) => ({ fee_type: fee.type, amount: n(fee.amount), ...(fee.campaign.trim() ? { campaign_code: fee.campaign.trim().toUpperCase() } : {}) })),
        })
        .then((result) => setOutcome({ result, labels }))
        .catch((error: unknown) => {
          const mapped = mapServerError(error);

          setOutcome({ error: tErrors(mapped.alert?.messageKey ?? mapped.field?.messageKey ?? "server.GENERIC", mapped.alert?.values) });
        });
    };

  return (
    <div className="space-y-4">
      <p className="type-caption text-fg-muted">{t("simulator.intro")}</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <FormField
          id="sim-branch"
          label={t("drivers.shift.branch")}
          className="gap-1"
        >
          <Select
            aria-label={t("drivers.shift.branch")}
            dir={i18n.dir()}
            value={branchId}
            onValueChange={setBranchId}
            placeholder={t("simulator.anyBranch")}
            options={provider.branches.map((branch) => ({ value: branch.branchId, label: branch.branchName ?? branch.branchId }))}
          />
        </FormField>
        <FormField
          id="sim-order-type"
          label={t("rules.scope.order_type")}
          className="gap-1"
        >
          <SegmentedControl
            aria-label={t("rules.scope.order_type")}
            dir={i18n.dir()}
            value={orderType}
            onValueChange={(value) => setOrderType(value as OrderType)}
            options={(["delivery", "pickup"] as const).map((type) => ({ value: type, label: t(`rules.orderType.${type}`) }))}
          />
        </FormField>
        <FormField
          id="sim-delivery-fee"
          label={t("simulator.deliveryFee")}
          className="gap-1"
        >
          <Input
            id="sim-delivery-fee"
            dir="ltr"
            inputMode="decimal"
            value={deliveryFee}
            onChange={(event) => setDeliveryFee(event.target.value)}
          />
        </FormField>
      </div>

      <ol className="space-y-2">
        {lines.map((line, index) => (
          <LineEditor
            key={line.key}
            line={line}
            index={index}
            onChange={(next) => setLines(lines.map((entry) => (entry.key === line.key ? next : entry)))}
            onRemove={lines.length > 1 ? () => setLines(lines.filter((entry) => entry.key !== line.key)) : null}
          />
        ))}
      </ol>

      {fees.length > 0 && (
        <ul className="space-y-2">
          {fees.map((fee) => (
            <li
              key={fee.key}
              className="flex flex-wrap items-end gap-2 rounded-card border border-border p-3"
            >
              <div className="min-w-48 flex-1">
                <Select
                  aria-label={t("fees.fields.fee")}
                  dir={i18n.dir()}
                  value={fee.type}
                  onValueChange={(type) => setFees(fees.map((entry) => (entry.key === fee.key ? { ...entry, type: type as FeeType } : entry)))}
                  options={FEE_TYPES.filter((type) => type !== "delivery_fee").map((type) => ({ value: type, label: t(`fees.type.${type}`) }))}
                />
              </div>
              <Input
                aria-label={t("simulator.amount")}
                dir="ltr"
                inputMode="decimal"
                className="w-28"
                placeholder={t("simulator.amount")}
                value={fee.amount}
                onChange={(event) => setFees(fees.map((entry) => (entry.key === fee.key ? { ...entry, amount: event.target.value } : entry)))}
              />
              <Input
                aria-label={t("fees.fields.campaignCode")}
                dir="ltr"
                className="w-32 font-mono uppercase"
                placeholder={t("fees.fields.campaignCode")}
                value={fee.campaign}
                onChange={(event) => setFees(fees.map((entry) => (entry.key === fee.key ? { ...entry, campaign: event.target.value } : entry)))}
              />
              <IconButton
                aria-label={t("simulator.removeFee")}
                variant="ghost"
                icon={<Trash2 />}
                onClick={() => setFees(fees.filter((entry) => entry.key !== fee.key))}
              />
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          onClick={() => setLines([...lines, newLine()])}
        >
          <Plus className="size-4" />
          {t("simulator.addLine")}
        </Button>
        <Button
          variant="outline"
          onClick={() => setFees([...fees, newFee()])}
        >
          <Plus className="size-4" />
          {t("simulator.addFee")}
        </Button>
        <Button
          className="ms-auto"
          disabled={usable.length === 0 || run.isPending}
          onClick={simulate}
        >
          <Calculator className="size-4" />
          {run.isPending ? t("simulator.running") : t("simulator.run")}
        </Button>
      </div>

      {outcome && "error" in outcome && (
        <InfoBanner
          tone="danger"
          icon={<TriangleAlert />}
          title={t("simulator.failed")}
          description={outcome.error}
        />
      )}
      {outcome && "result" in outcome && (
        <Result
          result={outcome.result}
          labels={outcome.labels}
        />
      )}
    </div>
  );
}
