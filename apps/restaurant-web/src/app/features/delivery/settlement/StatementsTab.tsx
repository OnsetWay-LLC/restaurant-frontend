import {
  useState,
} from "react";

import {
  Eye,
  FileSpreadsheet,
  FileUp,
  GitCompareArrows,
  LayoutTemplate,
  PenLine,
  Plus,
  XCircle,
} from "lucide-react";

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
  FileDropzone,
  FormField,
  Input,
  RowActionsMenu,
  Select,
  Sheet,
  SheetBody,
  SheetContent,
  StatusBadge,
  Switch,
  toast,
  type RowActionItem,
  type StatusBadgeStatus,
} from "@onsetway/ui";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  useMoney,
} from "../../../lib/money";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  Pager,
} from "../../../templates/Pager";

import {
  DLV_OPS,
} from "../delivery-permissions";

import {
  useDlvRead,
  useDlvSend,
} from "./settlement.api";

import {
  TEMPLATE_FIELDS,
  amountOk,
  canReconcileStatement,
  canVoidStatement,
  columnMapBody,
  csvTooLarge,
  listOf,
  mapStatement,
  mapStatementLine,
  mapTemplate,
  reportOf,
  totalOf,
  type Statement,
} from "./settlement-logic";

import {
  BranchSelect,
  Loaded,
  Period,
  ProviderSelect,
  ReasonDialog,
  Totals,
} from "./settlement-ui";

/*
 * ==========================================
 * PLATFORM STATEMENTS (D1 §6)
 * ==========================================
 *
 * The platform's statement for a period:
 * imported from its CSV (sent as text, 1 MB
 * at most) with a column template, or typed
 * in. Reconcile compares it with our orders;
 * void cancels it (never deleted).
 */
const PAGE_SIZE = 20;

const STATUS_TONE: Record<string, StatusBadgeStatus> = {
  imported: "pending",
  draft: "pending",
  reconciling: "info",
  reconciled: "success",
  void: "inactive",
  voided: "inactive",
};

type Dialog = { kind: "import" } | { kind: "manual" } | { kind: "templates" } | { kind: "view"; statement: Statement } | { kind: "void"; statement: Statement };

export function StatementsTab() {
  const { t } = useTranslation("restaurant/delivery");
  const money = useMoney();
  const canImport = useCan(DLV_OPS.statementImport);
  const canRecon = useCan(DLV_OPS.reconManage);
  const [providerId, setProviderId] = useState("");
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const query = useDlvRead("statements", { provider_id: providerId, page, limit: PAGE_SIZE }, { paged: true });
  const send = useDlvSend();
  const errorToast = useErrorToast();
  const rows = listOf(query.data).map(mapStatement);
  const pageCount = Math.max(1, Math.ceil(totalOf(query.data, rows.length) / PAGE_SIZE));
  const statusLabel = (value: string) => t(`settlement.statements.status.${value}`, { defaultValue: t("settlement.otherStatus") });

  const menu = (statement: Statement): RowActionItem[] => [
    { id: "view", label: t("settlement.statements.view"), icon: <Eye />, onSelect: () => setDialog({ kind: "view", statement }) },
    ...(canRecon && canReconcileStatement(statement)
      ? [{
          id: "reconcile",
          label: t("settlement.statements.reconcile"),
          icon: <GitCompareArrows />,
          onSelect: () => {
            send
              .mutateAsync({ path: `statements/${statement.id}/actions/reconcile` })
              .then(() => toast.success(t("settlement.statements.reconciled")))
              .catch(errorToast);
          },
        }]
      : []),
    ...(canImport && canVoidStatement(statement)
      ? [{ id: "void", label: t("settlement.statements.void"), icon: <XCircle />, destructive: true, separatorBefore: true, onSelect: () => setDialog({ kind: "void", statement }) }]
      : []),
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <ProviderSelect id="st-provider" value={providerId} allowAll onChange={(value) => { setProviderId(value); setPage(1); }} />
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setDialog({ kind: "templates" })}><LayoutTemplate className="size-4" />{t("settlement.templates.open")}</Button>
          {canImport && <Button variant="outline" onClick={() => setDialog({ kind: "manual" })}><PenLine className="size-4" />{t("settlement.statements.manual")}</Button>}
          {canImport && <Button onClick={() => setDialog({ kind: "import" })}><FileUp className="size-4" />{t("settlement.statements.import")}</Button>}
        </div>
      </div>

      <Loaded query={query} isEmpty={rows.length === 0} empty={{ icon: <FileSpreadsheet className="size-6" />, title: t("settlement.statements.empty"), description: t("settlement.statements.emptyHint") }}>
        <ul className={`divide-y divide-border rounded-card border border-border bg-surface ${query.isPlaceholderData ? "opacity-60" : ""}`}>
          {rows.map((statement) => (
            <li key={statement.id} className="flex items-start justify-between gap-3 px-4 py-3">
              <div className="min-w-0 space-y-1">
                <p className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-fg">{statement.providerName ?? "—"}</span>
                  {statement.number && <bdi dir="ltr" className="font-mono type-caption text-fg-muted">{statement.number}</bdi>}
                  <StatusBadge status={STATUS_TONE[statement.status] ?? "inactive"}>{statusLabel(statement.status)}</StatusBadge>
                </p>
                <p className="type-caption text-fg-muted">
                  {statement.branchName && <>{statement.branchName} · </>}
                  <Period from={statement.periodFrom} to={statement.periodTo} />
                  {statement.linesCount !== null && <> · {t("settlement.statements.lines", { count: statement.linesCount })}</>}
                </p>
                <p className="type-caption text-fg-secondary">
                  {t("settlement.statements.payout")}: <bdi className="font-medium text-fg">{money.format(statement.computedPayout)}</bdi>
                  {statement.declaredPayout && <> · {t("settlement.statements.declared")}: <bdi>{money.format(statement.declaredPayout)}</bdi></>}
                </p>
              </div>
              <RowActionsMenu label={t("settlement.statements.actionsFor", { name: statement.providerName ?? "" })} dir={i18n.dir()} items={menu(statement)} />
            </li>
          ))}
        </ul>
      </Loaded>
      <Pager page={Math.min(page, pageCount)} pageCount={pageCount} onPageChange={setPage} />

      {dialog?.kind === "import" && <ImportSheet onClose={() => setDialog(null)} />}
      {dialog?.kind === "manual" && <ManualSheet onClose={() => setDialog(null)} />}
      {dialog?.kind === "templates" && <TemplatesSheet canManage={canImport} onClose={() => setDialog(null)} />}
      {dialog?.kind === "view" && <StatementSheet statement={dialog.statement} onClose={() => setDialog(null)} />}
      {dialog?.kind === "void" && (
        <ReasonDialog
          title={t("settlement.statements.voidTitle")}
          description={t("settlement.statements.voidHint")}
          confirmLabel={t("settlement.statements.void")}
          destructive
          doneLabel={t("settlement.statements.voided")}
          onClose={() => setDialog(null)}
          onConfirm={(reason) => send.mutateAsync({ path: `statements/${dialog.statement.id}/actions/void`, body: { reason } })}
        />
      )}
    </div>
  );
}

function PeriodFields({
  from,
  to,
  onChange,
}: {
  from: string;
  to: string;
  onChange: (from: string, to: string) => void;
}) {
  const { t } = useTranslation("restaurant/delivery");

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <FormField id="st-from" label={t("settlement.fields.period_from")} required>
        <Input id="st-from" type="date" dir="ltr" value={from} onChange={(event) => onChange(event.target.value, to)} />
      </FormField>
      <FormField id="st-to" label={t("settlement.fields.period_to")} required error={from && to && to < from ? t("settlement.periodInvalid") : undefined}>
        <Input id="st-to" type="date" dir="ltr" value={to} onChange={(event) => onChange(from, event.target.value)} />
      </FormField>
    </div>
  );
}

function ImportSheet({
  onClose,
}: {
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/delivery");
  const send = useDlvSend();
  const errorToast = useErrorToast();
  const [providerId, setProviderId] = useState("");
  const [branchId, setBranchId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [declared, setDeclared] = useState("");
  const [templateId, setTemplateId] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [csv, setCsv] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const templates = useDlvRead(providerId ? "statement-templates" : null, { provider_id: providerId });
  const templateRows = listOf(templates.data).map(mapTemplate).filter((row) => !row.providerId || row.providerId === providerId);
  const ok = providerId && branchId && from && to && to >= from && csv && (!declared.trim() || amountOk(declared));

  return (
    <FormSheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={t("settlement.statements.importTitle")}
      description={t("settlement.statements.importHint")}
      submitLabel={t("settlement.statements.import")}
      isSubmitting={send.isPending}
      isDirty={Boolean(providerId || file)}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (!ok) return;

        try {
          await send.mutateAsync({
            path: "statements/import",
            body: {
              provider_id: providerId,
              branch_id: branchId,
              period_from: from,
              period_to: to,
              csv_text: csv,
              ...(declared.trim() ? { declared_payout: declared.trim() } : {}),
              ...(templateId ? { template_id: templateId } : {}),
            },
          });
          toast.success(t("settlement.statements.imported"));
          onClose();
        } catch (error) {
          errorToast(error);
        }
      }}
    >
      <ProviderSelect id="st-import-provider" value={providerId} className="" onChange={(value) => { setProviderId(value); setTemplateId(""); }} />
      <BranchSelect id="st-import-branch" value={branchId} onChange={setBranchId} />
      <PeriodFields from={from} to={to} onChange={(nextFrom, nextTo) => { setFrom(nextFrom); setTo(nextTo); }} />
      <FormField id="st-import-template" label={t("settlement.templates.pick")} description={t("settlement.templates.pickHint")}>
        <Select
          aria-label={t("settlement.templates.pick")}
          dir={i18n.dir()}
          value={templateId || "default"}
          disabled={!providerId}
          onValueChange={(value) => setTemplateId(value === "default" ? "" : value)}
          options={[{ value: "default", label: t("settlement.templates.useDefault") }, ...templateRows.map((row) => ({ value: row.id, label: row.name }))]}
        />
      </FormField>
      <FormField id="st-import-declared" label={t("settlement.fields.declared_payout")} description={t("settlement.statements.declaredHint")} error={declared.trim() && !amountOk(declared) ? t("settlement.amountInvalid") : undefined}>
        <Input id="st-import-declared" dir="ltr" inputMode="decimal" value={declared} onChange={(event) => setDeclared(event.target.value)} />
      </FormField>
      <FileDropzone
        id="st-import-file"
        file={file}
        accept=".csv,text/csv"
        title={t("settlement.statements.file")}
        hint={t("settlement.statements.fileHint")}
        removeLabel={t("settlement.statements.removeFile")}
        locale={i18n.resolvedLanguage ?? "en"}
        error={fileError ?? (tried && !csv ? t("settlement.statements.fileRequired") : undefined)}
        onFileChange={(next) => {
          setFile(next);
          setCsv(null);
          setFileError(null);

          if (!next) return;

          void next.text().then((text) => {
            if (csvTooLarge(text)) {
              setFileError(t("settlement.statements.fileTooLarge"));

              return;
            }

            setCsv(text);
          });
        }}
      />
    </FormSheet>
  );
}

function ManualSheet({
  onClose,
}: {
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/delivery");
  const send = useDlvSend();
  const errorToast = useErrorToast();
  const [providerId, setProviderId] = useState("");
  const [branchId, setBranchId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [declared, setDeclared] = useState("");
  const [tried, setTried] = useState(false);
  const ok = providerId && branchId && from && to && to >= from && amountOk(declared);

  return (
    <FormSheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={t("settlement.statements.manualTitle")}
      description={t("settlement.statements.manualHint")}
      submitLabel={t("common.save")}
      isSubmitting={send.isPending}
      isDirty={Boolean(providerId || declared)}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (!ok) return;

        try {
          await send.mutateAsync({ path: "statements/manual", body: { provider_id: providerId, branch_id: branchId, period_from: from, period_to: to, declared_payout: declared.trim() } });
          toast.success(t("settlement.statements.saved"));
          onClose();
        } catch (error) {
          errorToast(error);
        }
      }}
    >
      <ProviderSelect id="st-manual-provider" value={providerId} className="" onChange={setProviderId} />
      <BranchSelect id="st-manual-branch" value={branchId} onChange={setBranchId} />
      <PeriodFields from={from} to={to} onChange={(nextFrom, nextTo) => { setFrom(nextFrom); setTo(nextTo); }} />
      <FormField id="st-manual-declared" label={t("settlement.fields.declared_payout")} required error={tried && !amountOk(declared) ? t("settlement.amountInvalid") : undefined}>
        <Input id="st-manual-declared" dir="ltr" inputMode="decimal" value={declared} onChange={(event) => setDeclared(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}

function StatementSheet({
  statement,
  onClose,
}: {
  statement: Statement;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/delivery");
  const money = useMoney();
  const lines = useDlvRead(`statements/${statement.id}/lines`, { limit: 200 });
  const summary = useDlvRead(`statements/${statement.id}/summary`);
  const rows = listOf(lines.data).map(mapStatementLine);

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent size="lg" title={t("settlement.statements.viewTitle", { name: statement.providerName ?? "" })} description={<Period from={statement.periodFrom} to={statement.periodTo} />} closeLabel={t("common.close")}>
        <SheetBody>
          <div className="space-y-5">
            <section className="space-y-2">
              <h3 className="type-title-sm text-fg">{t("settlement.statements.summary")}</h3>
              <Loaded query={summary} isEmpty={false} empty={{ title: "" }}>
                <Totals pairs={reportOf(summary.data).totals} />
              </Loaded>
            </section>
            <section className="space-y-2">
              <h3 className="type-title-sm text-fg">{t("settlement.statements.linesTitle")}</h3>
              <Loaded query={lines} isEmpty={rows.length === 0} empty={{ title: t("settlement.statements.noLines") }}>
                <ul className="divide-y divide-border rounded-card border border-border">
                  {rows.map((line) => (
                    <li key={line.key} className="flex items-start justify-between gap-3 px-3 py-2 type-body-sm">
                      <div className="min-w-0">
                        <bdi dir="ltr" className="font-mono text-fg">{line.orderRef ?? "—"}</bdi>
                        {line.status && <Badge variant="neutral" className="ms-2">{t(`settlement.lineStatus.${line.status}`, { defaultValue: t("settlement.otherStatus") })}</Badge>}
                        <p className="type-caption text-fg-muted">
                          {t("settlement.fields.commission_amount")}: <bdi>{money.format(line.commission)}</bdi> · {t("settlement.fields.commission_tax")}: <bdi>{money.format(line.tax)}</bdi>
                        </p>
                      </div>
                      <div className="text-end">
                        <p className="font-medium text-fg"><bdi>{money.format(line.net)}</bdi></p>
                        <p className="type-caption text-fg-muted"><bdi>{money.format(line.gross)}</bdi></p>
                      </div>
                    </li>
                  ))}
                </ul>
              </Loaded>
            </section>
          </div>
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}

function TemplatesSheet({
  canManage,
  onClose,
}: {
  canManage: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/delivery");
  const label = (key: string) => t(`settlement.fields.${key}`);
  const query = useDlvRead("statement-templates");
  const send = useDlvSend();
  const errorToast = useErrorToast();
  const rows = listOf(query.data).map(mapTemplate);
  const [adding, setAdding] = useState(false);
  const [providerId, setProviderId] = useState("");
  const [name, setName] = useState("");
  const [isDefault, setIsDefault] = useState(false);
  const [map, setMap] = useState<Record<string, string>>({});
  const mapBody = columnMapBody(map);
  const ok = providerId && name.trim() && mapBody.provider_order_id && mapBody.net_amount;

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent size="lg" title={t("settlement.templates.title")} description={t("settlement.templates.hint")} closeLabel={t("common.close")}>
        <SheetBody>
          <div className="space-y-5">
            <Loaded query={query} isEmpty={rows.length === 0} empty={{ title: t("settlement.templates.empty") }}>
              <ul className="divide-y divide-border rounded-card border border-border">
                {rows.map((row) => (
                  <li key={row.id} className="space-y-1 px-4 py-3">
                    <p className="flex flex-wrap items-center gap-2 font-medium text-fg">
                      {row.name}
                      {row.isDefault && <Badge variant="success">{t("settlement.templates.default")}</Badge>}
                    </p>
                    <p className="type-caption text-fg-muted">{row.providerName ?? "—"}</p>
                    <p className="type-caption text-fg-secondary">
                      {Object.entries(row.columnMap).map(([field, column]) => `${t(`settlement.fields.${field}`, { defaultValue: field })} ← «${column}»`).join(" · ")}
                    </p>
                  </li>
                ))}
              </ul>
            </Loaded>

            {canManage && !adding && (
              <Button variant="outline" onClick={() => setAdding(true)}><Plus className="size-4" />{t("settlement.templates.add")}</Button>
            )}
            {canManage && adding && (
              <form
                className="space-y-4 rounded-card border border-border p-4"
                onSubmit={(event) => {
                  event.preventDefault();

                  if (!ok) return;

                  send
                    .mutateAsync({ path: "statement-templates", body: { provider_id: providerId, name: name.trim(), column_map: mapBody, is_default: isDefault } })
                    .then(() => {
                      toast.success(t("settlement.templates.saved"));
                      setAdding(false);
                      setName("");
                      setMap({});
                    })
                    .catch(errorToast);
                }}
              >
                <ProviderSelect id="tpl-provider" value={providerId} className="" onChange={setProviderId} />
                <FormField id="tpl-name" label={t("settlement.templates.name")} required>
                  <Input id="tpl-name" maxLength={100} value={name} onChange={(event) => setName(event.target.value)} />
                </FormField>
                <p className="type-caption text-fg-muted">{t("settlement.templates.mapHint")}</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {TEMPLATE_FIELDS.map((field) => (
                    <FormField key={field} id={`tpl-${field}`} label={label(field)} required={field === "provider_order_id" || field === "net_amount"}>
                      <Input id={`tpl-${field}`} maxLength={100} value={map[field] ?? ""} onChange={(event) => setMap({ ...map, [field]: event.target.value })} />
                    </FormField>
                  ))}
                </div>
                <label className="flex items-center gap-2 type-body-sm text-fg">
                  <Switch checked={isDefault} onCheckedChange={setIsDefault} />
                  {t("settlement.templates.makeDefault")}
                </label>
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="ghost" onClick={() => setAdding(false)}>{t("common.cancel")}</Button>
                  <Button type="submit" disabled={!ok || send.isPending}>{send.isPending ? t("common.saving") : t("common.save")}</Button>
                </div>
              </form>
            )}
          </div>
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}
