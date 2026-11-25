import {
  useMemo,
  useState,
} from "react";

import {
  AlertTriangle,
  Plus,
  Scale,
  Trash2,
  UserX,
} from "lucide-react";

import {
  useSearchParams,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  QueryErrorState,
  describePermission,
  useErrorToast,
} from "@onsetway/app-kit";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  Combobox,
  ConfirmDialog,
  EmptyState,
  FormField,
  IconButton,
  InfoBanner,
  Input,
  PageHeader,
  SegmentedControl,
  Select,
  Skeleton,
  StatusBadge,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  createIdempotencyKey,
} from "../../../lib/idempotency";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  Pager,
} from "../../../templates/Pager";

import {
  useUsersList,
  usePermissionCatalog,
} from "../users/users.queries";

import {
  useActionText,
} from "../audit/use-action-text";

import {
  EMPTY_SOD,
  GOV,
  documentOfAction,
  labelIn,
  sodRuleBroken,
  sodRuleDescription,
  sodRuleName,
  SOD_MODES,
  SOD_TYPES,
  sodBody,
  sodCodeFromName,
  sodProblems,
  type SodMode,
  type SodRule,
  type SodType,
  type SodValues,
} from "./governance-logic";

import {
  useCreateSodRule,
  useDeleteSodRule,
  useSodActions,
  useSodConflicts,
  useSodRules,
  useSodViolations,
  useUpdateSodRule,
} from "./governance.queries";

/*
 * ==========================================
 * SEPARATION OF DUTIES — /security/sod
 * ==========================================
 *
 * W5 §3.2: rules that stop one person from
 * holding two conflicting permissions, or
 * doing both steps on the same document;
 * blocked / warned attempts; and who holds a
 * conflicting pair right now.
 */
const PAGE_SIZE = 25;

const ALL = "__all__";

function PermissionPicker({ id, value, onChange, invalid }: { id: string; value: string; onChange: (code: string) => void; invalid?: boolean }) {
  const { t } = useTranslation("restaurant/security");
  const catalog = usePermissionCatalog(true);
  const options = useMemo(() => (catalog.data ?? []).map((item) => ({ value: item.code, label: describePermission(item.code) })), [catalog.data]);

  return (
    <Combobox
      id={id}
      aria-label={t("sod.permission")}
      value={value}
      isInvalid={invalid}
      selectedLabel={value ? describePermission(value) : undefined}
      placeholder={t("sod.choosePermission")}
      emptyLabel={t("sod.noPermissions")}
      isLoading={catalog.isPending}
      onValueChange={onChange}
      options={options}
    />
  );
}

/*
 * Same-document steps from the catalog:
 * document → first step → second step, by
 * name (the request path is never shown).
 */
function StepPickers({ values, set, error }: { values: SodValues; set: (patch: Partial<SodValues>) => void; error: (key: keyof SodValues) => string | undefined }) {
  const { t } = useTranslation("restaurant/security");
  const language = i18n.resolvedLanguage ?? "en";
  const catalog = useSodActions();
  const documents = catalog.data ?? [];
  const [documentKey, setDocumentKey] = useState(() => documentOfAction(documents, values.actionA)?.document.key ?? "");
  const document = documents.find((doc) => doc.key === documentKey);
  const stepName = (action: string) => {
    const step = document?.actions.find((item) => item.action === action);

    return step ? (labelIn(step, language) ?? action) : "";
  };

  if (catalog.isPending) return <Skeleton className="h-32 w-full" />;

  if (documents.length === 0) {
    return <InfoBanner tone="warning" title={t("sod.catalogMissing")} description={t("sod.catalogMissingHint")} />;
  }

  return (
    <div className="grid gap-4">
      <FormField id="sod-document" label={t("sod.document")} required error={!documentKey ? error("actionA") : undefined}>
        <Select
          aria-label={t("sod.document")}
          dir={i18n.dir()}
          value={documentKey}
          placeholder={t("sod.chooseDocument")}
          onValueChange={(key) => {
            setDocumentKey(key);
            set({ actionA: "", actionB: "" });
          }}
          options={documents.map((doc) => ({ value: doc.key, label: labelIn(doc, language) ?? doc.key }))}
        />
      </FormField>
      {document && (
        <>
          <FormField id="sod-action-a" label={t("sod.actionA")} required error={error("actionA")}>
            <Select
              aria-label={t("sod.actionA")}
              dir={i18n.dir()}
              value={values.actionA}
              placeholder={t("sod.chooseAction")}
              onValueChange={(action) => set({ actionA: action, actionB: values.actionB === action ? "" : values.actionB })}
              options={document.actions.map((item) => ({ value: item.action, label: labelIn(item, language) ?? item.action }))}
            />
          </FormField>
          <FormField id="sod-action-b" label={t("sod.actionB")} required error={error("actionB")}>
            <Select
              aria-label={t("sod.actionB")}
              dir={i18n.dir()}
              value={values.actionB}
              placeholder={t("sod.chooseAction")}
              onValueChange={(action) => set({ actionB: action })}
              options={document.actions.filter((item) => item.action !== values.actionA).map((item) => ({ value: item.action, label: labelIn(item, language) ?? item.action }))}
            />
          </FormField>
          {values.actionA && values.actionB && (
            <InfoBanner
              tone="info"
              title={t("sod.previewTitle")}
              description={t("sod.previewSame", { a: stepName(values.actionA), b: stepName(values.actionB), document: labelIn(document, language) ?? document.key })}
            />
          )}
        </>
      )}
    </div>
  );
}

function AddSodSheet({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation("restaurant/security");
  const create = useCreateSodRule();
  const showError = useErrorToast();
  const [values, setValues] = useState<SodValues>(EMPTY_SOD);
  const [tried, setTried] = useState(false);
  const problems = sodProblems(values);
  const error = (key: keyof SodValues) => (tried && problems[key] ? t(problems[key] as string) : undefined);
  const set = (patch: Partial<SodValues>) => setValues((current) => ({ ...current, ...patch }));

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("sod.addTitle")}
      description={t("sod.addHint")}
      submitLabel={t("sod.add")}
      isSubmitting={create.isPending}
      isDirty={JSON.stringify(values) !== JSON.stringify(EMPTY_SOD)}
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          await create.mutateAsync(sodBody(values, sodCodeFromName(values.name, createIdempotencyKey().slice(0, 6))));
          toast.success(t("sod.added"));
          onClose();
        } catch (failure) {
          showError(failure);
        }
      }}
    >
      <div className="space-y-4">
        <FormField id="sod-name" label={t("sod.name")} required error={error("name")}>
          <Input id="sod-name" maxLength={150} value={values.name} onChange={(event) => set({ name: event.target.value })} />
        </FormField>
        <FormField id="sod-description" label={t("sod.descriptionLabel")}>
          <Textarea id="sod-description" rows={2} maxLength={500} value={values.description} onChange={(event) => set({ description: event.target.value })} />
        </FormField>
        <FormField id="sod-type" label={t("sod.type")} description={t(`sod.typeHint.${values.ruleType}`)}>
          <SegmentedControl aria-label={t("sod.type")} value={values.ruleType} onValueChange={(value) => set({ ruleType: value as SodType })} options={SOD_TYPES.map((value) => ({ value, label: t(`sod.types.${value}`) }))} />
        </FormField>
        {values.ruleType === "permission_pair" ? (
          <div className="grid gap-4">
            <FormField id="sod-perm-a" label={t("sod.permissionA")} required error={error("permissionA")}>
              <PermissionPicker id="sod-perm-a" value={values.permissionA} invalid={Boolean(error("permissionA"))} onChange={(code) => set({ permissionA: code })} />
            </FormField>
            <FormField id="sod-perm-b" label={t("sod.permissionB")} required error={error("permissionB")}>
              <PermissionPicker id="sod-perm-b" value={values.permissionB} invalid={Boolean(error("permissionB"))} onChange={(code) => set({ permissionB: code })} />
            </FormField>
          </div>
        ) : (
          <StepPickers values={values} set={set} error={error} />
        )}
        <FormField id="sod-mode" label={t("sod.mode")} description={t(`sod.modeHint.${values.mode}`)}>
          <SegmentedControl aria-label={t("sod.mode")} value={values.mode} onValueChange={(value) => set({ mode: value as SodMode })} options={SOD_MODES.map((value) => ({ value, label: t(`sod.modes.${value}`) }))} />
        </FormField>
      </div>
    </FormSheet>
  );
}

function RuleWhat({ rule }: { rule: SodRule }) {
  const { t } = useTranslation("restaurant/security");
  const language = i18n.resolvedLanguage ?? "en";
  const documents = useSodActions(rule.rule_type === "same_document").data ?? [];

  if (rule.rule_type === "permission_pair") {
    return (
      <span>
        {t("sod.pairText", { a: rule.permission_a ? describePermission(rule.permission_a) : "—", b: rule.permission_b ? describePermission(rule.permission_b) : "—" })}
      </span>
    );
  }

  const found = documentOfAction(documents, rule.action_a);
  const second = documentOfAction(documents, rule.action_b);

  if (!found || !second) return <span>{t("sod.sameDocumentText")}</span>;

  return (
    <span>
      {t("sod.sameDocumentSteps", {
        document: labelIn(found.document, language) ?? found.document.key,
        a: labelIn(found.action, language) ?? found.action.action,
        b: labelIn(second.action, language) ?? second.action.action,
      })}
    </span>
  );
}

function RulesTab() {
  const { t } = useTranslation("restaurant/security");
  const canConfigure = useCan(GOV.sodConfigure);
  const rules = useSodRules();
  const update = useUpdateSodRule();
  const remove = useDeleteSodRule();
  const showError = useErrorToast();
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<SodRule | null>(null);
  const rows = rules.data ?? [];
  const language = i18n.resolvedLanguage ?? "en";
  const broken = rows.filter((rule) => sodRuleBroken(rule) !== null);

  if (rules.isPending) return <Skeleton className="h-40 w-full" />;
  if (rules.isError) return <QueryErrorState error={rules.error} onRetry={() => void rules.refetch()} />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="type-body-sm text-fg-secondary">{t("sod.rulesHint")}</p>
        {canConfigure && (
          <Button onClick={() => setAdding(true)}>
            <Plus aria-hidden="true" className="size-4" />
            {t("sod.add")}
          </Button>
        )}
      </div>
      {broken.length > 0 && <InfoBanner tone="danger" icon={<AlertTriangle />} title={t("sod.brokenTitle", { count: broken.length })} description={t("sod.brokenHint")} />}
      {rows.length === 0 ? (
        <EmptyState icon={<Scale aria-hidden="true" className="size-6" />} title={t("sod.empty")} />
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {rows.map((rule) => (
            <li key={rule.id} className={`space-y-3 rounded-card border bg-surface p-4 ${sodRuleBroken(rule) ? "border-danger" : "border-border"}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <p className="font-semibold text-fg"><bdi>{sodRuleName(rule, language)}</bdi></p>
                  {sodRuleDescription(rule, language) && <p className="type-caption text-fg-secondary">{sodRuleDescription(rule, language)}</p>}
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <StatusBadge status={rule.is_active ? "active" : "inactive"}>{rule.is_active ? t("sod.active") : t("sod.inactive")}</StatusBadge>
                  {sodRuleBroken(rule) && (
                    <StatusBadge status="error">
                      <AlertTriangle aria-hidden="true" className="size-3" />
                      {t("sod.brokenBadge")}
                    </StatusBadge>
                  )}
                </div>
              </div>
              {sodRuleBroken(rule) && <p className="type-caption text-danger">{t(sodRuleBroken(rule) === "actions" ? "sod.brokenActions" : "sod.brokenPermissions")}</p>}
              <p className="type-body-sm text-fg"><RuleWhat rule={rule} /></p>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="w-36">
                  {canConfigure ? (
                    <Select
                      aria-label={t("sod.modeFor", { name: sodRuleName(rule, language) })}
                      dir={i18n.dir()}
                      value={rule.mode}
                      disabled={update.isPending}
                      onValueChange={(value) => {
                        void update.mutateAsync({ id: rule.id, body: { mode: value as SodMode } }).then(() => toast.success(t("sod.saved"))).catch(showError);
                      }}
                      options={SOD_MODES.map((value) => ({ value, label: t(`sod.modes.${value}`) }))}
                    />
                  ) : (
                    <span className="type-body-sm">{t(`sod.modes.${rule.mode}`)}</span>
                  )}
                </div>
                {canConfigure && (
                  <div className="flex items-center gap-2">
                    <label className="flex items-center gap-2 type-body-sm text-fg">
                      {t("sod.enabled")}
                      <Switch
                        checked={rule.is_active}
                        disabled={update.isPending}
                        aria-label={t("sod.enabledFor", { name: sodRuleName(rule, language) })}
                        onCheckedChange={(checked) => {
                          void update.mutateAsync({ id: rule.id, body: { is_active: checked } }).then(() => toast.success(t("sod.saved"))).catch(showError);
                        }}
                      />
                    </label>
                    <IconButton variant="ghost" aria-label={t("sod.removeNamed", { name: sodRuleName(rule, language) })} icon={<Trash2 />} onClick={() => setRemoving(rule)} />
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {adding && <AddSodSheet onClose={() => setAdding(false)} />}
      {removing && (
        <ConfirmDialog
          open
          onOpenChange={() => setRemoving(null)}
          title={t("sod.removeTitle", { name: sodRuleName(removing, language) })}
          description={t("sod.removeHint")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("sod.remove")}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await remove.mutateAsync(removing.id);
            toast.success(t("sod.removed"));
          }}
          onConfirmError={showError}
        />
      )}
    </div>
  );
}

function useUserNames() {
  const users = useUsersList({ page: 1, limit: 100 });

  return (id: string | null) => {
    if (!id) return "—";

    const user = (users.data?.items ?? []).find((entry) => entry.id === id);

    return user ? user.fullName || user.username : "—";
  };
}

function ViolationsTab() {
  const { t } = useTranslation("restaurant/security");
  const rules = useSodRules();
  const nameOf = useUserNames();
  const actionText = useActionText();
  const [rule, setRule] = useState("");
  const [outcome, setOutcome] = useState("");
  const [page, setPage] = useState(1);
  const query = useSodViolations({ rule_code: rule || undefined, outcome: outcome || undefined, page, limit: PAGE_SIZE }, true);
  const rows = query.data?.items ?? [];
  const language = i18n.resolvedLanguage ?? "en";
  const ruleName = (code: string) => {
    const found = (rules.data ?? []).find((entry) => entry.code === code);

    return found ? sodRuleName(found, language) : t("sod.unknownRule");
  };
  const pages = Math.max(1, Math.ceil((query.data?.total ?? 0) / PAGE_SIZE));
  const locale = i18n.resolvedLanguage ?? "en";

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Select
          aria-label={t("sod.rule")}
          dir={i18n.dir()}
          value={rule || ALL}
          onValueChange={(value) => {
            setRule(value === ALL ? "" : value);
            setPage(1);
          }}
          options={[{ value: ALL, label: t("sod.allRules") }, ...(rules.data ?? []).map((entry) => ({ value: entry.code, label: sodRuleName(entry, language) }))]}
        />
        <Select
          aria-label={t("sod.outcome")}
          dir={i18n.dir()}
          value={outcome || ALL}
          onValueChange={(value) => {
            setOutcome(value === ALL ? "" : value);
            setPage(1);
          }}
          options={[{ value: ALL, label: t("sod.allOutcomes") }, { value: "blocked", label: t("sod.outcomes.blocked") }, { value: "warned", label: t("sod.outcomes.warned") }]}
        />
      </div>
      {query.isPending ? (
        <Skeleton className="h-40 w-full" />
      ) : query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState icon={<Scale aria-hidden="true" className="size-6" />} title={t("sod.noViolations")} />
      ) : (
        <ul className="divide-y divide-table-divider rounded-card border border-border bg-surface">
          {rows.map((row, index) => (
            <li key={`${row.occurred_at}-${index}`} className="space-y-1 px-4 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-fg"><bdi>{ruleName(row.rule_code)}</bdi></span>
                <StatusBadge status={row.outcome === "blocked" ? "error" : "warning"}>{t(`sod.outcomes.${row.outcome}`)}</StatusBadge>
              </div>
              <p className="type-caption text-fg-muted">
                <bdi>{formatDateTime(row.occurred_at, locale)}</bdi> · <bdi>{nameOf(row.actor_user_id)}</bdi>
                {row.action && (
                  <>
                    {" · "}
                    <bdi>{actionText(row.action)}</bdi>
                  </>
                )}
              </p>
            </li>
          ))}
        </ul>
      )}
      <Pager page={page} pageCount={pages} onPageChange={setPage} />
    </div>
  );
}

function ConflictsTab() {
  const { t } = useTranslation("restaurant/security");
  const query = useSodConflicts(true);
  const rules = useSodRules();
  const nameOf = useUserNames();
  const rows = query.data ?? [];

  if (query.isPending) return <Skeleton className="h-40 w-full" />;
  if (query.isError) return <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />;

  if (rows.length === 0) return <EmptyState icon={<UserX aria-hidden="true" className="size-6" />} title={t("sod.noConflicts")} description={t("sod.noConflictsHint")} />;

  return (
    <div className="space-y-3">
      <InfoBanner tone="warning" title={t("sod.conflictsHint")} />
      <ul className="divide-y divide-table-divider rounded-card border border-border bg-surface">
        {rows.map((row, index) => {
          const rule = (rules.data ?? []).find((entry) => entry.code === row.ruleCode);

          return (
            <li key={`${row.userId ?? index}-${row.ruleCode ?? ""}`} className="space-y-1 px-4 py-3">
              <p className="font-semibold text-fg"><bdi>{row.userName ?? nameOf(row.userId)}</bdi></p>
              <p className="type-caption text-fg-secondary">
                <bdi>{rule ? sodRuleName(rule, i18n.resolvedLanguage ?? "en") : row.ruleName ?? t("sod.unknownRule")}</bdi>
                {(row.permissionA || row.permissionB) && (
                  <>
                    {" · "}
                    {t("sod.pairText", { a: row.permissionA ? describePermission(row.permissionA) : "—", b: row.permissionB ? describePermission(row.permissionB) : "—" })}
                  </>
                )}
              </p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function SodRulesPage() {
  const { t } = useTranslation("restaurant/security");
  const canAudit = useCan(GOV.auditView);
  const [params, setParams] = useSearchParams();
  const tabs = canAudit ? (["rules", "violations", "conflicts"] as const) : (["rules"] as const);
  const tab = (tabs as readonly string[]).includes(params.get("tab") ?? "") ? (params.get("tab") as string) : "rules";

  return (
    <section className="space-y-5">
      <PageHeader title={t("sod.title")} description={t("sod.description")} />
      <Tabs
        value={tab}
        dir={i18n.dir()}
        onValueChange={(value) => {
          setParams((current) => {
            const next = new URLSearchParams(current);

            next.set("tab", value);

            return next;
          }, { replace: true });
        }}
      >
        <TabsList aria-label={t("sod.title")}>
          {tabs.map((value) => (
            <TabsTrigger key={value} value={value}>{t(`sod.tabs.${value}`)}</TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="rules"><RulesTab /></TabsContent>
        {canAudit && <TabsContent value="violations"><ViolationsTab /></TabsContent>}
        {canAudit && <TabsContent value="conflicts"><ConflictsTab /></TabsContent>}
      </Tabs>
    </section>
  );
}
