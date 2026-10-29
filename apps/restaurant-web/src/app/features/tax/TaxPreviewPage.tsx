import {
  useState,
} from "react";

import {
  BadgePercent,
  Calculator,
  CircleAlert,
  Plus,
  ReceiptText,
  Trash2,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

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
  PageHeader,
  SectionCard,
  Select,
  buttonVariants,
} from "@onsetway/ui";

import {
  formatDay,
  mapServerError,
} from "@onsetway/app-kit";

import {
  useBranchContext,
} from "../../branch/branch-context";

import {
  ALL_BRANCHES,
} from "../../branch/branch.types";

import {
  currencyDecimals,
  formatMoney,
} from "../../lib/money";

import {
  useCanForBranch,
} from "../../lib/use-head-office-can";

import {
  useDebouncedValue,
} from "../../lib/use-debounced-value";

import {
  ExemptionRequestSheet,
} from "./components/ExemptionRequestSheet";

import {
  Rate,
} from "./components/tax-ui";

import {
  TAX,
} from "./tax-permissions";

import {
  errorCode,
  errorData,
  missingParts,
  num,
  previewLineErrors,
  toComputeRequest,
  type MissingPart,
  type PreviewLine,
  type PreviewValues,
} from "./tax-logic";

import {
  useCompute,
  useExemptions,
  useMenuItemSearch,
  useTaxGroups,
} from "./tax.queries";

import {
  TAX_CHANNELS,
  type ComputeResultDto,
  type TaxChannel,
} from "./tax.types";

/*
 * ==========================================
 * TAX PREVIEW — /tax/preview
 * ==========================================
 *
 * TAX v2.1 §10: a pretend invoice (branch,
 * channel, when, lines, tip) sent to POST
 * /tax/compute — the screen never works tax
 * out itself. Shows each line (its group and
 * where it came from, its rate and where that
 * came from), service charge and sales tax as
 * separate lines, and the totals the customer
 * would see (rounded once; the parts always
 * add up).
 *
 * "Tax-free invoice" asks for an exemption
 * for this preview's sales tax (§13); once
 * approved it's applied and worked out again.
 * A preview never uses an exemption up.
 */
const NO_EXEMPTION = "__none__";

let lineSeq = 0;

const newLine = (): PreviewLine => ({
  key: `line-${(lineSeq += 1)}`,
  itemId: "",
  itemName: "",
  groupCode: "",
  quantity: "1",
  unitPrice: "",
  discount: "",
});

function LineRow({
  line,
  index,
  groups,
  failed,
  onChange,
  onRemove,
}: {
  line: PreviewLine;
  index: number;
  groups: { code: string; name: string }[];
  failed: boolean;
  onChange: (line: PreviewLine) => void;
  onRemove: (() => void) | null;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/tax",
    );

  const [
    query,
    setQuery,
  ] =
    useState("");

  const debounced =
    useDebouncedValue(query, 300);

  const items =
    useMenuItemSearch(debounced);

  const errors =
    previewLineErrors(line);

  return (
    <li className={`grid gap-2 rounded-card border p-3 md:grid-cols-[2fr_1.4fr_0.7fr_1fr_1fr_auto] md:items-end ${failed ? "border-danger bg-danger/5" : "border-border"}`}>
      <FormField
        id={`${line.key}-item`}
        label={t("preview.line.item", { n: index + 1 })}
        className="gap-1"
      >
        <Combobox
          id={`${line.key}-item`}
          value={line.itemId}
          selectedLabel={line.itemName || undefined}
          onValueChange={(value) => {
            const item = (items.data ?? []).find((entry) => entry.id === value);

            onChange({
              ...line,
              itemId: value,
              itemName: item?.name ?? "",
              groupCode: value ? "" : line.groupCode,
              unitPrice: item?.base_price && !line.unitPrice ? String(num(item.base_price) ?? "") : line.unitPrice,
            });
          }}
          onQueryChange={setQuery}
          isLoading={items.isFetching}
          loadingLabel={t("preview.line.searching")}
          placeholder={t("preview.line.itemPlaceholder")}
          emptyLabel={items.isError ? t("service.menuError") : t("service.noItems")}
          options={(items.data ?? []).map((item) => ({ value: item.id, label: item.name, description: [item.category_name, item.sku].filter(Boolean).join(" · ") || undefined }))}
        />
      </FormField>
      <FormField
        id={`${line.key}-group`}
        label={t("preview.line.group")}
        className="gap-1"
      >
        <Select
          aria-label={t("preview.line.group")}
          dir={i18n.dir()}
          disabled={Boolean(line.itemId)}
          value={line.groupCode || NO_EXEMPTION}
          onValueChange={(value) => onChange({ ...line, groupCode: value === NO_EXEMPTION ? "" : value })}
          options={[{ value: NO_EXEMPTION, label: line.itemId ? t("preview.line.fromItem") : t("preview.line.pickGroup") }, ...groups.map((group) => ({ value: group.code, label: group.name }))]}
        />
      </FormField>
      <FormField
        id={`${line.key}-qty`}
        label={t("preview.line.quantity")}
        className="gap-1"
      >
        <Input
          id={`${line.key}-qty`}
          dir="ltr"
          inputMode="decimal"
          value={line.quantity}
          isInvalid={errors.includes("quantity")}
          onChange={(event) => onChange({ ...line, quantity: event.target.value })}
        />
      </FormField>
      <FormField
        id={`${line.key}-price`}
        label={t("preview.line.unitPrice")}
        className="gap-1"
      >
        <Input
          id={`${line.key}-price`}
          dir="ltr"
          inputMode="decimal"
          value={line.unitPrice}
          isInvalid={errors.includes("unitPrice")}
          onChange={(event) => onChange({ ...line, unitPrice: event.target.value })}
        />
      </FormField>
      <FormField
        id={`${line.key}-discount`}
        label={t("preview.line.discount")}
        className="gap-1"
      >
        <Input
          id={`${line.key}-discount`}
          dir="ltr"
          inputMode="decimal"
          value={line.discount}
          isInvalid={errors.includes("discount")}
          onChange={(event) => onChange({ ...line, discount: event.target.value })}
        />
      </FormField>
      <div className="flex justify-end">
        {onRemove && (
          <IconButton
            aria-label={t("preview.line.remove", { n: index + 1 })}
            variant="ghost"
            icon={<Trash2 />}
            onClick={onRemove}
          />
        )}
      </div>
    </li>
  );
}

function MissingConfig({
  parts,
}: {
  parts: MissingPart[];
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/tax",
    );

  return (
    <InfoBanner
      tone="danger"
      icon={<CircleAlert />}
      title={t("preview.missingTitle")}
      description={
        <ul className="mt-1 list-disc space-y-0.5 ps-5">
          {parts.map((part, index) => (
            <li key={`${part.part}-${index}`}>
              {t(`preview.missing.${["tax_basis", "price_includes_tax", "channel_tax_group", "rate"].includes(part.part) ? part.part : "other"}`, {
                channel: part.channel ? t(`channels.${part.channel}`) : "—",
                group: part.groupCode ?? "—",
                country: part.countryCode ?? "—",
                part: part.part,
              })}
            </li>
          ))}
        </ul>
      }
      action={
        <Link
          to="/tax/setup"
          className={buttonVariants({ size: "sm", variant: "outline" })}
        >
          {t("preview.openSetup")}
        </Link>
      }
    />
  );
}

function Result({
  result,
  labels,
}: {
  result: ComputeResultDto;
  labels: Map<number, string>;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/tax",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  const decimals =
    currencyDecimals(result.currency_code);

  const money =
    (value: string | null | undefined, exact = false) => formatMoney(value, locale, exact ? 4 : decimals);

  const totals: { key: keyof ComputeResultDto["totals"]; strong?: boolean }[] = [
    { key: "subtotal" },
    { key: "service_charge" },
    { key: "sales_tax" },
    { key: "tip" },
    { key: "grand_total", strong: true },
  ];

  return (
    <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
      <SectionCard
        title={t("preview.resultLines")}
        icon={<ReceiptText />}
      >
        <div className="mb-3 flex flex-wrap gap-2">
          <Badge variant="neutral">
            {t("preview.taxDate")}: <bdi>{formatDay(result.tax_date, locale)}</bdi>
          </Badge>
          <Badge variant="neutral">{t(`calculation.basis.${result.tax_basis}.title`)}</Badge>
          <Badge variant="neutral">{result.price_includes_tax ? t("calculation.price.yes.title") : t("calculation.price.no.title")}</Badge>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] type-body-sm">
            <thead>
              <tr className="border-b border-border text-start type-caption text-fg-muted">
                <th className="py-2 text-start font-medium">{t("preview.cols.line")}</th>
                <th className="py-2 text-start font-medium">{t("preview.cols.group")}</th>
                <th className="py-2 text-start font-medium">{t("preview.cols.rate")}</th>
                <th className="py-2 text-end font-medium">{t("preview.cols.net")}</th>
                <th className="py-2 text-end font-medium">{t("preview.cols.service")}</th>
                <th className="py-2 text-end font-medium">{t("preview.cols.tax")}</th>
                <th className="py-2 text-end font-medium">{t("preview.cols.total")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {result.lines.map((line) => (
                <tr key={line.line_no}>
                  <td className="py-2 align-top">
                    <p className="font-medium text-fg">{labels.get(line.line_no) ?? `#${line.line_no}`}</p>
                    <p className="type-caption text-fg-muted">
                      <bdi dir="ltr">
                        {new Intl.NumberFormat(locale, { maximumFractionDigits: 4 }).format(num(line.quantity) ?? 0)} × {money(line.unit_price)}
                      </bdi>
                      {num(line.discount_amount) ? (
                        <>
                          {" · "}
                          {t("preview.discount", { amount: money(line.discount_amount) })}
                        </>
                      ) : null}
                    </p>
                  </td>
                  <td className="py-2 align-top">
                    <bdi
                      dir="ltr"
                      className="font-mono"
                    >
                      {line.tax_group_code ?? "—"}
                    </bdi>
                    {line.tax_group_source && <p className="type-caption text-fg-muted">{t(`preview.groupSource.${line.tax_group_source}`, { defaultValue: line.tax_group_source })}</p>}
                  </td>
                  <td className="py-2 align-top">
                    {line.tax_treatment === "exempt" ? t("branchRates.noTax") : <Rate value={num(line.rate)} />}
                    {line.rate_source && <p className="type-caption text-fg-muted">{t(`preview.rateSource.${line.rate_source}`, { defaultValue: line.rate_source })}</p>}
                  </td>
                  <td className="py-2 text-end align-top">
                    <bdi dir="ltr">{money(line.net_amount)}</bdi>
                  </td>
                  <td className="py-2 text-end align-top">
                    <bdi dir="ltr">{money(line.service_charge_amount)}</bdi>
                    {line.service_charge_exempt && <p className="type-caption text-fg-muted">{t("preview.serviceExempt")}</p>}
                  </td>
                  <td className="py-2 text-end align-top">
                    <bdi dir="ltr">{money(line.sales_tax_amount)}</bdi>
                    {num(line.exempted_tax_amount) ? (
                      <p className="type-caption text-success">
                        {t("preview.exempted")} <bdi dir="ltr">{money(line.exempted_tax_amount)}</bdi>
                      </p>
                    ) : null}
                  </td>
                  <td className="py-2 text-end align-top font-semibold text-fg">
                    <bdi dir="ltr">{money(line.line_total)}</bdi>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h3 className="mb-2 mt-5 type-label font-semibold text-fg">{t("preview.breakdown")}</h3>
        <ul className="divide-y divide-border rounded-card border border-border">
          {result.breakdown.map((row, index) => (
            <li
              key={`${row.tax_type}-${row.tax_group_code ?? ""}-${index}`}
              className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 type-body-sm"
            >
              <span className="min-w-0 flex-1 font-medium text-fg">
                {row.tax_type === "service_charge" ? t("preview.serviceCharge") : t("preview.salesTax")}
                {row.tax_group_code && (
                  <bdi
                    dir="ltr"
                    className="ms-2 font-mono type-caption text-fg-muted"
                  >
                    {row.tax_group_code}
                  </bdi>
                )}
              </span>
              <span className="type-caption text-fg-muted">
                <Rate value={num(row.rate)} /> × <bdi dir="ltr">{money(row.base)}</bdi>
              </span>
              <bdi
                dir="ltr"
                className="w-24 text-end font-semibold text-fg"
              >
                {money(row.amount)}
              </bdi>
              {num(row.exempted_amount) ? (
                <span className="w-full text-end type-caption text-success">
                  {t("preview.exempted")} <bdi dir="ltr">{money(row.exempted_amount)}</bdi>
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      </SectionCard>

      <SectionCard
        title={t("preview.totals")}
        icon={<Calculator />}
      >
        {result.exemption && (
          <InfoBanner
            className="mb-3"
            tone="success"
            icon={<BadgePercent />}
            title={t("preview.exemptionApplied", {
              entity: result.exemption.entity_name,
              certificate: result.exemption.certificate_no ?? "—",
            })}
            description={t("preview.exemptionAmount", { amount: money(result.exemption.exempted_amount) })}
          />
        )}
        <dl className="space-y-2">
          {totals.map((row) => (
            <div
              key={row.key}
              className={`flex items-center justify-between gap-3 ${row.strong ? "border-t border-border pt-2" : ""}`}
            >
              <dt className={row.strong ? "font-semibold text-fg" : "text-fg-secondary"}>{t(`preview.total.${row.key}`)}</dt>
              <dd>
                <bdi
                  dir="ltr"
                  className={row.strong ? "type-section-title font-bold text-fg" : "font-medium text-fg"}
                >
                  {money(result.totals[row.key])} {row.strong ? result.currency_code : ""}
                </bdi>
              </dd>
            </div>
          ))}
        </dl>
        {num(result.rounding_adjustment) ? (
          <p className="mt-3 type-caption text-fg-muted">
            {t("preview.rounding", { amount: money(result.rounding_adjustment, true) })}
          </p>
        ) : null}
        {result.calculation_log_id && <p className="mt-2 type-caption text-fg-muted">{t("preview.logged")}</p>}
      </SectionCard>
    </div>
  );
}

export function TaxPreviewPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/tax",
    );

  const {
    t: tErrors,
  } =
    useTranslation(
      "errors",
    );

  const {
    branches,
    selectedBranchId,
  } =
    useBranchContext();

  const [
    values,
    setValues,
  ] =
    useState<PreviewValues>(() => ({
      branchId: selectedBranchId && selectedBranchId !== ALL_BRANCHES ? selectedBranchId : branches[0]?.id ?? "",
      channel: "dine_in",
      transactionAt: "",
      tip: "",
      exemptionId: "",
      lines: [newLine()],
    }));

  const [
    result,
    setResult,
  ] =
    useState<{ data: ComputeResultDto; labels: Map<number, string> } | null>(null);

  const [
    failure,
    setFailure,
  ] =
    useState<{ message: string; missing: MissingPart[]; lineNo: number | null } | null>(null);

  const [
    requesting,
    setRequesting,
  ] =
    useState(false);

  const groups =
    useTaxGroups();

  const compute =
    useCompute();

  const canView =
    useCan(TAX.exemptionView);

  const canRequest =
    useCanForBranch(TAX.exemptionRequest, values.branchId);

  const approved =
    useExemptions({ branchId: values.branchId, status: "approved", page: 1, limit: 100 }, canView && Boolean(values.branchId));

  const activeGroups =
    (groups.data ?? []).filter((group) => group.isActive).map((group) => ({ code: group.code, name: group.name }));

  const usable =
    values.lines.filter((line) => (line.itemId || line.groupCode) && line.unitPrice.trim());

  const invalid =
    values.lines.some((line) => previewLineErrors(line).length > 0);

  const set =
    (patch: Partial<PreviewValues>) => setValues((current) => ({ ...current, ...patch }));

  const run =
    (next: PreviewValues) => {
      const request = toComputeRequest(next);
      const labels = new Map<number, string>();

      next.lines
        .filter((line) => (line.itemId || line.groupCode) && line.unitPrice.trim())
        .forEach((line, index) => {
          labels.set(index + 1, line.itemName || activeGroups.find((group) => group.code === line.groupCode)?.name || t("preview.freeLine"));
        });

      setFailure(null);
      compute
        .mutateAsync(request)
        .then((data) => setResult({ data, labels }))
        .catch((error: unknown) => {
          setResult(null);

          const code = errorCode(error);
          const lineNo = errorData(error).line_no;

          if (code === "TAX_CONFIG_MISSING") {
            setFailure({ message: "", missing: missingParts(error), lineNo: null });

            return;
          }

          const mapped = mapServerError(error);

          setFailure({
            message: tErrors(mapped.alert?.messageKey ?? mapped.field?.messageKey ?? "server.GENERIC", mapped.alert?.values),
            missing: [],
            lineNo: typeof lineNo === "number" ? lineNo : null,
          });
        });
    };

  const failedLineKey =
    failure?.lineNo ? usable[failure.lineNo - 1]?.key : undefined;

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("preview.title")}
        description={t("preview.description")}
      />

      <SectionCard
        title={t("preview.invoice")}
        icon={<ReceiptText />}
      >
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <FormField
              id="preview-branch"
              label={t("exemptions.fields.branch")}
              className="gap-1"
            >
              <Select
                aria-label={t("exemptions.fields.branch")}
                dir={i18n.dir()}
                value={values.branchId}
                onValueChange={(branchId) => set({ branchId, exemptionId: "" })}
                options={branches.map((branch) => ({ value: branch.id, label: branch.name }))}
              />
            </FormField>
            <FormField
              id="preview-channel"
              label={t("preview.channel")}
              className="gap-1"
            >
              <Select
                aria-label={t("preview.channel")}
                dir={i18n.dir()}
                value={values.channel}
                onValueChange={(channel) => set({ channel: channel as TaxChannel })}
                options={TAX_CHANNELS.map((channel) => ({ value: channel, label: t(`channels.${channel}`) }))}
              />
            </FormField>
            <FormField
              id="preview-when"
              label={t("preview.when")}
              description={t("preview.whenHint")}
              className="gap-1"
            >
              <Input
                id="preview-when"
                type="datetime-local"
                value={values.transactionAt}
                onChange={(event) => set({ transactionAt: event.target.value })}
              />
            </FormField>
            <FormField
              id="preview-tip"
              label={t("preview.tip")}
              description={t("preview.tipHint")}
              className="gap-1"
            >
              <Input
                id="preview-tip"
                dir="ltr"
                inputMode="decimal"
                value={values.tip}
                onChange={(event) => set({ tip: event.target.value })}
              />
            </FormField>
          </div>

          <ol className="space-y-2">
            {values.lines.map((line, index) => (
              <LineRow
                key={line.key}
                line={line}
                index={index}
                groups={activeGroups}
                failed={line.key === failedLineKey}
                onChange={(next) => set({ lines: values.lines.map((entry) => (entry.key === line.key ? next : entry)) })}
                onRemove={values.lines.length > 1 ? () => set({ lines: values.lines.filter((entry) => entry.key !== line.key) }) : null}
              />
            ))}
          </ol>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <Button
              variant="outline"
              disabled={values.lines.length >= 500}
              onClick={() => set({ lines: [...values.lines, newLine()] })}
            >
              <Plus
                aria-hidden="true"
                className="size-4"
              />
              {t("preview.addLine")}
            </Button>
            {canView && (
              <FormField
                id="preview-exemption"
                label={t("preview.exemption")}
                className="gap-1 sm:ms-auto sm:w-72"
              >
                <Select
                  aria-label={t("preview.exemption")}
                  dir={i18n.dir()}
                  value={values.exemptionId || NO_EXEMPTION}
                  onValueChange={(value) => set({ exemptionId: value === NO_EXEMPTION ? "" : value })}
                  options={[
                    { value: NO_EXEMPTION, label: t("preview.noExemption") },
                    ...(approved.data?.items ?? []).map((exemption) => ({ value: exemption.id, label: `${exemption.entityName} · ${exemption.certificateNo ?? exemption.reasonName ?? ""}` })),
                  ]}
                />
              </FormField>
            )}
            <Button
              className={canView ? "" : "sm:ms-auto"}
              disabled={!values.branchId || usable.length === 0 || invalid || compute.isPending}
              onClick={() => run(values)}
            >
              <Calculator
                aria-hidden="true"
                className="size-4"
              />
              {compute.isPending ? t("preview.computing") : t("preview.compute")}
            </Button>
          </div>
          {usable.length === 0 && <p className="type-caption text-fg-muted">{t("preview.needLine")}</p>}
        </div>
      </SectionCard>

      {failure && failure.missing.length > 0 && <MissingConfig parts={failure.missing} />}
      {failure && failure.missing.length === 0 && (
        <InfoBanner
          tone="danger"
          icon={<CircleAlert />}
          title={failure.lineNo ? t("preview.lineFailed", { n: failure.lineNo }) : t("preview.failed")}
          description={failure.message}
        />
      )}

      {result && (
        <>
          <Result
            result={result.data}
            labels={result.labels}
          />
          {canRequest && !result.data.exemption && (num(result.data.totals.sales_tax) ?? 0) > 0 && (
            <div className="flex justify-end">
              <Button
                variant="outline"
                onClick={() => setRequesting(true)}
              >
                <BadgePercent
                  aria-hidden="true"
                  className="size-4"
                />
                {t("preview.exemptInvoice")}
              </Button>
            </div>
          )}
        </>
      )}

      {requesting && result && (
        <ExemptionRequestSheet
          preset={{ branchId: values.branchId, taxAmount: result.data.totals.sales_tax }}
          onOpenChange={setRequesting}
          onCreated={(exemption) => {
            if (exemption.status === "approved") {
              const next = { ...values, exemptionId: exemption.id };

              setValues(next);
              run(next);
            }
          }}
        />
      )}
    </section>
  );
}
