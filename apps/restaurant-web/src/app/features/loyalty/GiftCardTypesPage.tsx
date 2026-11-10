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
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  FormField,
  IconButton,
  Input,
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
  useListUrlState,
} from "../../lib/use-list-url-state";

import {
  useMoney,
} from "../../lib/money";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  LOY,
  useCardTypes,
  useLoyaltySettings,
  useSaveCardType,
  type CardType,
} from "./loyalty-common";

import {
  useLoyErrorToast,
} from "./loyalty-errors";

import {
  cardTypeBody,
  cardTypeProblems,
  EMPTY_CARD_TYPE,
  hasProblems,
  type CardTypeValues,
} from "./loyalty-logic";

import {
  ActiveBadge,
} from "./loyalty-ui";

function valuesOf(row: CardType): CardTypeValues {
  const amount = (value: string | null | undefined) => (value === null || value === undefined ? "" : String(Number(value)));

  return {
    name: row.name,
    validity_months: String(row.validity_months),
    face_value: amount(row.face_value),
    min_amount: amount(row.min_amount),
    max_amount: amount(row.max_amount),
    reloadable: row.reloadable,
    pin_required: row.pin_required,
    is_active: row.is_active,
  };
}

function TypeSheet({
  type,
  minValidity,
  onClose,
}: {
  type: CardType | null;
  minValidity: number;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/loyalty");
  const showError = useLoyErrorToast();
  const save = useSaveCardType();
  const initial = type ? valuesOf(type) : EMPTY_CARD_TYPE;
  const [values, setValues] = useState<CardTypeValues>(initial);
  const [tried, setTried] = useState(false);
  const problems = cardTypeProblems(values, minValidity);
  const shown = (key: keyof CardTypeValues) => (tried && problems[key] ? t(problems[key] ?? "", { months: minValidity }) : undefined);
  const set = (patch: Partial<CardTypeValues>) => setValues({ ...values, ...patch });
  const flag = (key: "reloadable" | "pin_required" | "is_active") => (
    <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3 type-body-sm text-fg">
      <span>
        {t(`types.${key}`)}
        <span className="block type-caption text-fg-secondary">{t(`types.${key}Hint`)}</span>
      </span>
      <Switch checked={values[key]} onCheckedChange={(checked) => set({ [key]: checked })} />
    </label>
  );

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={type ? t("types.edit") : t("types.add")}
      description={t("types.sheetHint")}
      submitLabel={t("common.save")}
      isSubmitting={save.isPending}
      isDirty={JSON.stringify(values) !== JSON.stringify(initial)}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (hasProblems(problems)) return;

        try {
          await save.mutateAsync({ id: type?.id, body: cardTypeBody(values, Boolean(type)) });
          toast.success(t("types.saved"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="loy-type-name" label={t("types.name")} required error={shown("name")}>
        <Input id="loy-type-name" maxLength={100} value={values.name} onChange={(event) => set({ name: event.target.value })} />
      </FormField>
      <FormField id="loy-type-validity" label={t("types.validity")} description={minValidity > 0 ? t("types.validityMin", { months: minValidity }) : undefined} required error={shown("validity_months")}>
        <Input id="loy-type-validity" inputMode="numeric" dir="ltr" value={values.validity_months} onChange={(event) => set({ validity_months: event.target.value })} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-3">
        {(["face_value", "min_amount", "max_amount"] as const).map((key) => (
          <FormField key={key} id={`loy-type-${key}`} label={t(`types.${key}`)} error={shown(key)}>
            <Input id={`loy-type-${key}`} inputMode="decimal" dir="ltr" value={values[key]} onChange={(event) => set({ [key]: event.target.value })} />
          </FormField>
        ))}
      </div>
      <p className="type-caption text-fg-secondary">{t("types.amountsHint")}</p>
      {flag("reloadable")}
      {flag("pin_required")}
      {type && flag("is_active")}
    </FormSheet>
  );
}

/*
 * ==========================================
 * GIFT CARD TYPES — /loyalty/gift-card-types (§5.1)
 * ==========================================
 */
export function GiftCardTypesPage() {
  const { t } = useTranslation("restaurant/loyalty");
  const { format } = useMoney();
  const canManage = useCan(LOY.cardBatch);
  const canSeeSettings = useCan(LOY.view);
  const settings = useLoyaltySettings(canSeeSettings && canManage);
  const minValidity = Number(settings.data?.current.gc_min_validity_months ?? 0) || 0;
  const list = useListUrlState();
  const query = useCardTypes();
  const [editing, setEditing] = useState<CardType | "new" | null>(null);
  const term = list.search.trim().toLocaleLowerCase();
  const rows = (query.data ?? []).filter((row) => !term || row.name.toLocaleLowerCase().includes(term));
  const amount = (value: string | null | undefined) => (value ? format(value) : "—");

  return (
    <>
      <ListPageTemplate
        title={t("types.title")}
        description={t("types.description")}
        total={query.data ? rows.length : undefined}
        primaryAction={
          canManage ? (
            <Button onClick={() => setEditing("new")}>
              <Plus aria-hidden="true" className="size-4" />
              {t("types.add")}
            </Button>
          ) : undefined
        }
        search={{ value: list.search, onChange: list.setSearch, placeholder: t("types.search") }}
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        isFiltered={Boolean(list.search)}
        onClearFilters={list.clearAll}
        isEmpty={rows.length === 0}
        empty={{ icon: <CreditCard aria-hidden="true" className="size-6" />, title: t("types.empty"), description: t("types.emptyHint") }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("types.name")}</TableHead>
                <TableHead className="text-end">{t("types.face_value")}</TableHead>
                <TableHead>{t("types.range")}</TableHead>
                <TableHead>{t("types.validity")}</TableHead>
                <TableHead>{t("types.options")}</TableHead>
                <TableHead>{t("common.status")}</TableHead>
                {canManage && <TableHead className="w-12" />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-semibold text-fg"><bdi>{row.name}</bdi></TableCell>
                  <TableCell className="text-end tabular-nums">{amount(row.face_value)}</TableCell>
                  <TableCell className="tabular-nums">{row.min_amount || row.max_amount ? `${amount(row.min_amount)} – ${amount(row.max_amount)}` : "—"}</TableCell>
                  <TableCell>{t("types.months", { count: row.validity_months })}</TableCell>
                  <TableCell>
                    <span className="flex flex-wrap gap-1">
                      {row.reloadable && <Badge variant="info">{t("types.reloadable")}</Badge>}
                      {row.pin_required && <Badge variant="neutral">{t("types.pin_required")}</Badge>}
                    </span>
                  </TableCell>
                  <TableCell><ActiveBadge active={row.is_active} /></TableCell>
                  {canManage && (
                    <TableCell>
                      <IconButton size="sm" variant="ghost" icon={<Pencil className="size-4" />} aria-label={t("common.edit")} onClick={() => setEditing(row)} />
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>
      {editing && <TypeSheet type={editing === "new" ? null : editing} minValidity={minValidity} onClose={() => setEditing(null)} />}
    </>
  );
}
