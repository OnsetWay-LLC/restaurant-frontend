import {
  useState,
} from "react";

import {
  Plus,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  Checkbox,
  FormField,
  Input,
  PageHeader,
  Select,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsList,
  TabsTrigger,
  toast,
} from "@onsetway/ui";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  formatDay,
} from "../../../lib/calendar-day";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  AccountingLoadError,
} from "../components/accounting-load-error";

import {
  useAccountingErrorToast,
} from "../components/use-accounting-error-toast";

import {
  amountProblem,
  changedClasses,
  cleanAmount,
  dayProblem,
  pickLabel,
  RETURN_CLASSES,
  specialGroupBody,
  specialGroupProblems,
  type SpecialGroupValues,
} from "./tax-engine-logic";

import {
  TAXE,
  useAddSpecialRate,
  useReturnClasses,
  useSaveReturnClasses,
  useSaveSpecialGroup,
  useSetSpecialTags,
  useSpecialGroups,
  useSpecialTags,
  type SpecialGroup,
} from "./tax-engine.api";

import {
  Empty,
  Panel,
} from "./tax-engine-ui";

import {
  lang,
  useTx,
} from "./tax-engine-hooks";

/*
 * ==========================================
 * TAX RETURN SET-UP — /accounting/tax-return-setup
 * ==========================================
 *
 * T2 §7: where each tax group's sales go on
 * the return (zero-rated / export / out of
 * scope / exempt), the special-tax groups and
 * their dated rates, and which menu or stock
 * items carry a special tax (bulk tagging).
 * Special tax on sales/purchases is an
 * estimate from the group's rate.
 */
export function TaxReturnSetupPage() {
  const t = useTx();
  const list = useListUrlState(["tab"]);
  const tab = list.filters.tab === "special" ? "special" : list.filters.tab === "tags" ? "tags" : "classes";

  return (
    <section className="space-y-5">
      <PageHeader title={t("taxEngine.setup.title")} description={t("taxEngine.setup.description")} />
      <Tabs dir={i18n.dir()} value={tab} onValueChange={(value) => list.setFilter("tab", value === "classes" ? null : value)}>
        <TabsList aria-label={t("taxEngine.setup.title")}>
          <TabsTrigger value="classes">{t("taxEngine.setup.classesTab")}</TabsTrigger>
          <TabsTrigger value="special">{t("taxEngine.setup.specialTab")}</TabsTrigger>
          <TabsTrigger value="tags">{t("taxEngine.setup.tagsTab")}</TabsTrigger>
        </TabsList>
      </Tabs>
      {tab === "classes" ? <ReturnClasses /> : tab === "special" ? <SpecialGroups /> : <SpecialTags />}
    </section>
  );
}

function ReturnClasses() {
  const t = useTx();
  const rows = useReturnClasses();
  const save = useSaveReturnClasses();
  const canManage = useCan(TAXE.setupManage);
  const showError = useAccountingErrorToast();
  const [edits, setEdits] = useState<Record<string, string | null>>({});
  const changes = changedClasses(rows.data ?? [], edits);

  if (rows.isPending) return <Skeleton className="h-60 rounded-card" />;
  if (rows.error) return <AccountingLoadError error={rows.error} onRetry={() => void rows.refetch()} />;

  return (
    <Panel
      title={t("taxEngine.setup.classesTitle")}
      action={canManage && (
        <Button
          size="sm"
          disabled={!changes.length}
          isLoading={save.isPending}
          onClick={() => {
            save.mutate(changes, {
              onSuccess: () => {
                setEdits({});
                toast.success(t("taxEngine.saved"));
              },
              onError: showError,
            });
          }}
        >
          {t("common.save")}
        </Button>
      )}
    >
      <p className="px-4 pt-3 type-caption text-fg-secondary">{t("taxEngine.setup.classesHint")}</p>
      {(rows.data ?? []).length === 0 ? (
        <Empty>{t("taxEngine.setup.noGroups")}</Empty>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("taxEngine.setup.taxGroup")}</TableHead>
              <TableHead>{t("taxEngine.rates.treatment")}</TableHead>
              <TableHead>{t("taxEngine.setup.returnClass")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(rows.data ?? []).map((row) => {
              const value = row.tax_group_code in edits ? edits[row.tax_group_code] : row.return_class;

              return (
                <TableRow key={row.tax_group_code}>
                  <TableCell>{row.tax_group_name ?? row.tax_group_code}</TableCell>
                  <TableCell>{row.treatment ? t(`taxEngine.rates.treatments.${row.treatment}`, { defaultValue: row.treatment }) : "—"}</TableCell>
                  <TableCell className="sm:w-64">
                    <Select
                      aria-label={t("taxEngine.setup.returnClass")}
                      dir={i18n.dir()}
                      disabled={!canManage}
                      value={value ?? "none"}
                      onValueChange={(next) => setEdits((current) => ({ ...current, [row.tax_group_code]: next === "none" ? null : next }))}
                      options={[{ value: "none", label: t("taxEngine.setup.byTreatment") }, ...RETURN_CLASSES.map((item) => ({ value: item, label: t(`taxEngine.setup.classes.${item}`) }))]}
                    />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </Panel>
  );
}

function SpecialGroups() {
  const t = useTx();
  const groups = useSpecialGroups();
  const canManage = useCan(TAXE.setupManage);
  const [editing, setEditing] = useState<SpecialGroup | "new" | null>(null);
  const [rating, setRating] = useState<SpecialGroup | null>(null);
  const language = lang();

  if (groups.isPending) return <Skeleton className="h-60 rounded-card" />;
  if (groups.error) return <AccountingLoadError error={groups.error} onRetry={() => void groups.refetch()} />;

  return (
    <Panel
      title={t("taxEngine.setup.specialTitle")}
      action={canManage && (
        <Button size="sm" onClick={() => setEditing("new")}>
          <Plus aria-hidden="true" className="size-4" />
          {t("taxEngine.setup.newGroup")}
        </Button>
      )}
    >
      <p className="px-4 pt-3 type-caption text-fg-secondary">{t("taxEngine.setup.specialHint")}</p>
      {(groups.data ?? []).length === 0 ? (
        <Empty>{t("taxEngine.setup.noSpecial")}</Empty>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("taxEngine.name")}</TableHead>
              <TableHead>{t("taxEngine.setup.method")}</TableHead>
              <TableHead className="text-end">{t("taxEngine.rates.rate")}</TableHead>
              <TableHead>{t("taxEngine.rates.from")}</TableHead>
              <TableHead className="text-end"><span className="sr-only">{t("taxEngine.actions")}</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(groups.data ?? []).map((row) => (
              <TableRow key={row.id}>
                <TableCell>{pickLabel(row.name_ar, row.name_en, language, row.code)}</TableCell>
                <TableCell>{t(`taxEngine.setup.methods.${row.calc_method}`, { defaultValue: row.calc_method })}{row.unit ? ` · ${row.unit}` : ""}</TableCell>
                <TableCell className="text-end"><bdi dir="ltr" className="tabular-nums">{row.rate_value ? (row.calc_method === "ad_valorem" ? `${Number(row.rate_value)}%` : row.rate_value) : "—"}</bdi></TableCell>
                <TableCell>{row.effective_from ? formatDay(row.effective_from, language) : "—"}</TableCell>
                <TableCell className="text-end">
                  {canManage && (
                    <div className="flex justify-end gap-2">
                      <Button size="sm" variant="ghost" onClick={() => setEditing(row)}>{t("taxEngine.edit")}</Button>
                      <Button size="sm" variant="outline" onClick={() => setRating(row)}>{t("taxEngine.setup.newRate")}</Button>
                    </div>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {editing && <SpecialGroupSheet group={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
      {rating && <SpecialRateSheet group={rating} onClose={() => setRating(null)} />}
    </Panel>
  );
}

function SpecialGroupSheet({ group, onClose }: { group: SpecialGroup | null; onClose: () => void }) {
  const t = useTx();
  const save = useSaveSpecialGroup();
  const showError = useAccountingErrorToast();
  const [values, setValues] = useState<SpecialGroupValues>({
    code: group?.code ?? "",
    nameAr: group?.name_ar ?? "",
    nameEn: group?.name_en ?? "",
    method: group?.calc_method ?? "ad_valorem",
    unit: group?.unit ?? "",
    rate: "",
    from: "",
    country: group?.country_code ?? "",
    reference: group?.reference ?? "",
  });
  const [tried, setTried] = useState(false);
  const problems = specialGroupProblems(values, !group);
  const err = (field: keyof SpecialGroupValues) => (tried && problems[field] ? t(problems[field]!) : undefined);
  const set = (field: keyof SpecialGroupValues, value: string) => setValues((current) => ({ ...current, [field]: value }));

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={group ? t("taxEngine.setup.editGroup") : t("taxEngine.setup.newGroup")}
      submitLabel={t("common.save")}
      isSubmitting={save.isPending}
      isDirty
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          await save.mutateAsync({ id: group?.id, body: specialGroupBody(values, !group) });
          toast.success(t("taxEngine.saved"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      {!group && (
        <FormField id="sg-code" label={t("taxEngine.code")} required error={err("code")}>
          <Input id="sg-code" dir="ltr" maxLength={40} value={values.code} onChange={(event) => set("code", event.target.value.toUpperCase())} />
        </FormField>
      )}
      <FormField id="sg-name-ar" label={t("taxEngine.nameAr")} required error={err("nameAr")}>
        <Input id="sg-name-ar" dir="rtl" value={values.nameAr} onChange={(event) => set("nameAr", event.target.value)} />
      </FormField>
      <FormField id="sg-name-en" label={t("taxEngine.nameEn")} required error={err("nameEn")}>
        <Input id="sg-name-en" dir="ltr" value={values.nameEn} onChange={(event) => set("nameEn", event.target.value)} />
      </FormField>
      {!group && (
        <>
          <FormField id="sg-method" label={t("taxEngine.setup.method")} required error={err("method")}>
            <Select aria-label={t("taxEngine.setup.method")} dir={i18n.dir()} value={values.method} onValueChange={(value) => set("method", value)} options={(["ad_valorem", "specific"] as const).map((value) => ({ value, label: t(`taxEngine.setup.methods.${value}`) }))} />
          </FormField>
          {values.method === "specific" && (
            <FormField id="sg-unit" label={t("taxEngine.setup.unit")} required error={err("unit")}>
              <Input id="sg-unit" value={values.unit} onChange={(event) => set("unit", event.target.value)} />
            </FormField>
          )}
          <div className="grid grid-cols-2 gap-3">
            <FormField id="sg-rate" label={values.method === "specific" ? t("taxEngine.setup.amountPerUnit") : t("taxEngine.rates.ratePercent")} required error={err("rate")}>
              <Input id="sg-rate" dir="ltr" inputMode="decimal" value={values.rate} onChange={(event) => set("rate", event.target.value)} />
            </FormField>
            <FormField id="sg-from" label={t("taxEngine.rates.from")} required error={err("from")}>
              <Input id="sg-from" type="date" dir="ltr" value={values.from} onChange={(event) => set("from", event.target.value)} />
            </FormField>
          </div>
          <FormField id="sg-country" label={t("taxEngine.country")} error={err("country")}>
            <Input id="sg-country" dir="ltr" maxLength={2} value={values.country} onChange={(event) => set("country", event.target.value.toUpperCase())} />
          </FormField>
        </>
      )}
      <FormField id="sg-ref" label={t("taxEngine.reference")}>
        <Input id="sg-ref" value={values.reference} onChange={(event) => set("reference", event.target.value)} />
      </FormField>
    </FormSheet>
  );
}

function SpecialRateSheet({ group, onClose }: { group: SpecialGroup; onClose: () => void }) {
  const t = useTx();
  const add = useAddSpecialRate();
  const showError = useAccountingErrorToast();
  const [values, setValues] = useState({ rate: "", from: "", reference: "" });
  const [tried, setTried] = useState(false);
  const rateErr = amountProblem(values.rate);
  const fromErr = dayProblem(values.from);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("taxEngine.setup.newRate")}
      description={pickLabel(group.name_ar, group.name_en, lang(), group.code)}
      submitLabel={t("common.save")}
      isSubmitting={add.isPending}
      isDirty
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (rateErr || fromErr) return;

        try {
          await add.mutateAsync({ id: group.id, body: { rate_value: cleanAmount(values.rate), effective_from: values.from, ...(values.reference.trim() ? { reference: values.reference.trim() } : {}) } });
          toast.success(t("taxEngine.saved"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="sr-rate" label={group.calc_method === "specific" ? t("taxEngine.setup.amountPerUnit") : t("taxEngine.rates.ratePercent")} required error={tried && rateErr ? t(rateErr) : undefined}>
        <Input id="sr-rate" dir="ltr" inputMode="decimal" value={values.rate} onChange={(event) => setValues({ ...values, rate: event.target.value })} />
      </FormField>
      <FormField id="sr-from" label={t("taxEngine.rates.from")} required error={tried && fromErr ? t(fromErr) : undefined}>
        <Input id="sr-from" type="date" dir="ltr" value={values.from} onChange={(event) => setValues({ ...values, from: event.target.value })} />
      </FormField>
      <FormField id="sr-ref" label={t("taxEngine.reference")}>
        <Input id="sr-ref" value={values.reference} onChange={(event) => setValues({ ...values, reference: event.target.value })} />
      </FormField>
    </FormSheet>
  );
}

const TAG_PAGE = 50;

function SpecialTags() {
  const t = useTx();
  const groups = useSpecialGroups();
  const canManage = useCan(TAXE.setupManage);
  const setTags = useSetSpecialTags();
  const showError = useAccountingErrorToast();
  const [scope, setScope] = useState("menu_item");
  const [state, setState] = useState("all");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [picked, setPicked] = useState<string[]>([]);
  const [target, setTarget] = useState("");
  const tags = useSpecialTags({ scope, state: state === "all" ? undefined : state, q: q || undefined, page, page_size: TAG_PAGE });
  const language = lang();
  const groupName = (id: string | null) => {
    const row = (groups.data ?? []).find((item) => item.id === id);

    return row ? pickLabel(row.name_ar, row.name_en, language, row.code) : null;
  };
  const items = tags.data?.items ?? [];
  const pages = Math.max(1, Math.ceil((tags.data?.total ?? 0) / TAG_PAGE));

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
        <FormField id="tag-scope" label={t("taxEngine.setup.scope")} className="gap-1 sm:w-48">
          <Select aria-label={t("taxEngine.setup.scope")} dir={i18n.dir()} value={scope} onValueChange={(value) => { setScope(value); setPicked([]); setPage(1); }} options={(["menu_item", "inventory_item"] as const).map((value) => ({ value, label: t(`taxEngine.setup.scopes.${value}`) }))} />
        </FormField>
        <FormField id="tag-state" label={t("taxEngine.status")} className="gap-1 sm:w-40">
          <Select aria-label={t("taxEngine.status")} dir={i18n.dir()} value={state} onValueChange={(value) => { setState(value); setPage(1); }} options={(["all", "tagged", "untagged"] as const).map((value) => ({ value, label: t(`taxEngine.setup.tagStates.${value}`) }))} />
        </FormField>
        <FormField id="tag-q" label={t("taxEngine.search")} className="gap-1 sm:w-56">
          <Input id="tag-q" value={q} onChange={(event) => { setQ(event.target.value); setPage(1); }} />
        </FormField>
      </div>

      {canManage && (
        <div className="flex flex-col gap-2 rounded-card border border-border bg-surface p-3 sm:flex-row sm:items-end">
          <FormField id="tag-target" label={t("taxEngine.setup.tagWith")} className="gap-1 sm:w-64">
            <Select aria-label={t("taxEngine.setup.tagWith")} dir={i18n.dir()} value={target || "none"} onValueChange={(value) => setTarget(value === "none" ? "" : value)} options={[{ value: "none", label: t("taxEngine.setup.removeTag") }, ...(groups.data ?? []).map((row) => ({ value: row.id, label: pickLabel(row.name_ar, row.name_en, language, row.code) }))]} />
          </FormField>
          <Button
            disabled={!picked.length}
            isLoading={setTags.isPending}
            onClick={() => {
              setTags.mutate(
                { scope, item_ids: picked, special_group_id: target || null },
                {
                  onSuccess: () => {
                    toast.success(t("taxEngine.setup.tagged", { count: picked.length }));
                    setPicked([]);
                  },
                  onError: showError,
                },
              );
            }}
          >
            {t("taxEngine.setup.apply", { count: picked.length })}
          </Button>
        </div>
      )}

      {tags.isPending ? (
        <Skeleton className="h-60 rounded-card" />
      ) : tags.error ? (
        <AccountingLoadError error={tags.error} onRetry={() => void tags.refetch()} />
      ) : (
        <Panel title={t("taxEngine.setup.items")}>
          {items.length === 0 ? (
            <Empty>{t("taxEngine.setup.noItems")}</Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  {canManage && (
                    <TableHead className="w-10">
                      <Checkbox
                        aria-label={t("taxEngine.setup.pickAll")}
                        checked={items.length > 0 && items.every((row) => picked.includes(row.item_id))}
                        onCheckedChange={(checked) => setPicked(checked === true ? Array.from(new Set([...picked, ...items.map((row) => row.item_id)])) : picked.filter((id) => !items.some((row) => row.item_id === id)))}
                      />
                    </TableHead>
                  )}
                  <TableHead>{t("taxEngine.name")}</TableHead>
                  <TableHead>{t("taxEngine.setup.specialGroup")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((row) => (
                  <TableRow key={row.item_id}>
                    {canManage && (
                      <TableCell>
                        <Checkbox aria-label={row.item_name ?? row.name ?? ""} checked={picked.includes(row.item_id)} onCheckedChange={(checked) => setPicked(checked === true ? [...picked, row.item_id] : picked.filter((id) => id !== row.item_id))} />
                      </TableCell>
                    )}
                    <TableCell>{row.item_name ?? row.name ?? "—"}</TableCell>
                    <TableCell>{groupName(row.special_group_id) ? <Badge variant="info">{groupName(row.special_group_id)}</Badge> : <span className="text-fg-muted">—</span>}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          {pages > 1 && (
            <div className="flex items-center justify-between gap-2 border-t border-border px-4 py-3">
              <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>{t("outputTax.previous")}</Button>
              <span className="type-caption text-fg-secondary">{t("outputTax.pageOf", { page, pages })}</span>
              <Button size="sm" variant="outline" disabled={page >= pages} onClick={() => setPage(page + 1)}>{t("outputTax.next")}</Button>
            </div>
          )}
        </Panel>
      )}
    </div>
  );
}
