import {
  useState,
} from "react";

import {
  Ban,
  Download,
  Plus,
  Upload,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  formatDate,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  FormField,
  InfoBanner,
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
  CRM,
} from "../crm/crm-common";

import {
  useListUrlState,
} from "../../lib/use-list-url-state";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  pageCount,
} from "../pos/pos-logic";

import {
  exportSuppressions,
  MKT,
  useAddSuppression,
  useImportSuppressions,
  useLiftSuppression,
  useSuppressions,
  type Suppression,
} from "./marketing-common";

import {
  useMktErrorToast,
} from "./marketing-errors";

import {
  useChannelOptions,
} from "./marketing-hooks";

import {
  CHANNELS,
  csvRowCount,
  dayOf,
  EMPTY_SUPPRESSION,
  liftReasonProblem,
  suppressionBody,
  suppressionProblems,
  SUPPRESSION_REASONS,
  SUPPRESSION_STATES,
  SUPPRESSION_TONE,
  SUPPRESSION_TYPES,
  type SuppressionValues,
} from "./marketing-logic";

import {
  CustomerPicker,
  FilterSelect,
} from "./marketing-ui";

const LIMIT = 50;

function AddSheet({
  onClose,
}: {
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/marketing");
  const showError = useMktErrorToast();
  const canFind = useCan(CRM.customerView);
  const add = useAddSuppression();
  const [values, setValues] = useState<SuppressionValues>(EMPTY_SUPPRESSION);
  const [pickedName, setPickedName] = useState("");
  const [tried, setTried] = useState(false);
  const problems = suppressionProblems(values, dayOf(new Date()));
  const shown = (key: keyof SuppressionValues) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);
  const set = <K extends keyof SuppressionValues>(key: K, value: SuppressionValues[K]) => setValues((current) => ({ ...current, [key]: value }));
  const types = SUPPRESSION_TYPES.filter((type) => type !== "customer" || canFind);

  return (
    <FormSheet
      open
      onOpenChange={() => onClose()}
      title={t("suppressions.addTitle")}
      description={t("suppressions.addHint")}
      submitLabel={t("suppressions.add")}
      isSubmitting={add.isPending}
      isDirty={Boolean(values.identifier_value || values.note)}
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          await add.mutateAsync(suppressionBody(values));
          toast.success(t("suppressions.added"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="mkt-sup-type" label={t("suppressions.type")} required>
        <Select
          aria-label={t("suppressions.type")}
          dir={i18n.dir()}
          value={values.identifier_type}
          onValueChange={(value) => setValues((current) => ({ ...current, identifier_type: value as SuppressionValues["identifier_type"], identifier_value: "" }))}
          options={types.map((type) => ({ value: type, label: t(`identifierTypes.${type}`) }))}
        />
      </FormField>
      {values.identifier_type === "customer" ? (
        <FormField id="mkt-sup-customer" label={t("suppressions.customer")} required error={shown("identifier_value")}>
          <CustomerPicker
            id="mkt-sup-customer"
            value={values.identifier_value}
            selectedLabel={pickedName}
            invalid={Boolean(shown("identifier_value"))}
            onPick={(customer) => {
              set("identifier_value", customer?.id ?? "");
              setPickedName(customer?.name ?? "");
            }}
          />
        </FormField>
      ) : (
        <FormField id="mkt-sup-value" label={t(`identifierTypes.${values.identifier_type}`)} required error={shown("identifier_value")}>
          <Input id="mkt-sup-value" dir="ltr" inputMode={values.identifier_type === "phone" ? "tel" : "email"} maxLength={200} value={values.identifier_value} onChange={(event) => set("identifier_value", event.target.value)} />
        </FormField>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="mkt-sup-channel" label={t("suppressions.channel")}>
          <Select
            aria-label={t("suppressions.channel")}
            dir={i18n.dir()}
            value={values.channel}
            onValueChange={(value) => set("channel", value as SuppressionValues["channel"])}
            options={[{ value: "all", label: t("channels.all") }, ...CHANNELS.map((channel) => ({ value: channel, label: t(`channels.${channel}`) }))]}
          />
        </FormField>
        <FormField id="mkt-sup-reason" label={t("suppressions.reason")}>
          <Select
            aria-label={t("suppressions.reason")}
            dir={i18n.dir()}
            value={values.reason}
            onValueChange={(value) => set("reason", value as SuppressionValues["reason"])}
            options={SUPPRESSION_REASONS.map((reason) => ({ value: reason, label: t(`suppressionReasons.${reason}`) }))}
          />
        </FormField>
      </div>
      <FormField id="mkt-sup-expires" label={t("suppressions.expires")} description={t("suppressions.expiresHint")} error={shown("expires_at")}>
        <Input id="mkt-sup-expires" type="date" dir="ltr" value={values.expires_at} onChange={(event) => set("expires_at", event.target.value)} />
      </FormField>
      <FormField id="mkt-sup-note" label={t("suppressions.note")} error={shown("note")}>
        <Textarea id="mkt-sup-note" rows={2} maxLength={300} value={values.note} onChange={(event) => set("note", event.target.value)} />
      </FormField>
    </FormSheet>
  );
}

function ImportSheet({
  onClose,
}: {
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/marketing");
  const showError = useMktErrorToast();
  const importer = useImportSuppressions();
  const [csv, setCsv] = useState("");
  const [source, setSource] = useState("");
  const [tried, setTried] = useState(false);
  const [result, setResult] = useState<{ added: number; rejected: number } | null>(null);
  const count = csvRowCount(csv);
  const sourceProblem = source.trim().length < 3 || source.trim().length > 30 ? "validation.source" : null;
  const csvProblem = count.rows === 0 ? "validation.csvEmpty" : null;

  return (
    <FormSheet
      open
      onOpenChange={() => onClose()}
      title={t("suppressions.importTitle")}
      description={t("suppressions.importHint")}
      submitLabel={result ? t("common.close") : t("suppressions.import")}
      isSubmitting={importer.isPending}
      isDirty={Boolean(csv) && !result}
      size="lg"
      onSubmit={async () => {
        if (result) {
          onClose();

          return;
        }

        setTried(true);

        if (sourceProblem || csvProblem) return;

        try {
          const data = await importer.mutateAsync({ csv, source: source.trim() });
          const added = Number(data?.added ?? 0);
          const rejected = Array.isArray(data?.rejected) ? data.rejected.length : 0;

          setResult({ added, rejected });
          toast.success(t("suppressions.imported", { count: added }));
        } catch (error) {
          showError(error);
        }
      }}
    >
      {result ? (
        <InfoBanner tone={result.rejected ? "warning" : "success"} title={t("suppressions.imported", { count: result.added })} description={result.rejected ? t("suppressions.rejected", { count: result.rejected }) : undefined} />
      ) : (
        <>
          <FormField id="mkt-import-source" label={t("suppressions.importSource")} description={t("suppressions.importSourceHint")} required error={tried && sourceProblem ? t(sourceProblem) : undefined}>
            <Input id="mkt-import-source" maxLength={30} value={source} onChange={(event) => setSource(event.target.value)} />
          </FormField>
          <FormField id="mkt-import-csv" label={t("suppressions.csv")} description={t("suppressions.csvHint")} required error={tried && csvProblem ? t(csvProblem) : undefined}>
            <Textarea id="mkt-import-csv" dir="ltr" rows={10} className="font-mono" placeholder={"identifier_type,identifier_value,channel,reason,note\nphone,+962790000000,sms,manual,"} value={csv} onChange={(event) => setCsv(event.target.value)} />
          </FormField>
          <p className="type-caption text-fg-secondary">{t("suppressions.rowsFound", { count: count.rows })}</p>
        </>
      )}
    </FormSheet>
  );
}

function LiftSheet({
  row,
  onClose,
}: {
  row: Suppression;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/marketing");
  const showError = useMktErrorToast();
  const lift = useLiftSuppression();
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(false);
  const problem = liftReasonProblem(reason);

  return (
    <FormSheet
      open
      onOpenChange={() => onClose()}
      title={t("suppressions.liftTitle")}
      description={t("suppressions.liftHint")}
      submitLabel={t("suppressions.lift")}
      submitVariant="destructive"
      isSubmitting={lift.isPending}
      isDirty={Boolean(reason)}
      onSubmit={async () => {
        setTried(true);

        if (problem) return;

        try {
          await lift.mutateAsync({ id: row.id, reason: reason.trim() });
          toast.success(t("suppressions.lifted"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="mkt-lift-reason" label={t("common.reason")} required error={tried && problem ? t(problem) : undefined}>
        <Textarea id="mkt-lift-reason" rows={3} maxLength={300} value={reason} onChange={(event) => setReason(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}

/*
 * ==========================================
 * DO-NOT-CONTACT — /marketing/suppressions (MKT §5)
 * ==========================================
 *
 * A blocked phone, e-mail or customer gets no
 * marketing message. Lifting keeps the row (with
 * the reason). STOP replies land here by
 * themselves.
 */
export function SuppressionsPage() {
  const { t } = useTranslation("restaurant/marketing");
  const language = i18n.resolvedLanguage ?? "en";
  const showError = useMktErrorToast();
  const canManage = useCan(MKT.suppressionManage);
  const canRemove = useCan(MKT.suppressionRemove);
  const list = useListUrlState(["channel", "reason", "state"]);
  const channelOptions = useChannelOptions();
  const filters = { channel: list.filters.channel, reason: list.filters.reason, state: list.filters.state, q: list.search.trim() || undefined };
  const query = useSuppressions({ ...filters, page: list.page, limit: LIMIT });
  const rows = query.data?.items ?? [];
  const [sheet, setSheet] = useState<"add" | "import" | Suppression | null>(null);
  const [exporting, setExporting] = useState(false);

  return (
    <>
      <ListPageTemplate
        title={t("suppressions.title")}
        description={t("suppressions.description")}
        total={query.data?.total}
        primaryAction={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              disabled={exporting}
              onClick={() => {
                setExporting(true);
                void exportSuppressions(filters)
                  .catch(showError)
                  .finally(() => setExporting(false));
              }}
            >
              <Download aria-hidden="true" className="size-4" />
              {exporting ? t("common.working") : t("suppressions.export")}
            </Button>
            {canManage && (
              <>
                <Button variant="outline" onClick={() => setSheet("import")}>
                  <Upload aria-hidden="true" className="size-4" />
                  {t("suppressions.import")}
                </Button>
                <Button onClick={() => setSheet("add")}>
                  <Plus aria-hidden="true" className="size-4" />
                  {t("suppressions.add")}
                </Button>
              </>
            )}
          </div>
        }
        search={{ value: list.search, onChange: list.setSearch, placeholder: t("suppressions.search") }}
        filters={
          <div className="flex w-full flex-col gap-2 sm:flex-row">
            <FilterSelect label={t("suppressions.channel")} value={list.filters.channel ?? ""} onChange={(value) => list.setFilter("channel", value || null)} options={[{ value: "all", label: t("channels.allOnly") }, ...channelOptions]} allLabel={t("common.allChannels")} />
            <FilterSelect label={t("suppressions.reason")} value={list.filters.reason ?? ""} onChange={(value) => list.setFilter("reason", value || null)} options={SUPPRESSION_REASONS.map((reason) => ({ value: reason, label: t(`suppressionReasons.${reason}`) }))} allLabel={t("common.allReasons")} />
            <FilterSelect label={t("suppressions.state")} value={list.filters.state ?? ""} onChange={(value) => list.setFilter("state", value || null)} options={SUPPRESSION_STATES.map((state) => ({ value: state, label: t(`suppressionStates.${state}`) }))} allLabel={t("common.allStates")} />
          </div>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isFiltered={Boolean(list.search || list.filters.channel || list.filters.reason || list.filters.state)}
        onClearFilters={list.clearAll}
        isEmpty={rows.length === 0}
        empty={{ icon: <Ban aria-hidden="true" className="size-6" />, title: t("suppressions.empty"), description: t("suppressions.emptyHint") }}
        pagination={query.data ? { page: list.page, pageCount: pageCount(query.data.total, LIMIT), onPageChange: list.setPage } : undefined}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("suppressions.who")}</TableHead>
                <TableHead>{t("suppressions.channel")}</TableHead>
                <TableHead>{t("suppressions.reason")}</TableHead>
                <TableHead>{t("suppressions.state")}</TableHead>
                <TableHead>{t("suppressions.since")}</TableHead>
                <TableHead>{t("suppressions.expires")}</TableHead>
                {canRemove && <TableHead className="text-end">{t("common.actions")}</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const state = row.state ?? (row.lifted_at ? "lifted" : "active");

                return (
                  <TableRow key={row.id}>
                    <TableCell>
                      {row.identifier_type === "customer" ? <bdi>{row.customer_name || t("suppressions.aCustomer")}</bdi> : <bdi dir="ltr" className="tabular-nums">{row.identifier_value}</bdi>}
                      <span className="block type-caption text-fg-secondary">{t(`identifierTypes.${row.identifier_type}`)}</span>
                      {row.note && <span className="block max-w-xs truncate type-caption text-fg-secondary">{row.note}</span>}
                    </TableCell>
                    <TableCell>{t(row.channel === "all" ? "channels.allOnly" : `channels.${row.channel}`)}</TableCell>
                    <TableCell>{t(`suppressionReasons.${row.reason}`)}</TableCell>
                    <TableCell>
                      <Badge variant={SUPPRESSION_TONE[state] ?? "neutral"}>{t(`suppressionStates.${state}`)}</Badge>
                      {row.lift_reason && <span className="block max-w-xs truncate type-caption text-fg-secondary">{row.lift_reason}</span>}
                    </TableCell>
                    <TableCell>{formatDate(row.created_at, language)}</TableCell>
                    <TableCell>{row.expires_at ? formatDate(row.expires_at, language) : t("suppressions.noExpiry")}</TableCell>
                    {canRemove && (
                      <TableCell className="text-end">
                        {state === "active" && (
                          <Button size="sm" variant="outline" onClick={() => setSheet(row)}>
                            {t("suppressions.lift")}
                          </Button>
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {sheet === "add" && <AddSheet onClose={() => setSheet(null)} />}
      {sheet === "import" && <ImportSheet onClose={() => setSheet(null)} />}
      {sheet && typeof sheet === "object" && <LiftSheet row={sheet} onClose={() => setSheet(null)} />}
    </>
  );
}
