import {
  useState,
} from "react";

import {
  Trash2,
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
  Button,
  FormField,
  IconButton,
  Input,
  SectionCard,
} from "@onsetway/ui";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  useRecipeName,
} from "../recipes/recipes-common";

import {
  qty,
} from "../production/kit/form-logic";

import {
  DateInput,
  FieldInput,
  FieldsGrid,
  FilterBranch,
  FilterRow,
  Pill,
  QueryBlock,
  RowsTable,
  TabbedPage,
} from "../production/kit/kit";

import {
  useCurrentBranchId,
} from "../production/kit/hooks";

import {
  Q,
  QLT,
  qlt,
  type ComplianceCheck,
} from "./qlt-common";

import {
  complianceLines,
  complianceProblem,
  scoreTone,
  type ComplianceLine,
} from "./qlt-logic";

const SCORES = ["1", "2", "3", "4", "5"].map((value) => ({ value, label: value }));

/*
 * A spot check of one dish against its recipe:
 * weighed lines and/or scores. The recipe
 * version of the day is kept with it.
 */
function NewCheckSheet({ onOpenChange }: { onOpenChange: () => void }) {
  const { t } = useTranslation("restaurant/quality");
  const showError = useErrorToast();
  const current = useCurrentBranchId();
  const send = qlt.useAreaSend();
  const [values, setValues] = useState<Record<string, string>>({ branch_id: current });
  const [lines, setLines] = useState<(ComplianceLine & { label: string })[]>([{ itemId: "", label: "", actual: "", expected: "", tolerance: "" }]);
  const [tried, setTried] = useState(false);
  const problem = complianceProblem(lines, values.appearance_score ?? "", values.steps_score ?? "");
  const missing = !values.branch_id || !values.recipe_id;
  const setLine = (index: number, patch: Partial<ComplianceLine & { label: string }>) => setLines((before) => before.map((line, at) => (at === index ? { ...line, ...patch } : line)));

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("compliance.new")}
      description={t("compliance.newHint")}
      submitLabel={t("common.save")}
      isSubmitting={send.isPending}
      isDirty
      size="lg"
      onSubmit={async () => {
        setTried(true);

        if (problem || missing) return;

        try {
          await send.mutateAsync({
            path: `${Q}/recipe-compliance-checks`,
            body: {
              branch_id: values.branch_id,
              recipe_id: values.recipe_id,
              ...(values.cook_employee_id ? { cook_employee_id: values.cook_employee_id } : {}),
              ...(complianceLines(lines).length ? { lines: complianceLines(lines) } : {}),
              ...(values.appearance_score ? { appearance_score: Number(values.appearance_score) } : {}),
              ...(values.steps_score ? { steps_score: Number(values.steps_score) } : {}),
              ...(values.notes?.trim() ? { notes: values.notes.trim() } : {}),
            },
          });
          onOpenChange();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FieldsGrid
        specs={[
          { key: "branch_id", label: t("common.branch"), kind: "branch", required: true },
          { key: "recipe_id", label: t("compliance.recipe"), kind: "recipe", required: true },
          { key: "cook_employee_id", label: t("compliance.cook"), kind: "employee" },
          { key: "appearance_score", label: t("compliance.appearance"), kind: "select", options: SCORES },
          { key: "steps_score", label: t("compliance.steps"), kind: "select", options: SCORES },
        ]}
        values={values}
        problems={tried ? { ...(values.branch_id ? {} : { branch_id: "required" }), ...(values.recipe_id ? {} : { recipe_id: "required" }) } : undefined}
        onChange={(patch) => setValues((before) => ({ ...before, ...patch }))}
      />
      <SectionCard title={t("compliance.lines")}>
        <div className="space-y-3">
          {lines.map((line, index) => (
            <div
              key={index}
              className="grid items-end gap-3 sm:grid-cols-[1fr_6rem_6rem_6rem_auto]"
            >
              <FieldInput
                spec={{ key: "item", label: t("common.item"), kind: "item" }}
                values={{ item: line.itemId, item__label: line.label }}
                onChange={(patch) => setLine(index, { itemId: patch.item ?? "", label: patch.item__label ?? "" })}
              />
              {(["actual", "expected", "tolerance"] as const).map((field) => (
                <FormField
                  key={field}
                  id={`line-${index}-${field}`}
                  label={t(`compliance.${field}`)}
                >
                  <Input
                    id={`line-${index}-${field}`}
                    dir="ltr"
                    inputMode="decimal"
                    value={line[field]}
                    onChange={(event) => setLine(index, { [field]: event.target.value })}
                  />
                </FormField>
              ))}
              <IconButton
                aria-label={t("common.remove")}
                variant="ghost"
                icon={<Trash2 />}
                onClick={() => setLines((before) => before.filter((_, at) => at !== index))}
              />
            </div>
          ))}
          <Button
            size="sm"
            variant="outline"
            onClick={() => setLines((before) => [...before, { itemId: "", label: "", actual: "", expected: "", tolerance: "" }])}
          >
            {t("compliance.addLine")}
          </Button>
        </div>
      </SectionCard>
      <FieldsGrid
        specs={[{ key: "notes", label: t("common.notes"), kind: "textarea" }]}
        values={values}
        onChange={(patch) => setValues((before) => ({ ...before, ...patch }))}
      />
      {tried && problem && <p className="type-body-sm text-danger">{t(`compliance.problems.${problem}`)}</p>}
    </FormSheet>
  );
}

function ChecksTab() {
  const { t } = useTranslation("restaurant/quality");
  const language = i18n.resolvedLanguage ?? "en";
  const nameOf = useRecipeName();
  const canCreate = useCan(QLT.complianceCreate);
  const current = useCurrentBranchId();
  const [filters, setFilters] = useState({ branch_id: current, from: "", to: "" });
  const query = qlt.useAreaList<ComplianceCheck>(["compliance", filters], `${Q}/recipe-compliance-checks`, Object.fromEntries(Object.entries(filters).filter(([, value]) => value)));
  const [making, setMaking] = useState(false);
  const rows = query.data ?? [];

  return (
    <div className="space-y-4">
      <FilterRow>
        <FilterBranch
          value={filters.branch_id}
          onChange={(value) => setFilters((before) => ({ ...before, branch_id: value }))}
        />
        <DateInput
          label={t("common.from")}
          value={filters.from}
          onChange={(value) => setFilters((before) => ({ ...before, from: value }))}
        />
        <DateInput
          label={t("common.to")}
          value={filters.to}
          onChange={(value) => setFilters((before) => ({ ...before, to: value }))}
        />
        {canCreate && <Button onClick={() => setMaking(true)}>{t("compliance.new")}</Button>}
      </FilterRow>
      <QueryBlock
        query={query}
        rows={rows}
        empty={t("compliance.empty")}
      >
        <RowsTable
          rows={rows}
          rowKey={(row) => row.id}
          columns={[
            { key: "recipe", label: t("compliance.recipe"), render: (row) => <span className="flex flex-col"><bdi className="font-semibold text-fg">{nameOf(row)}</bdi>{row.recipe_version_no && <span className="type-caption text-fg-secondary">{t("compliance.version", { no: row.recipe_version_no })}</span>}</span> },
            { key: "cook", label: t("compliance.cook"), render: (row) => <bdi>{row.cook_name ?? "—"}</bdi> },
            { key: "score", label: t("compliance.score"), end: true, render: (row) => <Pill tone={scoreTone(row.score)}>{qty(row.score)}</Pill> },
            { key: "when", label: t("common.when"), render: (row) => (row.created_at ? formatDateTime(row.created_at, language) : "—") },
          ]}
        />
      </QueryBlock>
      {making && <NewCheckSheet onOpenChange={() => setMaking(false)} />}
    </div>
  );
}

interface ComplianceIndex {
  average_score?: string | number | null;
  checks?: number;
  by_recipe_version?: { recipe_name?: string | null; recipe_names?: Record<string, string> | null; version_no?: number | null; average_score?: string | number | null; checks?: number }[];
  by_cook?: { cook_name?: string | null; average_score?: string | number | null; checks?: number }[];
}

function IndexTab() {
  const { t } = useTranslation("restaurant/quality");
  const nameOf = useRecipeName();
  const current = useCurrentBranchId();
  const [filters, setFilters] = useState({ branch_id: current, from: "", to: "" });
  const query = qlt.useAreaQuery<ComplianceIndex>(["compliance-index", filters], `${Q}/recipe-compliance-index`, Object.fromEntries(Object.entries(filters).filter(([, value]) => value)));
  const data = query.data;

  return (
    <div className="space-y-4">
      <FilterRow>
        <FilterBranch
          value={filters.branch_id}
          onChange={(value) => setFilters((before) => ({ ...before, branch_id: value }))}
        />
        <DateInput
          label={t("common.from")}
          value={filters.from}
          onChange={(value) => setFilters((before) => ({ ...before, from: value }))}
        />
        <DateInput
          label={t("common.to")}
          value={filters.to}
          onChange={(value) => setFilters((before) => ({ ...before, to: value }))}
        />
      </FilterRow>
      <QueryBlock
        query={query}
        rows={data ? [data] : []}
        empty={t("compliance.empty")}
      >
        <p className="type-body text-fg">
          {t("compliance.average")}: <Pill tone={scoreTone(data?.average_score)}>{qty(data?.average_score)}</Pill>
        </p>
        <div className="grid gap-5 lg:grid-cols-2">
          <SectionCard title={t("compliance.byRecipe")}>
            <RowsTable
              rows={data?.by_recipe_version ?? []}
              rowKey={(row, index) => `${row.recipe_name ?? ""}-${row.version_no ?? ""}-${index}`}
              columns={[
                { key: "recipe", label: t("compliance.recipe"), render: (row) => <bdi>{`${nameOf(row)}${row.version_no ? ` · ${t("compliance.version", { no: row.version_no })}` : ""}`}</bdi> },
                { key: "checks", label: t("compliance.checks"), end: true, render: (row) => row.checks ?? "—" },
                { key: "score", label: t("compliance.score"), end: true, render: (row) => <Pill tone={scoreTone(row.average_score)}>{qty(row.average_score)}</Pill> },
              ]}
            />
          </SectionCard>
          <SectionCard title={t("compliance.byCook")}>
            <RowsTable
              rows={data?.by_cook ?? []}
              rowKey={(row, index) => `${row.cook_name ?? ""}-${index}`}
              columns={[
                { key: "cook", label: t("compliance.cook"), render: (row) => <bdi>{row.cook_name ?? "—"}</bdi> },
                { key: "checks", label: t("compliance.checks"), end: true, render: (row) => row.checks ?? "—" },
                { key: "score", label: t("compliance.score"), end: true, render: (row) => <Pill tone={scoreTone(row.average_score)}>{qty(row.average_score)}</Pill> },
              ]}
            />
          </SectionCard>
        </div>
      </QueryBlock>
    </div>
  );
}

/*
 * ==========================================
 * RECIPE COMPLIANCE — /quality/compliance (K4 §8)
 * ==========================================
 */
export function CompliancePage() {
  const { t } = useTranslation("restaurant/quality");

  return (
    <TabbedPage
      title={t("compliance.title")}
      description={t("compliance.description")}
      label={t("compliance.title")}
      tabs={[
        { value: "checks", label: t("compliance.list"), content: <ChecksTab /> },
        { value: "index", label: t("compliance.index"), content: <IndexTab /> },
      ]}
    />
  );
}
