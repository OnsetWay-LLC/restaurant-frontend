import {
  useMemo,
  useState,
} from "react";

import {
  AlertTriangle,
  EyeOff,
  Plus,
  ShieldAlert,
  Trash2,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  CheckboxList,
  ConfirmDialog,
  FormField,
  IconButton,
  InfoBanner,
  SegmentedControl,
  Select,
  Skeleton,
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
} from "../../../lib/use-list-url-state";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  useRoleCatalog,
} from "../users/users.queries";

import {
  FIELD_ACCESS,
  FIELD_RESOURCES,
  GOV,
  accessAllowed,
  findField,
  groupFields,
  humanizeField,
  labelIn,
  maskPreview,
  resourceKey,
  ruleRequests,
  type CatalogField,
  type FieldAccess,
  type FieldResource,
  type FieldRule,
} from "./governance-logic";

import {
  useCreateFieldRule,
  useDeleteFieldRule,
  useFieldResources,
  useFieldRules,
  useUpdateFieldRule,
} from "./governance.queries";

/*
 * ==========================================
 * FIELD ACCESS — /security/field-permissions
 * ==========================================
 *
 * W5 §3.1 + catalog (2026-11-15): for a role,
 * a sensitive field can be hidden, masked
 * ("••34", text fields only) or read only,
 * enforced by the server on every screen. The
 * owner is never limited. Fields are picked
 * from the server's catalog by name — the
 * technical key is never typed nor shown.
 * A rule whose field the catalog doesn't know
 * (field_known: false) hides nothing and is
 * flagged.
 */
const ALL = "__all__";

function useRoles() {
  const roles = useRoleCatalog(true);
  const list = (roles.data ?? []).filter((role) => role.code !== "OWNER");

  return { list, nameOf: (id: string) => (roles.data ?? []).find((role) => role.id === id)?.name ?? "—" };
}

function useCatalog() {
  const { t } = useTranslation("restaurant/security");
  const language = i18n.resolvedLanguage ?? "en";
  const query = useFieldResources();
  const resources = useMemo<FieldResource[]>(
    () => (query.data?.length ? query.data : FIELD_RESOURCES.map((key) => ({ key, labelAr: null, labelEn: null, fields: [] }))),
    [query.data],
  );

  const resourceLabel = (key: string) => {
    const entry = resources.find((row) => row.key === key);

    return (entry && labelIn(entry, language)) ?? t(`fields.resources.${resourceKey(key)}`, { defaultValue: key });
  };

  const fieldLabel = (resource: string, name: string) => {
    const field = findField(resources, resource, name);

    return (field && labelIn(field, language)) ?? humanizeField(name);
  };

  return { query, resources, resourceLabel, fieldLabel, language };
}

function SensitiveBadge() {
  const { t } = useTranslation("restaurant/security");

  return (
    <Badge variant="warning">
      <ShieldAlert aria-hidden="true" className="size-3" />
      {t("fields.sensitive")}
    </Badge>
  );
}

function AddRuleSheet({ existing, onClose }: { existing: readonly FieldRule[]; onClose: () => void }) {
  const { t } = useTranslation("restaurant/security");
  const catalog = useCatalog();
  const roles = useRoles();
  const create = useCreateFieldRule();
  const showError = useErrorToast();
  const [resource, setResource] = useState("");
  const [fields, setFields] = useState<string[]>([]);
  const [roleIds, setRoleIds] = useState<string[]>([]);
  const [access, setAccess] = useState<FieldAccess>("hidden");
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const entry = catalog.resources.find((row) => row.key === resource);
  const groups = groupFields(entry?.fields ?? []);
  const picked = fields.map((name) => findField(catalog.resources, resource, name));
  const maskOk = accessAllowed("masked", picked);
  const accessOk = accessAllowed(access, picked);
  const pickedFields = picked.filter((field): field is CatalogField => field !== null);
  const roleNames = roleIds.map(roles.nameOf);
  const fieldNames = pickedFields.map((field) => labelIn(field, catalog.language) ?? humanizeField(field.name));

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("fields.addTitle")}
      description={t("fields.addHint")}
      submitLabel={t("fields.add")}
      isSubmitting={busy}
      isDirty={Boolean(resource || fields.length || roleIds.length || note)}
      onSubmit={async () => {
        setTried(true);

        if (!resource || !fields.length || !roleIds.length || !accessOk) return;

        const { bodies, skipped } = ruleRequests(resource, fields, roleIds, access, note, existing);

        if (!bodies.length) {
          toast.info(t("fields.allExist"));

          return;
        }

        setBusy(true);
        let added = 0;

        try {
          for (const body of bodies) {
            await create.mutateAsync(body);
            added += 1;
          }

          toast.success(skipped ? t("fields.addedSome", { count: added, skipped }) : t("fields.addedMany", { count: added }));
          onClose();
        } catch (error) {
          if (added) toast.info(t("fields.addedPartly", { count: added }));
          showError(error);
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="space-y-4">
        <FormField id="field-resource" label={t("fields.resource")} required error={tried && !resource ? t("fields.errors.resourceRequired") : undefined}>
          <Select
            aria-label={t("fields.resource")}
            dir={i18n.dir()}
            value={resource}
            placeholder={t("fields.chooseResource")}
            onValueChange={(value) => {
              setResource(value);
              setFields([]);
            }}
            options={catalog.resources.map((row) => ({ value: row.key, label: catalog.resourceLabel(row.key) }))}
          />
        </FormField>

        <FormField id="field-names" label={t("fields.fieldsLabel")} description={t("fields.fieldsHint")} required error={tried && !fields.length ? t("fields.errors.fieldRequired") : undefined}>
          {!resource ? (
            <p className="type-body-sm text-fg-secondary">{t("fields.pickResourceFirst")}</p>
          ) : catalog.query.isPending ? (
            <Skeleton className="h-24 w-full" />
          ) : groups.length === 0 ? (
            <InfoBanner tone="warning" title={t("fields.noCatalog")} description={t("fields.noCatalogHint")} />
          ) : (
            <div className="space-y-3">
              {groups.map((group) => (
                <div key={group.group} className="space-y-1">
                  <p className="type-caption font-semibold text-fg-secondary">{t(`fields.groups.${group.group}`, { defaultValue: humanizeField(group.group) })}</p>
                  <CheckboxList
                    aria-label={t(`fields.groups.${group.group}`, { defaultValue: group.group })}
                    options={group.fields.map((field) => ({
                      value: field.name,
                      label: (
                        <span className="inline-flex flex-wrap items-center gap-2">
                          <bdi>{labelIn(field, catalog.language) ?? humanizeField(field.name)}</bdi>
                          {field.sensitive && <SensitiveBadge />}
                        </span>
                      ),
                      hint: t(`fields.types.${field.type}`),
                    }))}
                    value={fields.filter((name) => group.fields.some((field) => field.name === name))}
                    onValueChange={(next) => setFields([...fields.filter((name) => !group.fields.some((field) => field.name === name)), ...next])}
                  />
                </div>
              ))}
            </div>
          )}
        </FormField>

        <FormField id="field-roles" label={t("fields.rolesLabel")} description={t("fields.rolesHint")} required error={tried && !roleIds.length ? t("fields.errors.roleRequired") : undefined}>
          <CheckboxList
            aria-label={t("fields.rolesLabel")}
            options={roles.list.map((role) => ({ value: role.id, label: role.name }))}
            value={roleIds}
            onValueChange={setRoleIds}
            className="max-h-56 overflow-y-auto"
          />
        </FormField>

        <FormField
          id="field-access"
          label={t("fields.access")}
          description={maskOk ? t(`fields.accessHint.${access}`) : t("fields.maskTextOnly")}
          error={tried && !accessOk ? t("fields.errors.notMaskable") : undefined}
        >
          <SegmentedControl
            aria-label={t("fields.access")}
            value={access}
            onValueChange={(value) => setAccess(value as FieldAccess)}
            options={FIELD_ACCESS.map((value) => ({ value, label: t(`fields.accessLabel.${value}`), disabled: value === "masked" && !maskOk }))}
          />
        </FormField>

        {pickedFields.length > 0 && roleNames.length > 0 && accessOk && (
          <InfoBanner
            tone="info"
            title={t("fields.previewTitle")}
            description={
              <span className="block space-y-1">
                {pickedFields.map((field, index) => (
                  <span key={field.name} className="block">
                    {t(`fields.preview.${access}`, {
                      roles: roleNames.join("، "),
                      field: fieldNames[index],
                      sample: maskPreview(field.type),
                    })}
                  </span>
                ))}
              </span>
            }
          />
        )}

        <FormField id="field-note" label={t("fields.note")}>
          <Textarea id="field-note" rows={2} maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} />
        </FormField>
      </div>
    </FormSheet>
  );
}

export function FieldPermissionsPage() {
  const { t } = useTranslation("restaurant/security");
  const canConfigure = useCan(GOV.fieldConfigure);
  const list = useListUrlState(["resource", "role"]);
  const catalog = useCatalog();
  const roles = useRoles();
  const query = useFieldRules(list.filters.resource, list.filters.role);
  const update = useUpdateFieldRule();
  const remove = useDeleteFieldRule();
  const showError = useErrorToast();
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<FieldRule | null>(null);
  const rows = query.data ?? [];
  const unknown = rows.filter((rule) => rule.field_known === false);

  return (
    <>
      <ListPageTemplate
        title={t("fields.title")}
        description={t("fields.description")}
        total={rows.length}
        primaryAction={
          canConfigure ? (
            <Button onClick={() => setAdding(true)}>
              <Plus aria-hidden="true" className="size-4" />
              {t("fields.add")}
            </Button>
          ) : undefined
        }
        summary={
          <div className="space-y-3">
            <InfoBanner tone="neutral" title={t("fields.serverEnforced")} description={t("fields.serverEnforcedHint")} />
            {unknown.length > 0 && (
              <InfoBanner tone="danger" icon={<AlertTriangle />} title={t("fields.unknownTitle", { count: unknown.length })} description={t("fields.unknownHint")} />
            )}
          </div>
        }
        filters={
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField id="fields-resource" label={t("fields.resource")} className="gap-1">
              <Select
                aria-label={t("fields.resource")}
                dir={i18n.dir()}
                value={list.filters.resource ?? ALL}
                onValueChange={(value) => list.setFilter("resource", value === ALL ? null : value)}
                options={[{ value: ALL, label: t("fields.allResources") }, ...catalog.resources.map((row) => ({ value: row.key, label: catalog.resourceLabel(row.key) }))]}
              />
            </FormField>
            <FormField id="fields-role" label={t("fields.role")} className="gap-1">
              <Select
                aria-label={t("fields.role")}
                dir={i18n.dir()}
                value={list.filters.role ?? ALL}
                onValueChange={(value) => list.setFilter("role", value === ALL ? null : value)}
                options={[{ value: ALL, label: t("fields.allRoles") }, ...roles.list.map((role) => ({ value: role.id, label: role.name }))]}
              />
            </FormField>
          </div>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isFiltered={Boolean(list.filters.resource || list.filters.role)}
        onClearFilters={list.clearAll}
        isEmpty={rows.length === 0}
        empty={{ icon: <EyeOff aria-hidden="true" className="size-6" />, title: t("fields.empty"), description: t("fields.emptyHint") }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("fields.resource")}</TableHead>
                <TableHead>{t("fields.field")}</TableHead>
                <TableHead>{t("fields.role")}</TableHead>
                <TableHead>{t("fields.access")}</TableHead>
                <TableHead>{t("fields.note")}</TableHead>
                {canConfigure && <TableHead><span className="sr-only">{t("common.actions")}</span></TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((rule) => {
                const field = findField(catalog.resources, rule.resource, rule.field_name);
                const label = catalog.fieldLabel(rule.resource, rule.field_name);
                const broken = rule.field_known === false;

                return (
                  <TableRow key={rule.id} className={broken ? "bg-danger-soft/40" : undefined}>
                    <TableCell>{catalog.resourceLabel(rule.resource)}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-2">
                        <bdi className="font-medium text-fg">{label}</bdi>
                        {field?.sensitive && <SensitiveBadge />}
                        {broken && (
                          <Badge variant="danger">
                            <AlertTriangle aria-hidden="true" className="size-3" />
                            {t("fields.unknownBadge")}
                          </Badge>
                        )}
                      </div>
                      {broken && <p className="mt-1 type-caption text-danger">{t("fields.unknownRow")}</p>}
                    </TableCell>
                    <TableCell><bdi>{roles.nameOf(rule.role_id)}</bdi></TableCell>
                    <TableCell>
                      {canConfigure ? (
                        <div className="w-36">
                          <Select
                            aria-label={t("fields.accessFor", { field: label })}
                            dir={i18n.dir()}
                            value={rule.access}
                            disabled={update.isPending}
                            onValueChange={(value) => {
                              void update
                                .mutateAsync({ id: rule.id, body: { access: value as FieldAccess } })
                                .then(() => toast.success(t("fields.saved")))
                                .catch(showError);
                            }}
                            options={FIELD_ACCESS.map((value) => ({
                              value,
                              label: t(`fields.accessLabel.${value}`),
                              disabled: value === "masked" && field !== null && !field.maskable && rule.access !== "masked",
                            }))}
                          />
                        </div>
                      ) : (
                        t(`fields.accessLabel.${rule.access}`)
                      )}
                    </TableCell>
                    <TableCell><span className="type-caption text-fg-secondary">{rule.note || "—"}</span></TableCell>
                    {canConfigure && (
                      <TableCell>
                        <IconButton variant="ghost" aria-label={t("fields.removeNamed", { field: label })} icon={<Trash2 />} onClick={() => setRemoving(rule)} />
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>
      {adding && <AddRuleSheet existing={rows} onClose={() => setAdding(false)} />}
      {removing && (
        <ConfirmDialog
          open
          onOpenChange={() => setRemoving(null)}
          title={t("fields.removeTitle")}
          description={t("fields.removeHint", { field: catalog.fieldLabel(removing.resource, removing.field_name), role: roles.nameOf(removing.role_id) })}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("fields.remove")}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await remove.mutateAsync(removing.id);
            toast.success(t("fields.removed"));
          }}
          onConfirmError={showError}
        />
      )}
    </>
  );
}
