import {
  useState,
  type ReactElement,
  type ReactNode,
} from "react";

import {
  useSearchParams,
} from "react-router-dom";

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
  Combobox,
  EmptyState,
  FormField,
  InfoBanner,
  Input,
  PageHeader,
  Select,
  Skeleton,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  useDebouncedValue,
} from "../../../lib/use-debounced-value";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  useEmployees,
} from "../../hr/employees/employees.queries";

import {
  useBatches,
} from "../../inventory/batches/batches.queries";

import {
  useWarehouses,
} from "../../inventory/warehouses/warehouses.queries";

import {
  useKitchen,
} from "../../pos/pos-common";

import {
  useRecipeName,
  useRecipes,
} from "../../recipes/recipes-common";

import {
  IngredientPicker,
} from "../../recipes/recipes-ui";

import {
  useUsersList,
} from "../../security/users/users.queries";

import {
  formProblems,
  type FieldSpec,
  type FormValues,
} from "./form-logic";

/*
 * ==========================================
 * PRODUCTION / QUALITY — SHARED PIECES
 * ==========================================
 *
 * Forms described as fields, a plain table,
 * tabbed pages and a "run and say so" helper,
 * used by the production, planning and quality
 * screens.
 */
const NONE = "__none";

function useKitT() {
  return useTranslation("restaurant/production").t;
}



function UserPicker({ id, label, value, labelOf, invalid, onChange }: PickerProps) {
  const t = useKitT();
  const [query, setQuery] = useState("");
  const search = useDebouncedValue(query);
  const users = useUsersList({ page: 1, limit: 30, search: search || undefined });

  return (
    <Combobox
      id={id}
      aria-label={label}
      value={value}
      selectedLabel={labelOf}
      placeholder={t("kit.search")}
      emptyLabel={t("kit.noResults")}
      isLoading={users.isFetching}
      isInvalid={invalid}
      onQueryChange={setQuery}
      onValueChange={(next) => onChange(next, users.data?.items.find((row) => row.id === next)?.fullName ?? "")}
      options={(users.data?.items ?? []).map((row) => ({ value: row.id, label: row.fullName || row.username }))}
    />
  );
}

function EmployeePicker({ id, label, value, labelOf, invalid, branchId, onChange }: PickerProps & { branchId?: string }) {
  const t = useKitT();
  const [query, setQuery] = useState("");
  const search = useDebouncedValue(query);
  const employees = useEmployees({ page: 1, limit: 30, search: search || undefined, branchId: branchId || undefined, status: "active" });

  return (
    <Combobox
      id={id}
      aria-label={label}
      value={value}
      selectedLabel={labelOf}
      placeholder={t("kit.search")}
      emptyLabel={t("kit.noResults")}
      isLoading={employees.isFetching}
      isInvalid={invalid}
      onQueryChange={setQuery}
      onValueChange={(next) => onChange(next, employees.data?.items.find((row) => row.id === next)?.fullName ?? "")}
      options={(employees.data?.items ?? []).map((row) => ({ value: row.id, label: row.fullName, description: row.positionTitle ?? undefined }))}
    />
  );
}

function BatchPicker({ id, label, value, labelOf, invalid, warehouseId, itemId, onChange }: PickerProps & { warehouseId?: string; itemId?: string }) {
  const t = useKitT();
  const batches = useBatches({ page: 1, limit: 100, warehouseId: warehouseId || undefined, itemId: itemId || undefined });

  return (
    <Combobox
      id={id}
      aria-label={label}
      value={value}
      selectedLabel={labelOf}
      placeholder={t("kit.search")}
      emptyLabel={t("kit.noResults")}
      isLoading={batches.isFetching}
      isInvalid={invalid}
      onValueChange={(next) => {
        const row = batches.data?.items.find((batch) => batch.batchId === next);

        onChange(next, row ? `${row.itemName} · ${row.batchNo}` : "");
      }}
      options={(batches.data?.items ?? []).map((row) => ({ value: row.batchId, label: `${row.itemName} · ${row.batchNo}`, description: t("kit.batchLine", { qty: Number(row.qtyOnHand), date: row.expiryDate }) }))}
    />
  );
}

interface PickerProps {
  id: string;
  label: string;
  value: string;
  labelOf?: string;
  invalid?: boolean;
  onChange: (value: string, label: string) => void;
}

/*
 * One field of a described form. Pickers keep
 * the shown name under "<key>__label".
 */
export function FieldInput({
  spec,
  values,
  error,
  onChange,
}: {
  spec: FieldSpec;
  values: FormValues;
  error?: string;
  onChange: (patch: FormValues) => void;
}) {
  const t = useKitT();
  const nameOf = useRecipeName();
  const { branches } = useBranchContext();
  const warehouses = useWarehouses(spec.kind === "warehouse");
  const recipes = useRecipes({ status: "active" }, spec.kind === "recipe");
  const stations = useKitchen(spec.kind === "station" ? (values.branch_id ?? "") : "");
  const id = `field-${spec.key}`;
  const value = values[spec.key] ?? "";
  const set = (next: string, label?: string) => onChange(label === undefined ? { [spec.key]: next } : { [spec.key]: next, [`${spec.key}__label`]: label });
  const select = (options: { value: string; label: string }[]) => (
    <Select
      aria-label={spec.label}
      dir={i18n.dir()}
      value={value || (spec.required ? undefined : NONE)}
      placeholder={t("kit.choose")}
      isInvalid={Boolean(error)}
      onValueChange={(next) => set(next === NONE ? "" : next)}
      options={spec.required ? options : [{ value: NONE, label: t("kit.none") }, ...options]}
    />
  );

  let control: ReactElement<{ id?: string; isInvalid?: boolean; required?: boolean }>;

  switch (spec.kind) {
    case "textarea":
      control = (
        <Textarea
          id={id}
          rows={3}
          maxLength={spec.maxLength ?? 1000}
          value={value}
          onChange={(event) => set(event.target.value)}
        />
      );
      break;
    case "switch":
      control = (
        <Switch
          id={id}
          checked={value === "true"}
          onCheckedChange={(checked) => set(checked ? "true" : "false")}
        />
      );
      break;
    case "select":
      control = select(spec.options ?? []);
      break;
    case "branch":
      control = select(branches.map((row) => ({ value: row.id, label: row.name })));
      break;
    case "warehouse":
      control = select((warehouses.data ?? []).filter((row) => !row.isSystem && row.isActive && (!values.branch_id || !row.branchId || row.branchId === values.branch_id)).map((row) => ({ value: row.id, label: row.name })));
      break;
    case "recipe":
      control = select((recipes.data ?? []).map((row) => ({ value: row.id, label: nameOf(row) })));
      break;
    case "station":
      control = select((stations.data?.stations ?? []).filter((row) => row.is_active).map((row) => ({ value: row.id, label: row.name })));
      break;
    case "item":
      control = (
        <IngredientPicker
          id={id}
          value={value}
          selectedLabel={values[`${spec.key}__label`]}
          isInvalid={Boolean(error)}
          onPick={(row) => set(row.id, row.name)}
        />
      );
      break;
    case "user":
      control = (
        <UserPicker
          id={id}
          label={spec.label}
          value={value}
          labelOf={values[`${spec.key}__label`]}
          invalid={Boolean(error)}
          onChange={set}
        />
      );
      break;
    case "employee":
      control = (
        <EmployeePicker
          id={id}
          label={spec.label}
          value={value}
          labelOf={values[`${spec.key}__label`]}
          invalid={Boolean(error)}
          branchId={values.branch_id}
          onChange={set}
        />
      );
      break;
    case "batch":
      control = (
        <BatchPicker
          id={id}
          label={spec.label}
          value={value}
          labelOf={values[`${spec.key}__label`]}
          invalid={Boolean(error)}
          warehouseId={values.warehouse_id}
          itemId={values.item_id || values.inventory_item_id}
          onChange={set}
        />
      );
      break;
    default:
      control = (
        <Input
          id={id}
          type={spec.kind === "date" ? "date" : "text"}
          inputMode={spec.kind === "number" ? "decimal" : spec.kind === "int" ? "numeric" : undefined}
          dir={spec.kind === "text" ? undefined : "ltr"}
          maxLength={spec.maxLength ?? 300}
          isInvalid={Boolean(error)}
          value={value}
          onChange={(event) => set(event.target.value)}
        />
      );
  }

  return (
    <FormField
      id={id}
      label={spec.label}
      description={spec.hint}
      required={spec.required || spec.requiredWhen?.(values)}
      error={error}
    >
      {control}
    </FormField>
  );
}

export function FieldsGrid({
  specs,
  values,
  problems,
  onChange,
}: {
  specs: readonly FieldSpec[];
  values: FormValues;
  problems?: Record<string, string>;
  onChange: (patch: FormValues) => void;
}) {
  const t = useKitT();

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {specs
        .filter((spec) => (spec.when ? spec.when(values) : true))
        .map((spec) => (
          <div
            key={spec.key}
            className={spec.kind === "textarea" || spec.kind === "item" ? "sm:col-span-2" : undefined}
          >
            <FieldInput
              spec={spec}
              values={values}
              error={problems?.[spec.key] ? t(`kit.problems.${problems[spec.key]}`, { min: spec.min, max: spec.max, length: spec.minLength }) : undefined}
              onChange={onChange}
            />
          </div>
        ))}
    </div>
  );
}

/*
 * A side sheet for a described form. onSubmit
 * gets the typed values; the sheet closes when
 * it resolves, and a server error shows as a
 * toast with the sheet left open.
 */
export function SpecSheet({
  title,
  description,
  specs,
  initial = {},
  submitLabel,
  destructive = false,
  size = "md",
  extra,
  validate,
  onValuesChange,
  onSubmit,
  onOpenChange,
}: {
  title: ReactNode;
  description?: ReactNode;
  specs: readonly FieldSpec[];
  initial?: FormValues;
  submitLabel?: ReactNode;
  destructive?: boolean;
  size?: "sm" | "md" | "lg";
  /*
   * Extra content below the fields; `set`
   * changes values (e.g. a quantity read from a
   * scale).
   */
  extra?: (values: FormValues, set: (patch: FormValues) => void) => ReactNode;
  onValuesChange?: (values: FormValues) => void;
  /*
   * A rule across fields: the message blocks
   * the save.
   */
  validate?: (values: FormValues) => string | null;
  onSubmit: (values: FormValues) => Promise<unknown>;
  onOpenChange: () => void;
}) {
  const t = useKitT();
  const showError = useErrorToast();
  const [values, setValues] = useState<FormValues>(initial);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const problems = formProblems(specs, values);
  const rule = validate?.(values) ?? null;

  const change = (patch: FormValues) => {
    const next = { ...values, ...patch };

    setValues(next);
    onValuesChange?.(next);
  };

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      submitLabel={submitLabel ?? t("kit.save")}
      submitVariant={destructive ? "destructive" : "primary"}
      isSubmitting={busy}
      isDirty={JSON.stringify(values) !== JSON.stringify(initial)}
      size={size}
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length || rule) return;

        setBusy(true);

        try {
          await onSubmit(values);
          onOpenChange();
        } catch (error) {
          showError(error);
        } finally {
          setBusy(false);
        }
      }}
    >
      <FieldsGrid
        specs={specs}
        values={values}
        problems={tried ? problems : undefined}
        onChange={change}
      />
      {tried && rule && (
        <InfoBanner
          tone="danger"
          title={rule}
        />
      )}
      {extra?.(values, change)}
    </FormSheet>
  );
}


export interface Column<T> {
  key: string;
  label: ReactNode;
  render: (row: T) => ReactNode;
  end?: boolean;
}

export function RowsTable<T>({
  columns,
  rows,
  rowKey,
}: {
  columns: readonly Column<T>[];
  rows: readonly T[];
  rowKey: (row: T, index: number) => string;
}) {
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            {columns.map((column) => (
              <TableHead
                key={column.key}
                className={column.end ? "text-end" : undefined}
              >
                {column.label}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row, index) => (
            <TableRow key={rowKey(row, index)}>
              {columns.map((column) => (
                <TableCell
                  key={column.key}
                  className={column.end ? "text-end tabular-nums" : undefined}
                >
                  {column.render(row)}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

/*
 * Loading, error, empty or the table.
 */
export function QueryBlock<T>({
  query,
  rows,
  empty,
  children,
}: {
  query: { isPending: boolean; isError: boolean; error: unknown; refetch: () => unknown };
  rows: readonly T[] | null | undefined;
  empty: ReactNode;
  children: ReactNode;
}) {
  if (query.isPending) return <Skeleton className="h-40 w-full" />;

  if (query.isError) {
    return (
      <QueryErrorState
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
      />
    );
  }

  if (!rows?.length) {
    return <EmptyState title={empty} />;
  }

  return <>{children}</>;
}

export type Tone = "success" | "warning" | "danger" | "info" | "neutral";

export function Pill({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return <Badge variant={tone}>{children}</Badge>;
}

export interface PageTab {
  value: string;
  label: ReactNode;
  hidden?: boolean;
  content: ReactNode;
}

/*
 * A page of several lists, the tab kept in
 * the URL (?tab=).
 */
export function TabbedPage({
  title,
  description,
  actions,
  tabs,
  label,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  tabs: readonly PageTab[];
  label: string;
}) {
  const [params, setParams] = useSearchParams();
  const shown = tabs.filter((tab) => !tab.hidden);
  const active = shown.some((tab) => tab.value === params.get("tab")) ? (params.get("tab") as string) : shown[0]?.value;

  return (
    <section className="space-y-5">
      <PageHeader
        title={title}
        description={description}
        actions={actions}
      />
      <Tabs
        value={active}
        dir={i18n.dir()}
        onValueChange={(value) => {
          const next = new URLSearchParams(params);

          next.set("tab", value);
          setParams(next, { replace: true });
        }}
      >
        <TabsList aria-label={label}>
          {shown.map((tab) => (
            <TabsTrigger
              key={tab.value}
              value={tab.value}
            >
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>
        {shown.map((tab) => (
          <TabsContent
            key={tab.value}
            value={tab.value}
            className="pt-4"
          >
            {tab.content}
          </TabsContent>
        ))}
      </Tabs>
    </section>
  );
}

/*
 * A row of filters above a list.
 */
export function FilterRow({ children }: { children: ReactNode }) {
  return <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">{children}</div>;
}

export function FilterSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  const t = useKitT();

  return (
    <div className="sm:w-56">
      <Select
        aria-label={label}
        dir={i18n.dir()}
        value={value || "all"}
        onValueChange={(next) => onChange(next === "all" ? "" : next)}
        options={[{ value: "all", label: t("kit.allOf", { what: label }) }, ...options]}
      />
    </div>
  );
}

export function FilterBranch({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const t = useKitT();
  const { branches } = useBranchContext();

  return (
    <FilterSelect
      label={t("kit.branch")}
      value={value}
      options={branches.map((row) => ({ value: row.id, label: row.name }))}
      onChange={onChange}
    />
  );
}

export function DateInput({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <div className="sm:w-44">
      <Input
        type="date"
        dir="ltr"
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

/*
 * Label / value pairs (a detail summary).
 */
export function Facts({ items }: { items: readonly [ReactNode, ReactNode][] }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
      {items.map(([label, value], index) => (
        <div
          key={index}
          className="min-w-0"
        >
          <dt className="type-caption text-fg-secondary">{label}</dt>
          <dd className="type-body text-fg break-words">{value ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}
