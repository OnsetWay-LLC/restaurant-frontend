import {
  useState,
  type ReactNode,
} from "react";

import {
  useSearchParams,
} from "react-router-dom";

import {
  QueryErrorState,
  formatDay,
} from "@onsetway/app-kit";

import {
  i18n,
} from "@onsetway/i18n";

import {
  Badge,
  CheckboxList,
  EmptyState,
  FormField,
  Input,
  PageHeader,
  Select,
  Skeleton,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
} from "@onsetway/ui";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  useOrgErrorToast,
} from "./governance-errors";

import {
  useBranchNames,
  useGt,
  useLanguage,
} from "./governance-hooks";

import {
  dayOf,
  policyValueText,
  reasonProblem,
  type Tone,
} from "./governance.logic";

/*
 * ==========================================
 * ORGANISATION GOVERNANCE — SHARED PIECES
 * ==========================================
 *
 * Texts: restaurant/organization → governance.
 */
export function BranchSelect({
  id,
  value,
  onChange,
  withAll = false,
  invalid,
  exclude,
  placeholder,
}: {
  id?: string;
  value: string;
  onChange: (id: string) => void;
  withAll?: boolean;
  invalid?: boolean;
  exclude?: readonly string[];
  placeholder?: string;
}) {
  const { t } = useGt();
  const { branches } = useBranchNames();

  return (
    <Select
      aria-label={t("common.branch")}
      dir={i18n.dir()}
      value={value || (withAll ? "all" : "")}
      isInvalid={invalid}
      placeholder={placeholder ?? t("common.chooseBranch")}
      onValueChange={(next) => onChange(next === "all" ? "" : next)}
      options={[
        ...(withAll ? [{ value: "all", label: t("common.allBranches") }] : []),
        ...branches.filter((branch) => !exclude?.includes(branch.id)).map((branch) => ({ value: branch.id, label: branch.name })),
      ]}
      {...(id ? { name: id } : {})}
    />
  );
}

export function BranchChecklist({
  value,
  onChange,
  invalid,
}: {
  value: string[];
  onChange: (ids: string[]) => void;
  invalid?: boolean;
}) {
  const { t } = useGt();
  const { branches } = useBranchNames();

  return (
    <CheckboxList
      aria-label={t("common.branches")}
      options={branches.map((branch) => ({ value: branch.id, label: branch.name }))}
      value={value}
      onValueChange={onChange}
      selectAllLabel={t("common.allBranches")}
      isInvalid={invalid}
    />
  );
}

export function FilterBox({
  children,
  wide = false,
}: {
  children: ReactNode;
  wide?: boolean;
}) {
  return <div className={`w-full ${wide ? "sm:max-w-xs" : "sm:max-w-[12rem]"}`}>{children}</div>;
}

export function DayFilter({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="w-full sm:w-44">
      <Input id={id} type="date" aria-label={label} title={label} dir="ltr" value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}

export function ToneBadge({
  tone,
  children,
}: {
  tone: Tone | undefined;
  children: ReactNode;
}) {
  return <Badge variant={tone ?? "neutral"}>{children}</Badge>;
}

export function Day({ value }: { value: string | null | undefined }) {
  const language = useLanguage();

  return <span className="whitespace-nowrap">{value ? formatDay(dayOf(value), language) : "—"}</span>;
}

export function Fact({
  label,
  value,
}: {
  label: string;
  value: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <dt className="type-caption text-fg-secondary">{label}</dt>
      <dd className="type-body-sm font-medium text-fg">{value ?? "—"}</dd>
    </div>
  );
}

/*
 * A policy value in words (yes / no for a
 * boolean, LTR for numbers and JSON).
 */
export function PolicyValue({
  type,
  value,
}: {
  type: string | undefined;
  value: unknown;
}) {
  const { t } = useGt();

  if (value === null || value === undefined || value === "") return <span className="text-fg-muted">—</span>;
  if (typeof value === "boolean") return <span>{value ? t("common.yes") : t("common.no")}</span>;

  const shown = policyValueText(type, value);

  if (type === "json" || typeof value === "object") return <code className="block max-w-xs truncate type-caption text-fg-secondary" dir="ltr">{shown}</code>;

  return <bdi dir="ltr" className="tabular-nums">{type === "percent" ? `${shown}%` : shown}</bdi>;
}

/*
 * Loading / error / empty around a table.
 */
export function TableState({
  query,
  isEmpty,
  emptyTitle,
  emptyHint,
  icon,
  children,
}: {
  query: { isPending: boolean; isError: boolean; error: unknown; refetch: () => unknown };
  isEmpty: boolean;
  emptyTitle: string;
  emptyHint?: string;
  icon?: ReactNode;
  children: ReactNode;
}) {
  if (query.isPending) return <Skeleton className="h-48 w-full" />;
  if (query.isError) return <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (isEmpty) {
    return (
      <div className="rounded-card border border-border bg-surface py-8">
        <EmptyState icon={icon} title={emptyTitle} description={emptyHint} />
      </div>
    );
  }

  return <div className="overflow-x-auto rounded-card border border-border bg-surface">{children}</div>;
}

export function PageShell({
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="space-y-4">
      <PageHeader title={title} description={description} actions={actions} />
      {children}
    </div>
  );
}

/*
 * A page with tabs kept in ?tab=.
 */
export function TabbedPage({
  title,
  description,
  actions,
  tabs,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  tabs: { value: string; label: string; content: ReactNode; hidden?: boolean }[];
}) {
  const [params, setParams] = useSearchParams();
  const visible = tabs.filter((tab) => !tab.hidden);
  const asked = params.get("tab");
  const tab = visible.some((item) => item.value === asked) ? (asked as string) : visible[0]?.value ?? "";

  return (
    <div className="space-y-4">
      <PageHeader title={title} description={description} actions={actions} />
      <Tabs
        value={tab}
        dir={i18n.dir()}
        onValueChange={(next) => {
          const copy = new URLSearchParams(params);

          copy.set("tab", next);
          setParams(copy, { replace: true });
        }}
      >
        <TabsList aria-label={title}>
          {visible.map((item) => (
            <TabsTrigger key={item.value} value={item.value}>{item.label}</TabsTrigger>
          ))}
        </TabsList>
        {visible.map((item) => (
          <TabsContent key={item.value} value={item.value} className="pt-4">{item.content}</TabsContent>
        ))}
      </Tabs>
    </div>
  );
}

/*
 * Ask for a reason (3–500 letters), then run.
 */
export function ReasonSheet({
  title,
  description,
  label,
  submitLabel,
  destructive = false,
  optional = false,
  extra,
  onSubmit,
  onClose,
}: {
  title: string;
  description?: string;
  label: string;
  submitLabel: string;
  destructive?: boolean;
  optional?: boolean;
  extra?: ReactNode;
  onSubmit: (reason: string) => Promise<void>;
  onClose: () => void;
}) {
  const { t } = useGt();
  const showError = useOrgErrorToast();
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const problem = optional && !reason.trim() ? null : reasonProblem(reason);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={title}
      description={description}
      submitLabel={submitLabel}
      submitVariant={destructive ? "destructive" : "primary"}
      isSubmitting={busy}
      isDirty={Boolean(reason)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (problem) return;

        setBusy(true);

        try {
          await onSubmit(reason.trim());
          onClose();
        } catch (error) {
          showError(error);
        } finally {
          setBusy(false);
        }
      }}
    >
      {extra}
      <FormField id="org-reason" label={label} required={!optional} error={tried && problem ? t(problem, { min: 3, max: 500 }) : undefined}>
        <Textarea id="org-reason" rows={3} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}

/*
 * Arabic + English name fields (both shown,
 * Arabic required).
 */
export function NameFields({
  idPrefix,
  nameAr,
  nameEn,
  onChange,
  errorAr,
  errorEn,
}: {
  idPrefix: string;
  nameAr: string;
  nameEn: string;
  onChange: (patch: { name_ar?: string; name_en?: string }) => void;
  errorAr?: string;
  errorEn?: string;
}) {
  const { t } = useGt();

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <FormField id={`${idPrefix}-ar`} label={t("common.nameAr")} required error={errorAr}>
        <Input id={`${idPrefix}-ar`} dir="rtl" lang="ar" maxLength={150} value={nameAr} onChange={(event) => onChange({ name_ar: event.target.value })} />
      </FormField>
      <FormField id={`${idPrefix}-en`} label={t("common.nameEn")} error={errorEn}>
        <Input id={`${idPrefix}-en`} dir="ltr" lang="en" maxLength={150} value={nameEn} onChange={(event) => onChange({ name_en: event.target.value })} />
      </FormField>
    </div>
  );
}
