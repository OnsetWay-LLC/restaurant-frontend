import {
  useState,
} from "react";

import {
  Lock,
  MapPin,
  Pin,
  Plus,
  Star,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  formatDate,
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  ConfirmDialog,
  FormField,
  Input,
  RowActionsMenu,
  SegmentedControl,
  Select,
  Skeleton,
  Switch,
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
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  useMoney,
} from "../../lib/money";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  Section,
} from "../menu/menu-ui";

import {
  AddressGeoTag,
} from "../delivery/maps/AddressGeoTag";

import {
  BranchSelect,
  Fact,
} from "../pos/pos-ui";

import {
  CRM,
  useAddOccasion,
  useAddPreference,
  useAddresses,
  useAddVisit,
  useBranchName,
  useDeleteAddress,
  useDeleteNote,
  useDeleteOccasion,
  useDeletePreference,
  useNotes,
  useUpdatePreference,
  useOccasions,
  usePreferences,
  useSaveAddress,
  useSaveNote,
  useVisits,
  type Address,
  type Customer,
  type Note,
  type Preference,
} from "./crm-common";

import {
  useCrmErrorToast,
} from "./crm-errors";

import {
  addressBody,
  addressProblems,
  EMPTY_ADDRESS,
  isDuplicatePreference,
  localToIso,
  noteProblem,
  occasionBody,
  occasionDate,
  occasionProblems,
  OCCASION_TYPES,
  preferenceBody,
  preferencePatch,
  preferenceProblems,
  PREFERENCE_TYPES,
  SEVERITIES,
  SEVERITY_TONE,
  visitProblems,
  type AddressValues,
  type OccasionType,
  type OccasionValues,
  type PreferenceType,
  type PreferenceValues,
  type Severity,
} from "./crm-logic";

import {
  BranchField,
  EmptyLine,
  HealthBadge,
  TablePager,
  TableScroll,
} from "./crm-ui";

interface TabProps {
  customer: Customer;
  locked: boolean;
}

function Loading({
  query,
}: {
  query: { isPending: boolean; isError: boolean; error: unknown; refetch: () => unknown };
}) {
  if (query.isError) return <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />;

  return <Skeleton className="h-40 w-full" />;
}

/*
 * ------------------------------------------
 * Profile (§3)
 * ------------------------------------------
 */
export function ProfileTab({
  customer,
}: {
  customer: Customer;
}) {
  const { t } = useTranslation("restaurant/crm");
  const { format } = useMoney();
  const language = i18n.resolvedLanguage ?? "en";
  const date = (value: string | null | undefined) => (value ? formatDate(value, language) : "—");
  const number = (value: number | null | undefined) => (value === null || value === undefined ? "—" : value.toLocaleString(language));

  return (
    <div className="space-y-4">
      <Section title={t("profile.contact")}>
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Fact label={t("customer.email")} value={customer.email ? <bdi dir="ltr">{customer.email}</bdi> : "—"} />
          <Fact label={t("customer.dob")} value={date(customer.dob)} />
          <Fact label={t("customer.gender")} value={customer.gender ? t(`genders.${customer.gender}`) : "—"} />
          <Fact label={t("customer.source")} value={customer.acquisition_source ?? "—"} />
          <Fact label={t("customer.createdAt")} value={date(customer.created_at)} />
        </dl>
      </Section>
      <Section title={t("profile.activity")} description={t("profile.activityHint")}>
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Fact label={t("customer.orders")} value={number(customer.lifetime_orders)} />
          <Fact label={t("customer.spend")} value={format(customer.lifetime_spend)} />
          <Fact label={t("customers.health")} value={customer.segment_code ? <HealthBadge code={customer.segment_code} /> : "—"} />
          <Fact label={t("customer.firstOrder")} value={date(customer.first_order_at)} />
          <Fact label={t("customer.lastOrder")} value={date(customer.last_order_at)} />
          <Fact label={t("customer.churnRisk")} value={customer.churn_risk_score === null || customer.churn_risk_score === undefined ? "—" : t("customer.churnValue", { value: number(customer.churn_risk_score) })} />
          {customer.health_orders_90d !== undefined && <Fact label={t("customer.orders90")} value={number(customer.health_orders_90d)} />}
          {customer.health_spend_90d !== undefined && <Fact label={t("customer.spend90")} value={format(customer.health_spend_90d)} />}
        </dl>
      </Section>
      <Section title={t("profile.consent")}>
        <dl className="grid gap-4 sm:grid-cols-3">
          <Fact label={t("consent.recordedAt")} value={customer.consent_recorded_at ? formatDateTime(customer.consent_recorded_at, language) : "—"} />
          <Fact label={t("consent.source")} value={customer.consent_source ? t(`consentSources.${customer.consent_source}`, { defaultValue: customer.consent_source }) : "—"} />
          <Fact label={t("consent.versionLabel")} value={customer.consent_version ? <bdi dir="ltr">{customer.consent_version}</bdi> : "—"} />
        </dl>
      </Section>
    </div>
  );
}

/*
 * ------------------------------------------
 * Preferences and allergies (§4). Edit = PATCH
 * (X1 §9); the type itself stays.
 * ------------------------------------------
 */
function preferenceValuesOf(row: Preference): PreferenceValues {
  return { preference_type: row.preference_type, value: row.value ?? "", severity: row.severity ?? "", notes: row.notes ?? "" };
}

function PreferenceSheet({
  customer,
  existing,
  editing,
  onClose,
}: {
  customer: Customer;
  existing: { id?: string; preference_type: string; value: string }[];
  editing?: Preference | null;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/crm");
  const showError = useCrmErrorToast();
  const add = useAddPreference();
  const update = useUpdatePreference();
  const before = editing ? preferenceValuesOf(editing) : null;
  const [values, setValues] = useState<PreferenceValues>(before ?? { preference_type: "allergy", value: "", severity: "", notes: "" });
  const [tried, setTried] = useState(false);
  const problems = preferenceProblems(values);
  const duplicate = isDuplicatePreference(existing, values, editing?.id);
  const patch = before ? preferencePatch(values, before) : null;
  const dirty = patch ? Object.keys(patch).length > 0 : Boolean(values.value || values.notes);
  const shown = (key: keyof PreferenceValues) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t(editing ? "preferences.editTitle" : "preferences.addTitle")}
      description={t("preferences.addHint")}
      submitLabel={t(editing ? "common.save" : "common.add")}
      submitDisabled={Boolean(editing) && !dirty}
      isSubmitting={add.isPending || update.isPending}
      isDirty={dirty}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length || duplicate) return;

        try {
          if (editing && patch) {
            await update.mutateAsync({ id: customer.id, prefId: editing.id, body: patch });
            toast.success(t("preferences.saved"));
          } else {
            await add.mutateAsync({ id: customer.id, body: preferenceBody(values) });
            toast.success(t("preferences.added"));
          }

          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="crm-pref-type" label={t("preferences.type")} description={editing ? t("preferences.typeLocked") : undefined}>
        <SegmentedControl
          disabled={Boolean(editing)}
          aria-label={t("preferences.type")}
          dir={i18n.dir()}
          value={values.preference_type}
          onValueChange={(value) => setValues({ ...values, preference_type: value as PreferenceType })}
          options={PREFERENCE_TYPES.map((type) => ({ value: type, label: t(`preferenceTypes.${type}`) }))}
        />
      </FormField>
      <FormField id="crm-pref-value" label={t(`preferences.valueLabel.${values.preference_type}`)} required error={shown("value") ?? (tried && duplicate ? t("errors.preferenceDuplicate") : undefined)}>
        <Input id="crm-pref-value" maxLength={200} value={values.value} onChange={(event) => setValues({ ...values, value: event.target.value })} />
      </FormField>
      {values.preference_type === "allergy" && (
        <FormField id="crm-pref-severity" label={t("preferences.severity")} required error={shown("severity")}>
          <Select
            aria-label={t("preferences.severity")}
            dir={i18n.dir()}
            value={values.severity || undefined}
            isInvalid={Boolean(shown("severity"))}
            placeholder={t("preferences.chooseSeverity")}
            onValueChange={(value) => setValues({ ...values, severity: value as Severity })}
            options={SEVERITIES.map((severity) => ({ value: severity, label: t(`severities.${severity}`) }))}
          />
        </FormField>
      )}
      <FormField id="crm-pref-notes" label={t("preferences.notes")} error={shown("notes")}>
        <Textarea id="crm-pref-notes" rows={2} maxLength={500} value={values.notes} onChange={(event) => setValues({ ...values, notes: event.target.value })} />
      </FormField>
    </FormSheet>
  );
}

export function PreferencesTab({
  customer,
  locked,
}: TabProps) {
  const { t } = useTranslation("restaurant/crm");
  const showError = useCrmErrorToast();
  const canManage = useCan(CRM.preferenceManage) && !locked;
  const query = usePreferences(customer.id);
  const remove = useDeletePreference();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Preference | null>(null);
  const [deleting, setDeleting] = useState<{ id: string; value: string } | null>(null);
  const rows = query.data ?? [];

  if (!query.data || query.isPlaceholderData) return <Loading query={query} />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="type-caption text-fg-secondary">{t("preferences.hintEdit")}</p>
        {canManage && (
          <Button onClick={() => setAdding(true)}>
            <Plus aria-hidden="true" className="size-4" />
            {t("preferences.add")}
          </Button>
        )}
      </div>
      {PREFERENCE_TYPES.map((type) => {
        const group = rows.filter((row) => row.preference_type === type);

        return (
          <Section key={type} title={t(`preferenceTypes.${type}`)}>
            {group.length === 0 ? (
              <p className="type-body-sm text-fg-secondary">{t("preferences.none")}</p>
            ) : (
              <ul className="divide-y divide-border">
                {group.map((row) => (
                  <li key={row.id} className="flex items-start justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 type-body-sm font-medium text-fg">
                        <bdi>{row.value}</bdi>
                        {row.severity && <Badge variant={SEVERITY_TONE[row.severity]}>{t(`severities.${row.severity}`)}</Badge>}
                      </p>
                      {row.notes && <p className="type-caption text-fg-secondary">{row.notes}</p>}
                    </div>
                    {canManage && (
                      <div className="flex shrink-0 gap-1">
                        <Button size="sm" variant="ghost" onClick={() => setEditing(row)}>
                          {t("common.edit")}
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setDeleting({ id: row.id, value: row.value })}>
                          {t("common.delete")}
                        </Button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Section>
        );
      })}

      {adding && <PreferenceSheet customer={customer} existing={rows} onClose={() => setAdding(false)} />}
      {editing && <PreferenceSheet key={editing.id} customer={customer} existing={rows} editing={editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <ConfirmDialog
          open
          onOpenChange={() => setDeleting(null)}
          title={t("preferences.deleteTitle", { value: deleting.value })}
          description={t("preferences.deleteHint")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("common.delete")}
          confirmLoadingLabel={t("common.saving")}
          onConfirm={async () => {
            await remove.mutateAsync({ id: customer.id, prefId: deleting.id });
            toast.success(t("preferences.deleted"));
          }}
          onConfirmError={showError}
        />
      )}
    </div>
  );
}

/*
 * ------------------------------------------
 * Addresses (§5) — the default comes first.
 * ------------------------------------------
 */
function addressValues(row: Address): AddressValues {
  const str = (value: string | number | null | undefined) => (value === null || value === undefined ? "" : String(value));

  return {
    label: str(row.label),
    line1: str(row.line1),
    line2: str(row.line2),
    city: str(row.city),
    area: str(row.area),
    building: str(row.building),
    notes: str(row.notes),
    latitude: str(row.latitude),
    longitude: str(row.longitude),
    is_default: row.is_default,
  };
}

function AddressSheet({
  customer,
  address,
  isFirst,
  onClose,
}: {
  customer: Customer;
  address: Address | null;
  isFirst: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/crm");
  const showError = useCrmErrorToast();
  const save = useSaveAddress();
  const before = address ? addressValues(address) : undefined;
  const [values, setValues] = useState<AddressValues>(before ?? { ...EMPTY_ADDRESS, is_default: isFirst });
  const [tried, setTried] = useState(false);
  const problems = addressProblems(values);
  const body = addressBody(values, before);
  const dirty = Object.keys(body).length > 0;
  const shown = (key: keyof AddressValues) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);
  const field = (key: Exclude<keyof AddressValues, "is_default">, max: number, extra?: { dir?: "ltr"; inputMode?: "decimal" }) => (
    <FormField id={`crm-address-${key}`} label={t(`addresses.fields.${key}`)} required={key === "line1"} error={shown(key)}>
      <Input id={`crm-address-${key}`} maxLength={max} value={values[key]} dir={extra?.dir} inputMode={extra?.inputMode} onChange={(event) => setValues({ ...values, [key]: event.target.value })} />
    </FormField>
  );

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t(address ? "addresses.editTitle" : "addresses.addTitle")}
      submitLabel={t(address ? "common.save" : "common.add")}
      submitDisabled={Boolean(address) && !dirty}
      isSubmitting={save.isPending}
      isDirty={dirty}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          await save.mutateAsync({ id: customer.id, addressId: address?.id, body });
          toast.success(t(address ? "addresses.saved" : "addresses.added"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      {field("label", 30)}
      {field("line1", 200)}
      {field("line2", 100)}
      <div className="grid gap-4 sm:grid-cols-3">
        {field("city", 100)}
        {field("area", 100)}
        {field("building", 100)}
      </div>
      <FormField id="crm-address-notes" label={t("addresses.fields.notes")} error={shown("notes")}>
        <Textarea id="crm-address-notes" rows={2} maxLength={300} value={values.notes} onChange={(event) => setValues({ ...values, notes: event.target.value })} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        {field("latitude", 20, { dir: "ltr", inputMode: "decimal" })}
        {field("longitude", 20, { dir: "ltr", inputMode: "decimal" })}
      </div>
      <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3 type-body-sm text-fg">
        <span>
          {t("addresses.makeDefault")}
          <span className="block type-caption text-fg-secondary">{t("addresses.makeDefaultHint")}</span>
        </span>
        <Switch checked={values.is_default} disabled={isFirst && !address} onCheckedChange={(value) => setValues({ ...values, is_default: value })} />
      </label>
    </FormSheet>
  );
}

export function AddressesTab({
  customer,
  locked,
}: TabProps) {
  const { t } = useTranslation("restaurant/crm");
  const showError = useCrmErrorToast();
  const canManage = useCan(CRM.addressManage) && !locked;
  const query = useAddresses(customer.id);
  const save = useSaveAddress();
  const remove = useDeleteAddress();
  const [editing, setEditing] = useState<Address | "new" | null>(null);
  const [deleting, setDeleting] = useState<Address | null>(null);
  const rows = [...(query.data ?? [])].sort((a, b) => Number(b.is_default) - Number(a.is_default));

  if (!query.data || query.isPlaceholderData) return <Loading query={query} />;

  return (
    <div className="space-y-4">
      {canManage && (
        <div className="flex justify-end">
          <Button onClick={() => setEditing("new")}>
            <Plus aria-hidden="true" className="size-4" />
            {t("addresses.add")}
          </Button>
        </div>
      )}
      {rows.length === 0 ? (
        <EmptyLine>{t("addresses.empty")}</EmptyLine>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {rows.map((row) => (
            <li key={row.id} className="flex items-start justify-between gap-3 rounded-card border border-border bg-surface p-4">
              <div className="flex min-w-0 gap-3">
                <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-fg-secondary" />
                <div className="min-w-0 space-y-1">
                  <p className="flex flex-wrap items-center gap-2 type-body-sm font-semibold text-fg">
                    <bdi>{row.label || t("addresses.untitled")}</bdi>
                    {row.is_default && <Badge variant="success">{t("addresses.default")}</Badge>}
                  </p>
                  <p className="type-body-sm text-fg"><bdi>{[row.line1, row.line2].filter(Boolean).join("، ")}</bdi></p>
                  <p className="type-caption text-fg-secondary"><bdi>{[row.building, row.area, row.city].filter(Boolean).join("، ")}</bdi></p>
                  {row.notes && <p className="type-caption text-fg-secondary">{row.notes}</p>}
                  <AddressGeoTag addressId={row.id} latitude={row.latitude} longitude={row.longitude} />
                </div>
              </div>
              {canManage && (
                <RowActionsMenu
                  label={t("addresses.actions")}
                  dir={i18n.dir()}
                  items={[
                    { id: "edit", label: t("common.edit"), onSelect: () => setEditing(row) },
                    ...(!row.is_default
                      ? [{
                          id: "default",
                          label: t("addresses.setDefault"),
                          icon: <Star aria-hidden="true" className="size-4" />,
                          onSelect: () => {
                            void save
                              .mutateAsync({ id: customer.id, addressId: row.id, body: { is_default: true } })
                              .then(() => toast.success(t("addresses.defaultSet")))
                              .catch(showError);
                          },
                        }]
                      : []),
                    { id: "delete", label: t("common.delete"), destructive: true, separatorBefore: true, onSelect: () => setDeleting(row) },
                  ]}
                />
              )}
            </li>
          ))}
        </ul>
      )}

      {editing && <AddressSheet customer={customer} address={editing === "new" ? null : editing} isFirst={rows.length === 0} onClose={() => setEditing(null)} />}
      {deleting && (
        <ConfirmDialog
          open
          onOpenChange={() => setDeleting(null)}
          title={t("addresses.deleteTitle")}
          description={t("addresses.deleteHint")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("common.delete")}
          confirmLoadingLabel={t("common.saving")}
          onConfirm={async () => {
            await remove.mutateAsync({ id: customer.id, addressId: deleting.id });
            toast.success(t("addresses.deleted"));
          }}
          onConfirmError={showError}
        />
      )}
    </div>
  );
}

/*
 * ------------------------------------------
 * Notes (§6). "Managers only" notes reach only
 * those with crm.note.manage (the server filters).
 * ------------------------------------------
 */
function NoteSheet({
  customer,
  note,
  onClose,
}: {
  customer: Customer;
  note: Note | null;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/crm");
  const showError = useCrmErrorToast();
  const save = useSaveNote();
  const [body, setBody] = useState(note?.body ?? "");
  const [visibility, setVisibility] = useState<"all" | "managers">(note?.visibility ?? "all");
  const [pinned, setPinned] = useState(note?.is_pinned ?? false);
  const [tried, setTried] = useState(false);
  const problem = noteProblem(body);
  const patch: Record<string, unknown> = note
    ? {
        ...(body.trim() !== note.body ? { body: body.trim() } : {}),
        ...(visibility !== note.visibility ? { visibility } : {}),
        ...(pinned !== note.is_pinned ? { is_pinned: pinned } : {}),
      }
    : { body: body.trim(), visibility, is_pinned: pinned };
  const dirty = note ? Object.keys(patch).length > 0 : Boolean(body.trim());

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t(note ? "notes.editTitle" : "notes.addTitle")}
      submitLabel={t(note ? "common.save" : "common.add")}
      submitDisabled={Boolean(note) && !dirty}
      isSubmitting={save.isPending}
      isDirty={dirty}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (problem) return;

        try {
          await save.mutateAsync({ id: customer.id, noteId: note?.id, body: patch });
          toast.success(t(note ? "notes.saved" : "notes.added"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="crm-note-body" label={t("notes.body")} required error={tried && problem ? t(problem) : undefined}>
        <Textarea id="crm-note-body" rows={5} maxLength={1000} value={body} onChange={(event) => setBody(event.target.value)} />
      </FormField>
      <FormField id="crm-note-visibility" label={t("notes.visibility")}>
        <SegmentedControl
          aria-label={t("notes.visibility")}
          dir={i18n.dir()}
          value={visibility}
          onValueChange={(value) => setVisibility(value as "all" | "managers")}
          options={[{ value: "all", label: t("notes.visibleAll") }, { value: "managers", label: t("notes.visibleManagers") }]}
        />
      </FormField>
      <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3 type-body-sm text-fg">
        <span>{t("notes.pin")}</span>
        <Switch checked={pinned} onCheckedChange={setPinned} />
      </label>
    </FormSheet>
  );
}

export function NotesTab({
  customer,
  locked,
}: TabProps) {
  const { t } = useTranslation("restaurant/crm");
  const language = i18n.resolvedLanguage ?? "en";
  const showError = useCrmErrorToast();
  const canManage = useCan(CRM.noteManage);
  const query = useNotes(customer.id);
  const save = useSaveNote();
  const remove = useDeleteNote();
  const [filter, setFilter] = useState<"all" | "managers">("all");
  const [editing, setEditing] = useState<Note | "new" | null>(null);
  const [deleting, setDeleting] = useState<Note | null>(null);
  const writable = canManage && !locked;
  const rows = [...(query.data ?? [])]
    .filter((row) => filter === "all" || row.visibility === "managers")
    .sort((a, b) => Number(b.is_pinned) - Number(a.is_pinned) || b.created_at.localeCompare(a.created_at));

  if (!query.data || query.isPlaceholderData) return <Loading query={query} />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {canManage ? (
          <SegmentedControl
            aria-label={t("notes.filter")}
            dir={i18n.dir()}
            size="sm"
            value={filter}
            onValueChange={(value) => setFilter(value as "all" | "managers")}
            options={[{ value: "all", label: t("notes.filterAll") }, { value: "managers", label: t("notes.filterManagers") }]}
          />
        ) : (
          <span />
        )}
        {writable && (
          <Button onClick={() => setEditing("new")}>
            <Plus aria-hidden="true" className="size-4" />
            {t("notes.add")}
          </Button>
        )}
      </div>
      {rows.length === 0 ? (
        <EmptyLine>{t("notes.empty")}</EmptyLine>
      ) : (
        <ul className="space-y-3">
          {rows.map((row) => (
            <li key={row.id} className="rounded-card border border-border bg-surface p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {row.is_pinned && <Badge variant="primary"><Pin aria-hidden="true" className="me-1 size-3" />{t("notes.pinned")}</Badge>}
                    {row.visibility === "managers" && <Badge variant="warning"><Lock aria-hidden="true" className="me-1 size-3" />{t("notes.visibleManagers")}</Badge>}
                  </div>
                  <p className="whitespace-pre-line type-body-sm text-fg">{row.body}</p>
                  <p className="type-caption text-fg-secondary">
                    {row.created_by_name ? `${row.created_by_name} · ` : ""}
                    <bdi>{formatDateTime(row.created_at, language)}</bdi>
                  </p>
                </div>
                {writable && (
                  <RowActionsMenu
                    label={t("notes.actions")}
                    dir={i18n.dir()}
                    items={[
                      { id: "edit", label: t("common.edit"), onSelect: () => setEditing(row) },
                      {
                        id: "pin",
                        label: t(row.is_pinned ? "notes.unpin" : "notes.pin"),
                        onSelect: () => {
                          void save.mutateAsync({ id: customer.id, noteId: row.id, body: { is_pinned: !row.is_pinned } }).catch(showError);
                        },
                      },
                      { id: "delete", label: t("common.delete"), destructive: true, separatorBefore: true, onSelect: () => setDeleting(row) },
                    ]}
                  />
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {editing && <NoteSheet customer={customer} note={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <ConfirmDialog
          open
          onOpenChange={() => setDeleting(null)}
          title={t("notes.deleteTitle")}
          description={t("notes.deleteHint")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("common.delete")}
          confirmLoadingLabel={t("common.saving")}
          onConfirm={async () => {
            await remove.mutateAsync({ id: customer.id, noteId: deleting.id });
            toast.success(t("notes.deleted"));
          }}
          onConfirmError={showError}
        />
      )}
    </div>
  );
}

/*
 * ------------------------------------------
 * Occasions (§7)
 * ------------------------------------------
 */
function OccasionSheet({
  customer,
  onClose,
}: {
  customer: Customer;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/crm");
  const language = i18n.resolvedLanguage ?? "en";
  const showError = useCrmErrorToast();
  const add = useAddOccasion();
  const [values, setValues] = useState<OccasionValues>({ occasion_type: "birthday", month: "", day: "", year: "", label: "" });
  const [tried, setTried] = useState(false);
  const problems = occasionProblems(values);
  const shown = (key: keyof OccasionValues) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);
  const months = Array.from({ length: 12 }, (_, index) => ({ value: String(index + 1), label: new Intl.DateTimeFormat(language, { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2000, index, 1))) }));

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("occasions.addTitle")}
      description={t("occasions.addHint")}
      submitLabel={t("common.add")}
      isSubmitting={add.isPending}
      isDirty={Boolean(values.month || values.day || values.label)}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          await add.mutateAsync({ id: customer.id, body: occasionBody(values) });
          toast.success(t("occasions.added"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="crm-occasion-type" label={t("occasions.type")}>
        <SegmentedControl
          aria-label={t("occasions.type")}
          dir={i18n.dir()}
          value={values.occasion_type}
          onValueChange={(value) => setValues({ ...values, occasion_type: value as OccasionType })}
          options={OCCASION_TYPES.map((type) => ({ value: type, label: t(`occasionTypes.${type}`) }))}
        />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-3">
        <FormField id="crm-occasion-day" label={t("occasions.day")} required error={shown("day")}>
          <Input id="crm-occasion-day" inputMode="numeric" dir="ltr" maxLength={2} value={values.day} onChange={(event) => setValues({ ...values, day: event.target.value })} />
        </FormField>
        <FormField id="crm-occasion-month" label={t("occasions.month")} required error={shown("month")}>
          <Select aria-label={t("occasions.month")} dir={i18n.dir()} value={values.month || undefined} isInvalid={Boolean(shown("month"))} placeholder={t("occasions.chooseMonth")} onValueChange={(value) => setValues({ ...values, month: value })} options={months} />
        </FormField>
        <FormField id="crm-occasion-year" label={t("occasions.year")} description={t("occasions.yearHint")} error={shown("year")}>
          <Input id="crm-occasion-year" inputMode="numeric" dir="ltr" maxLength={4} value={values.year} onChange={(event) => setValues({ ...values, year: event.target.value })} />
        </FormField>
      </div>
      <FormField id="crm-occasion-label" label={t("occasions.label")} error={shown("label")}>
        <Input id="crm-occasion-label" maxLength={100} value={values.label} onChange={(event) => setValues({ ...values, label: event.target.value })} />
      </FormField>
    </FormSheet>
  );
}

export function OccasionsTab({
  customer,
  locked,
}: TabProps) {
  const { t } = useTranslation("restaurant/crm");
  const language = i18n.resolvedLanguage ?? "en";
  const showError = useCrmErrorToast();
  const canManage = useCan(CRM.occasionManage) && !locked;
  const query = useOccasions(customer.id);
  const remove = useDeleteOccasion();
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const rows = [...(query.data ?? [])].sort((a, b) => a.month - b.month || a.day - b.day);

  if (!query.data || query.isPlaceholderData) return <Loading query={query} />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="type-caption text-fg-secondary">{t("occasions.hint")}</p>
        {canManage && (
          <Button onClick={() => setAdding(true)}>
            <Plus aria-hidden="true" className="size-4" />
            {t("occasions.add")}
          </Button>
        )}
      </div>
      {rows.length === 0 ? (
        <EmptyLine>{t("occasions.empty")}</EmptyLine>
      ) : (
        <ul className="divide-y divide-border rounded-card border border-border bg-surface">
          {rows.map((row) => (
            <li key={row.id} className="flex items-center justify-between gap-3 p-3">
              <div className="min-w-0">
                <p className="type-body-sm font-medium text-fg">{row.label || t(`occasionTypes.${row.occasion_type}`)}</p>
                <p className="type-caption text-fg-secondary">
                  {row.label ? `${t(`occasionTypes.${row.occasion_type}`)} · ` : ""}
                  {occasionDate(row.month, row.day, row.year, language)}
                </p>
              </div>
              {canManage && (
                <Button size="sm" variant="ghost" onClick={() => setDeleting(row.id)}>
                  {t("common.delete")}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}

      {adding && <OccasionSheet customer={customer} onClose={() => setAdding(false)} />}
      {deleting && (
        <ConfirmDialog
          open
          onOpenChange={() => setDeleting(null)}
          title={t("occasions.deleteTitle")}
          description={t("occasions.deleteHint")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("common.delete")}
          confirmLoadingLabel={t("common.saving")}
          onConfirm={async () => {
            await remove.mutateAsync({ id: customer.id, occasionId: deleting });
            toast.success(t("occasions.deleted"));
          }}
          onConfirmError={showError}
        />
      )}
    </div>
  );
}

/*
 * ------------------------------------------
 * Visits (§8). Order visits come from the POS;
 * a manual visit has no order.
 * ------------------------------------------
 */
function VisitSheet({
  customer,
  onClose,
}: {
  customer: Customer;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/crm");
  const showError = useCrmErrorToast();
  const add = useAddVisit();
  const [values, setValues] = useState({ branch_id: "", party_size: "", checked_in_at: "" });
  const [tried, setTried] = useState(false);
  const problems = visitProblems(values, new Date());
  const shown = (key: keyof typeof values) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("visits.addTitle")}
      description={t("visits.addHint")}
      submitLabel={t("common.add")}
      isSubmitting={add.isPending}
      isDirty={Boolean(values.branch_id || values.party_size || values.checked_in_at)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          await add.mutateAsync({
            id: customer.id,
            body: {
              branch_id: values.branch_id,
              ...(values.party_size.trim() ? { party_size: Number(values.party_size) } : {}),
              ...(localToIso(values.checked_in_at) ? { checked_in_at: localToIso(values.checked_in_at) } : {}),
            },
          });
          toast.success(t("visits.added"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="crm-visit-branch" label={t("common.branch")} required error={shown("branch_id")}>
        <BranchField id="crm-visit-branch" label={t("common.branch")} value={values.branch_id} invalid={Boolean(shown("branch_id"))} onChange={(branch_id) => setValues({ ...values, branch_id })} />
      </FormField>
      <FormField id="crm-visit-size" label={t("visits.partySize")} error={shown("party_size")}>
        <Input id="crm-visit-size" inputMode="numeric" dir="ltr" maxLength={3} value={values.party_size} onChange={(event) => setValues({ ...values, party_size: event.target.value })} />
      </FormField>
      <FormField id="crm-visit-at" label={t("visits.checkedIn")} description={t("visits.checkedInHint")} error={shown("checked_in_at")}>
        <Input id="crm-visit-at" type="datetime-local" dir="ltr" value={values.checked_in_at} onChange={(event) => setValues({ ...values, checked_in_at: event.target.value })} />
      </FormField>
    </FormSheet>
  );
}

const VISIT_LIMIT = 25;

export function VisitsTab({
  customer,
  locked,
}: TabProps) {
  const { t } = useTranslation("restaurant/crm");
  const language = i18n.resolvedLanguage ?? "en";
  const canCreate = useCan(CRM.visitCreate) && !locked;
  const branchName = useBranchName();
  const [branch, setBranch] = useState("");
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);
  const query = useVisits(customer.id, { branch_id: branch || undefined, page, limit: VISIT_LIMIT });
  const rows = query.data?.items ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <BranchSelect
          withAll
          value={branch}
          onChange={(next) => {
            setBranch(next);
            setPage(1);
          }}
        />
        {canCreate && (
          <Button onClick={() => setAdding(true)}>
            <Plus aria-hidden="true" className="size-4" />
            {t("visits.add")}
          </Button>
        )}
      </div>
      {!query.data ? (
        <Loading query={query} />
      ) : rows.length === 0 ? (
        <EmptyLine>{t("visits.empty")}</EmptyLine>
      ) : (
        <TableScroll>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("visits.checkedIn")}</TableHead>
                <TableHead>{t("common.branch")}</TableHead>
                <TableHead>{t("visits.kind")}</TableHead>
                <TableHead className="text-end">{t("visits.partySize")}</TableHead>
                <TableHead>{t("visits.checkedOut")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id} className={row.is_voided ? "opacity-60" : undefined}>
                  <TableCell><bdi>{formatDateTime(row.checked_in_at, language)}</bdi></TableCell>
                  <TableCell><bdi>{branchName(row.branch_id, row.branch_name)}</bdi></TableCell>
                  <TableCell>
                    <span className="flex flex-wrap items-center gap-1.5">
                      {row.order_id ? t("visits.fromOrder") : t("visits.manual")}
                      {row.channel && <Badge variant="neutral">{t(`channels.${row.channel}`, { defaultValue: row.channel })}</Badge>}
                      {row.is_voided && <Badge variant="danger">{t("visits.voided")}</Badge>}
                    </span>
                  </TableCell>
                  <TableCell className="text-end tabular-nums">{row.party_size ?? "—"}</TableCell>
                  <TableCell>{row.checked_out_at ? <bdi>{formatDateTime(row.checked_out_at, language)}</bdi> : "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableScroll>
      )}
      <TablePager page={page} total={query.data?.total ?? 0} limit={VISIT_LIMIT} onPage={setPage} />
      {adding && <VisitSheet customer={customer} onClose={() => setAdding(false)} />}
    </div>
  );
}
