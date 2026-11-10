import {
  useState,
} from "react";

import {
  CreditCard,
  Pencil,
  Plus,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  FormField,
  IconButton,
  Input,
  Select,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@onsetway/ui";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  BNK,
  useBankAccountNames,
  useGateways,
  useSaveGateway,
} from "./banking-api";

import {
  useBankingErrorToast,
} from "./banking-errors";

import {
  GATEWAY_METHODS,
  gatewayBody,
  gatewayProblems,
  gatewayValues,
  type GatewayField,
  type GatewayValues,
} from "./banking.logic";

import type {
  GatewayAccount,
} from "./banking-types";

import {
  BankAccountSelect,
  ToneBadge,
} from "./banking-ui";

const randomTail = () => Math.random().toString(36).slice(2, 7);

function GatewaySheet({
  gateway,
  onClose,
}: {
  gateway: GatewayAccount | null;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/banking");
  const showError = useBankingErrorToast();
  const save = useSaveGateway();
  const [values, setValues] = useState<GatewayValues>(() => gatewayValues(gateway));
  const [tail] = useState(randomTail);
  const [tried, setTried] = useState(false);
  const problems = gatewayProblems(values);
  const set = (patch: Partial<GatewayValues>) => setValues((current) => ({ ...current, ...patch }));
  const error = (key: GatewayField) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t(gateway ? "gateways.edit" : "gateways.add")}
      description={t("gateways.addHint")}
      submitLabel={t(gateway ? "common.save" : "gateways.create")}
      isSubmitting={save.isPending}
      isDirty={JSON.stringify(values) !== JSON.stringify(gatewayValues(gateway))}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        const body = gatewayBody(values, gateway, tail);

        if (gateway && !Object.keys(body).length) {
          onClose();

          return;
        }

        try {
          await save.mutateAsync({ id: gateway?.id, body });
          toast.success(t("gateways.saved"));
          onClose();
        } catch (failure) {
          showError(failure);
        }
      }}
    >
      <FormField id="gw-name" label={t("gateways.name")} description={t("gateways.nameHint")} required error={error("name")}>
        <Input id="gw-name" maxLength={100} value={values.name} onChange={(event) => set({ name: event.target.value })} />
      </FormField>
      <FormField id="gw-bank" label={t("common.bankAccount")} description={t("gateways.bankHint")} required error={error("bank_account_id")}>
        <BankAccountSelect value={values.bank_account_id} onChange={(id) => set({ bank_account_id: id })} activeOnly invalid={Boolean(error("bank_account_id"))} />
      </FormField>
      <FormField id="gw-method" label={t("gateways.method")} description={t("gateways.methodHint")}>
        <Select
          aria-label={t("gateways.method")}
          dir={i18n.dir()}
          value={values.payment_method_code || "none"}
          onValueChange={(value) => set({ payment_method_code: value === "none" ? "" : value })}
          options={[{ value: "none", label: t("gateways.anyMethod") }, ...GATEWAY_METHODS.map((value) => ({ value, label: t(`gateways.methods.${value}`) })), ...(values.payment_method_code && !(GATEWAY_METHODS as readonly string[]).includes(values.payment_method_code) ? [{ value: values.payment_method_code, label: t("gateways.methods.other") }] : [])]}
        />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="gw-keyword" label={t("gateways.keyword")} description={t("gateways.keywordHint")} error={error("statement_keyword")}>
          <Input id="gw-keyword" dir="ltr" maxLength={100} value={values.statement_keyword} onChange={(event) => set({ statement_keyword: event.target.value })} />
        </FormField>
        <FormField id="gw-days" label={t("gateways.days")} description={t("gateways.daysHint")} error={error("settlement_days")}>
          <Input id="gw-days" inputMode="numeric" dir="ltr" placeholder="3" value={values.settlement_days} onChange={(event) => set({ settlement_days: event.target.value.replace(/\D/g, "").slice(0, 2) })} />
        </FormField>
      </div>
      {gateway && (
        <label className="flex items-center gap-2 type-body-sm text-fg">
          <Switch checked={values.is_active} onCheckedChange={(value) => set({ is_active: value })} />
          {t("gateways.activeToggle")}
        </label>
      )}
    </FormSheet>
  );
}

/*
 * ==========================================
 * PAYMENT GATEWAYS — /banking/gateways (W1 §2)
 * ==========================================
 *
 * Card and wallet channels and the bank account
 * each one pays into; the keyword and the days
 * help match their payouts on the statement.
 */
export function GatewaysPage() {
  const { t } = useTranslation("restaurant/banking");
  const language = i18n.resolvedLanguage ?? "en";
  const canConfigure = useCan(BNK.accountConfigure);
  const banks = useBankAccountNames();
  const query = useGateways();
  const [editing, setEditing] = useState<GatewayAccount | "new" | null>(null);
  const rows = query.data ?? [];

  return (
    <>
      <ListPageTemplate
        title={t("gateways.title")}
        description={t("gateways.description")}
        total={rows.length}
        primaryAction={
          canConfigure ? (
            <Button onClick={() => setEditing("new")}>
              <Plus aria-hidden="true" className="size-4" />
              {t("gateways.add")}
            </Button>
          ) : undefined
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isEmpty={rows.length === 0}
        empty={{ icon: <CreditCard aria-hidden="true" className="size-6" />, title: t("gateways.empty"), description: t("gateways.emptyHint") }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("gateways.name")}</TableHead>
                <TableHead>{t("common.bankAccount")}</TableHead>
                <TableHead>{t("gateways.method")}</TableHead>
                <TableHead>{t("gateways.keyword")}</TableHead>
                <TableHead>{t("gateways.days")}</TableHead>
                <TableHead>{t("common.status")}</TableHead>
                {canConfigure && <TableHead><span className="sr-only">{t("common.actions")}</span></TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-semibold"><bdi>{row.name}</bdi></TableCell>
                  <TableCell><bdi>{banks.nameOf(row.bank_account_id)}</bdi></TableCell>
                  <TableCell>{row.payment_method_code ? t(`gateways.methods.${row.payment_method_code}`, { defaultValue: t("gateways.methods.other") }) : t("gateways.anyMethod")}</TableCell>
                  <TableCell>{row.statement_keyword ? <bdi dir="ltr">{row.statement_keyword}</bdi> : "—"}</TableCell>
                  <TableCell className="tabular-nums">{t("gateways.daysValue", { count: row.settlement_days ?? 3, value: (row.settlement_days ?? 3).toLocaleString(language) })}</TableCell>
                  <TableCell><ToneBadge tone={row.is_active === false ? "neutral" : "success"}>{t(row.is_active === false ? "common.inactive" : "common.active")}</ToneBadge></TableCell>
                  {canConfigure && (
                    <TableCell>
                      <IconButton variant="ghost" aria-label={t("gateways.edit")} icon={<Pencil />} onClick={() => setEditing(row)} />
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {editing && <GatewaySheet gateway={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}
