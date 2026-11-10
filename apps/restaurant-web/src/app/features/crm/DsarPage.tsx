import {
  useState,
} from "react";

import {
  Plus,
  ShieldCheck,
} from "lucide-react";

import {
  Link,
  useNavigate,
} from "react-router-dom";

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
  CRM,
  useCreateDsar,
  useDsarList,
} from "./crm-common";

import {
  useCrmErrorToast,
} from "./crm-errors";

import {
  DSAR_STATUSES,
  DSAR_TONE,
  DSAR_TYPES,
  dsarDue,
  type DsarType,
} from "./crm-logic";

import {
  CustomerPicker,
  type PickedCustomer,
} from "./crm-ui";

const LIMIT = 50;

function NewDsarSheet({
  onClose,
}: {
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/crm");
  const navigate = useNavigate();
  const showError = useCrmErrorToast();
  const create = useCreateDsar();
  const [customer, setCustomer] = useState<PickedCustomer | null>(null);
  const [type, setType] = useState<DsarType>("access");
  const [details, setDetails] = useState("");
  const [tried, setTried] = useState(false);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("dsar.newTitle")}
      description={t("dsar.newHint")}
      submitLabel={t("dsar.create")}
      isSubmitting={create.isPending}
      isDirty={Boolean(customer || details)}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (!customer || details.trim().length > 1000) return;

        try {
          const row = await create.mutateAsync({ customer_id: customer.id, request_type: type, ...(details.trim() ? { details: details.trim() } : {}) });

          toast.success(t("dsar.created"));
          onClose();
          if (row?.id) navigate(`/crm/dsar/${row.id}`);
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="crm-dsar-customer" label={t("dsar.customer")} required error={tried && !customer ? t("errors.customer") : undefined}>
        <CustomerPicker id="crm-dsar-customer" value={customer?.id ?? ""} selectedLabel={customer?.name} invalid={tried && !customer} onPick={setCustomer} />
      </FormField>
      <FormField id="crm-dsar-type" label={t("dsar.type")} description={t(`dsar.typeHints.${type}`)}>
        <Select aria-label={t("dsar.type")} dir={i18n.dir()} value={type} onValueChange={(value) => setType(value as DsarType)} options={DSAR_TYPES.map((value) => ({ value, label: t(`dsar.types.${value}`) }))} />
      </FormField>
      <FormField id="crm-dsar-details" label={t("dsar.details")} error={tried && details.trim().length > 1000 ? t("errors.tooLong") : undefined}>
        <Textarea id="crm-dsar-details" rows={3} maxLength={1000} value={details} onChange={(event) => setDetails(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}

/*
 * ==========================================
 * PRIVACY REQUESTS — /crm/dsar (C2 §13)
 * ==========================================
 *
 * A customer asks to see, correct, erase or take
 * their data. 30 days to answer.
 */
export function DsarPage() {
  const { t } = useTranslation("restaurant/crm");
  const language = i18n.resolvedLanguage ?? "en";
  const canManage = useCan(CRM.dsarManage);
  const list = useListUrlState(["status"]);
  const [creating, setCreating] = useState(false);
  const query = useDsarList({ status: list.filters.status, page: list.page, limit: LIMIT });
  const rows = query.data?.items ?? [];
  const now = new Date();

  return (
    <>
      <ListPageTemplate
        title={t("dsar.title")}
        description={t("dsar.description")}
        total={query.data?.total}
        primaryAction={
          canManage ? (
            <Button onClick={() => setCreating(true)}>
              <Plus aria-hidden="true" className="size-4" />
              {t("dsar.add")}
            </Button>
          ) : undefined
        }
        filters={
          <Select
            aria-label={t("dsar.status")}
            dir={i18n.dir()}
            value={list.filters.status ?? "all"}
            onValueChange={(value) => list.setFilter("status", value === "all" ? null : value)}
            options={[{ value: "all", label: t("dsar.allStatuses") }, ...DSAR_STATUSES.map((status) => ({ value: status, label: t(`dsar.statuses.${status}`) }))]}
          />
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        isFiltered={Boolean(list.filters.status)}
        onClearFilters={list.clearAll}
        isEmpty={rows.length === 0}
        empty={{ icon: <ShieldCheck aria-hidden="true" className="size-6" />, title: t("dsar.empty"), description: t("dsar.emptyHint") }}
        pagination={{ page: list.page, pageCount: pageCount(query.data?.total ?? 0, LIMIT), onPageChange: list.setPage }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("dsar.customer")}</TableHead>
                <TableHead>{t("dsar.type")}</TableHead>
                <TableHead>{t("dsar.status")}</TableHead>
                <TableHead>{t("dsar.requested")}</TableHead>
                <TableHead>{t("dsar.due")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const due = dsarDue(row.due_at, row.status, now);
                const requested = row.requested_at ?? row.created_at;

                return (
                  <TableRow key={row.id}>
                    <TableCell>
                      <Link to={`/crm/dsar/${row.id}`} className="font-semibold text-fg underline-offset-4 hover:underline focus-visible:underline">
                        <bdi>{row.customer_name || t("dsar.request")}</bdi>
                      </Link>
                    </TableCell>
                    <TableCell>{t(`dsar.types.${row.request_type}`)}</TableCell>
                    <TableCell><Badge variant={DSAR_TONE[row.status]}>{t(`dsar.statuses.${row.status}`)}</Badge></TableCell>
                    <TableCell>{requested ? formatDate(requested, language) : "—"}</TableCell>
                    <TableCell>
                      <span className="flex flex-wrap items-center gap-1.5">
                        {row.due_at ? formatDate(row.due_at, language) : "—"}
                        {due === "overdue" && <Badge variant="danger">{t("dsar.overdue")}</Badge>}
                        {due === "soon" && <Badge variant="warning">{t("dsar.dueSoon")}</Badge>}
                      </span>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {creating && <NewDsarSheet onClose={() => setCreating(false)} />}
    </>
  );
}
