import {
  useState,
} from "react";

import {
  FileQuestion,
  Plus,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  FormField,
  Input,
  Select,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../branch/branch-context";

import {
  useHeadOfficeCan,
} from "../../lib/use-head-office-can";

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
  BranchField,
} from "../crm/crm-ui";

import {
  PRM,
  useCreateException,
  useDecideException,
  useExceptionRequests,
  type ExceptionRequest,
} from "./promotions-common";

import {
  usePrmErrorToast,
} from "./promotions-errors";

import {
  language,
  usePromotionNames,
} from "./promotions-hooks";

import {
  EMPTY_EXCEPTION,
  EXCEPTION_STATUSES,
  EXCEPTION_TYPES,
  exceptionBody,
  exceptionProblems,
  promoName,
  requestedSummary,
  type ExceptionType,
  type ExceptionValues,
} from "./promotions.logic";

import {
  PromotionSelect,
} from "./promotions-ui";

const STATUS_TONE: Record<string, "warning" | "success" | "danger"> = { pending: "warning", approved: "success", rejected: "danger" };

/*
 * ==========================================
 * EXCEPTION REQUESTS —
 * /promotions/exception-requests (PRM §8)
 * ==========================================
 *
 * A branch asks the head office to extend a
 * promotion, add a local discount or run a local
 * promotion; the head office approves or
 * rejects. Each user sees their own branches.
 */
export function ExceptionRequestsPage() {
  const { t } = useTranslation("restaurant/promotions");
  const lang = language();
  const canRequest = useCan(PRM.exceptionRequest);
  const canDecide = useHeadOfficeCan(PRM.approve);
  const list = useListUrlState(["status"]);
  const query = useExceptionRequests(list.filters.status ?? undefined);
  const names = usePromotionNames();
  const term = list.search.trim().toLocaleLowerCase();
  const rows = (query.data ?? []).filter((row) => !term || [row.reason, row.branch_name ?? "", row.promotion_name ?? ""].some((text) => text.toLocaleLowerCase().includes(term)));
  const [creating, setCreating] = useState(false);
  const [deciding, setDeciding] = useState<{ row: ExceptionRequest; decision: "approve" | "reject" } | null>(null);
  const { branches } = useBranchContext();
  const branchName = (row: ExceptionRequest) => row.branch_name ?? branches.find((branch) => branch.id === row.branch_id)?.name ?? "—";
  const promotionOf = (row: ExceptionRequest) => (row.promotion_name_ar || row.promotion_name_en ? promoName({ name_ar: row.promotion_name_ar, name_en: row.promotion_name_en }, lang) : (row.promotion_name ?? (row.promotion_id ? names.byId(row.promotion_id) : null)));

  const describe = (row: ExceptionRequest) => {
    const value = requestedSummary(row.requested_value_json);

    if (row.request_type === "extend_window" && value.valid_to) return t("exceptions.say.extend", { date: formatDateTime(value.valid_to, lang) });
    if (row.request_type === "extra_local_discount" && value.discount_percent) return t("exceptions.say.discount", { percent: value.discount_percent });
    if (row.request_type === "new_local_promotion" && value.name) return t("exceptions.say.newPromo", { name: value.name });

    return null;
  };

  return (
    <>
      <ListPageTemplate
        title={t("exceptions.title")}
        description={t("exceptions.description")}
        total={query.data ? rows.length : undefined}
        primaryAction={
          canRequest ? (
            <Button onClick={() => setCreating(true)}>
              <Plus aria-hidden="true" className="size-4" />
              {t("exceptions.add")}
            </Button>
          ) : undefined
        }
        search={{ value: list.search, onChange: list.setSearch, placeholder: t("exceptions.search") }}
        filters={
          <Select
            aria-label={t("list.status")}
            dir={i18n.dir()}
            value={list.filters.status ?? "all"}
            onValueChange={(value) => list.setFilter("status", value === "all" ? null : value)}
            options={[{ value: "all", label: t("list.allStatuses") }, ...EXCEPTION_STATUSES.map((value) => ({ value, label: t(`exceptions.status.${value}`) }))]}
          />
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isFiltered={Boolean(list.search || list.filters.status)}
        onClearFilters={list.clearAll}
        isEmpty={rows.length === 0}
        empty={{ icon: <FileQuestion aria-hidden="true" className="size-6" />, title: t("exceptions.empty"), description: t("exceptions.emptyHint") }}
      >
        <ul className="divide-y divide-border">
          {rows.map((row) => {
            const said = describe(row);
            const promotion = promotionOf(row);

            return (
              <li key={row.id} className="space-y-2 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="type-body-sm font-semibold text-fg">{t(`exceptions.types.${row.request_type}`, { defaultValue: row.request_type })}</p>
                    <p className="type-caption text-fg-secondary">
                      {branchName(row)}
                      {promotion && (
                        <>
                          {" · "}
                          <bdi>{promotion}</bdi>
                        </>
                      )}
                      {row.created_at && ` · ${formatDateTime(row.created_at, lang)}`}
                    </p>
                  </div>
                  <Badge variant={STATUS_TONE[row.status] ?? "neutral"}>{t(`exceptions.status.${row.status}`, { defaultValue: row.status })}</Badge>
                </div>
                {said && <p className="type-body-sm text-fg">{said}</p>}
                <p className="type-body-sm text-fg-secondary">{row.reason}</p>
                {row.requested_by_name && <p className="type-caption text-fg-muted">{t("exceptions.by", { name: row.requested_by_name })}</p>}
                {(row.decision_comment || row.comment || row.rejection_reason) && (
                  <p className="rounded-control bg-surface-muted p-2 type-caption text-fg">
                    {row.decided_by_name ? `${row.decided_by_name}: ` : ""}
                    {row.decision_comment ?? row.comment ?? row.rejection_reason}
                  </p>
                )}
                {canDecide && row.status === "pending" && (
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" onClick={() => setDeciding({ row, decision: "approve" })}>
                      {t("exceptions.approve")}
                    </Button>
                    <Button size="sm" variant="destructive-outline" onClick={() => setDeciding({ row, decision: "reject" })}>
                      {t("exceptions.reject")}
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </ListPageTemplate>
      {creating && <RequestSheet onClose={() => setCreating(false)} />}
      {deciding && <DecideSheet row={deciding.row} decision={deciding.decision} onClose={() => setDeciding(null)} />}
    </>
  );
}

function RequestSheet({
  onClose,
}: {
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/promotions");
  const showError = usePrmErrorToast();
  const { selectedBranchId } = useBranchContext();
  const create = useCreateException();
  const start = { ...EMPTY_EXCEPTION, branch_id: selectedBranchId ?? "" };
  const [values, setValues] = useState<ExceptionValues>(start);
  const [tried, setTried] = useState(false);
  const problems = exceptionProblems(values);
  const shown = (key: string) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);
  const set = <K extends keyof ExceptionValues>(key: K, value: ExceptionValues[K]) => setValues((current) => ({ ...current, [key]: value }));

  return (
    <FormSheet
      open
      onOpenChange={() => onClose()}
      title={t("exceptions.newTitle")}
      description={t("exceptions.newHint")}
      submitLabel={t("exceptions.send")}
      isSubmitting={create.isPending}
      isDirty={Boolean(values.reason || values.promotion_id || values.name)}
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          await create.mutateAsync(exceptionBody(values));
          toast.success(t("exceptions.sent"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="prm-exc-branch" label={t("common.branch")} required error={shown("branch_id")}>
        <BranchField id="prm-exc-branch" label={t("common.branch")} value={values.branch_id} invalid={Boolean(shown("branch_id"))} onChange={(id) => set("branch_id", id)} />
      </FormField>
      <FormField id="prm-exc-type" label={t("exceptions.type")}>
        <Select aria-label={t("exceptions.type")} dir={i18n.dir()} value={values.request_type} onValueChange={(value) => set("request_type", value as ExceptionType)} options={EXCEPTION_TYPES.map((value) => ({ value, label: t(`exceptions.types.${value}`) }))} />
      </FormField>
      {values.request_type !== "new_local_promotion" && (
        <FormField id="prm-exc-promo" label={t("coupons.promotion")} required error={shown("promotion_id")}>
          <PromotionSelect by="id" label={t("coupons.promotion")} value={values.promotion_id} invalid={Boolean(shown("promotion_id"))} statuses={["active", "scheduled", "paused", "expired", "approved"]} onChange={(value) => set("promotion_id", value)} />
        </FormField>
      )}
      {values.request_type === "extend_window" && (
        <FormField id="prm-exc-to" label={t("exceptions.extendTo")} required error={shown("extend_to")}>
          <Input id="prm-exc-to" type="datetime-local" dir="ltr" value={values.extend_to} onChange={(event) => set("extend_to", event.target.value)} />
        </FormField>
      )}
      {values.request_type === "extra_local_discount" && (
        <FormField id="prm-exc-pct" label={t("exceptions.discountPercent")} required error={shown("discount_percent")}>
          <Input id="prm-exc-pct" inputMode="decimal" dir="ltr" value={values.discount_percent} onChange={(event) => set("discount_percent", event.target.value)} />
        </FormField>
      )}
      {values.request_type === "new_local_promotion" && (
        <>
          <FormField id="prm-exc-name" label={t("exceptions.promoName")} required error={shown("name")}>
            <Input id="prm-exc-name" maxLength={150} value={values.name} onChange={(event) => set("name", event.target.value)} />
          </FormField>
          <FormField id="prm-exc-details" label={t("exceptions.details")}>
            <Textarea id="prm-exc-details" rows={3} maxLength={1000} value={values.details} onChange={(event) => set("details", event.target.value)} />
          </FormField>
        </>
      )}
      <FormField id="prm-exc-reason" label={t("actions.reason")} description={t("exceptions.reasonHint", { count: values.reason.trim().length })} required error={shown("reason")}>
        <Textarea id="prm-exc-reason" rows={4} maxLength={1000} value={values.reason} onChange={(event) => set("reason", event.target.value)} />
      </FormField>
    </FormSheet>
  );
}

function DecideSheet({
  row,
  decision,
  onClose,
}: {
  row: ExceptionRequest;
  decision: "approve" | "reject";
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/promotions");
  const showError = usePrmErrorToast();
  const decide = useDecideException();
  const [text, setText] = useState("");

  return (
    <FormSheet
      open
      onOpenChange={() => onClose()}
      title={t(decision === "approve" ? "exceptions.approveTitle" : "exceptions.rejectTitle")}
      description={t(decision === "approve" && row.request_type === "extend_window" ? "exceptions.approveExtendHint" : decision === "approve" ? "exceptions.approveHint" : "exceptions.rejectHint")}
      submitLabel={t(decision === "approve" ? "exceptions.approve" : "exceptions.reject")}
      submitVariant={decision === "reject" ? "destructive" : "primary"}
      isSubmitting={decide.isPending}
      isDirty={Boolean(text)}
      onSubmit={async () => {
        try {
          await decide.mutateAsync({ id: row.id, decision, body: text.trim() ? (decision === "approve" ? { comment: text.trim() } : { reason: text.trim() }) : {} });
          toast.success(t(decision === "approve" ? "exceptions.approved" : "exceptions.rejected"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="prm-exc-decide" label={t(decision === "approve" ? "actions.comment" : "actions.reason")}>
        <Textarea id="prm-exc-decide" rows={3} maxLength={500} value={text} onChange={(event) => setText(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}
