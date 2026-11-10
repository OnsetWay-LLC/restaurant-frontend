import {
  useState,
} from "react";

import {
  EyeOff,
  Plus,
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
  Button,
  ConfirmDialog,
  FormField,
  IconButton,
  InfoBanner,
  Input,
  SegmentedControl,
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
  fieldNameProblem,
  humanizeField,
  resourceKey,
  type FieldAccess,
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
 * W5 §3.1: for a role, a sensitive field can
 * be hidden, masked ("****34") or read only,
 * enforced by the server on every screen. The
 * owner is never limited.
 */
const ALL = "__all__";

function useRoles() {
  const roles = useRoleCatalog(true);
  const list = (roles.data ?? []).filter((role) => role.code !== "OWNER");

  return { list, nameOf: (id: string) => (roles.data ?? []).find((role) => role.id === id)?.name ?? "—" };
}

function useResources() {
  const query = useFieldResources();
  const fromServer = query.data ?? [];

  return fromServer.length ? fromServer : FIELD_RESOURCES.map((key) => ({ key, fields: [] as string[] }));
}

function AddRuleSheet({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation("restaurant/security");
  const resources = useResources();
  const roles = useRoles();
  const create = useCreateFieldRule();
  const showError = useErrorToast();
  const [resource, setResource] = useState("");
  const [field, setField] = useState("");
  const [roleId, setRoleId] = useState("");
  const [access, setAccess] = useState<FieldAccess>("masked");
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);
  const fields = resources.find((entry) => entry.key === resource)?.fields ?? [];
  const fieldProblem = fieldNameProblem(field);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("fields.addTitle")}
      description={t("fields.addHint")}
      submitLabel={t("fields.add")}
      isSubmitting={create.isPending}
      isDirty={Boolean(resource || field || roleId || note)}
      onSubmit={async () => {
        setTried(true);

        if (!resource || !roleId || fieldProblem) return;

        try {
          await create.mutateAsync({ resource, field_name: field.trim(), role_id: roleId, access, ...(note.trim() ? { note: note.trim() } : {}) });
          toast.success(t("fields.added"));
          onClose();
        } catch (error) {
          showError(error);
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
              setField("");
            }}
            options={resources.map((entry) => ({ value: entry.key, label: t(`fields.resources.${resourceKey(entry.key)}`, { defaultValue: entry.key }) }))}
          />
        </FormField>
        <FormField id="field-name" label={t("fields.field")} description={fields.length ? undefined : t("fields.fieldHint")} required error={tried && fieldProblem ? t(fieldProblem) : undefined}>
          {fields.length ? (
            <Select aria-label={t("fields.field")} dir={i18n.dir()} value={field} placeholder={t("fields.chooseField")} onValueChange={setField} options={fields.map((name) => ({ value: name, label: humanizeField(name) }))} />
          ) : (
            <Input id="field-name" dir="ltr" value={field} placeholder="salary" onChange={(event) => setField(event.target.value)} />
          )}
        </FormField>
        <FormField id="field-role" label={t("fields.role")} required error={tried && !roleId ? t("fields.errors.roleRequired") : undefined}>
          <Select aria-label={t("fields.role")} dir={i18n.dir()} value={roleId} placeholder={t("fields.chooseRole")} onValueChange={setRoleId} options={roles.list.map((role) => ({ value: role.id, label: role.name }))} />
        </FormField>
        <FormField id="field-access" label={t("fields.access")} description={t(`fields.accessHint.${access}`)}>
          <SegmentedControl aria-label={t("fields.access")} value={access} onValueChange={(value) => setAccess(value as FieldAccess)} options={FIELD_ACCESS.map((value) => ({ value, label: t(`fields.accessLabel.${value}`) }))} />
        </FormField>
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
  const resources = useResources();
  const roles = useRoles();
  const query = useFieldRules(list.filters.resource, list.filters.role);
  const update = useUpdateFieldRule();
  const remove = useDeleteFieldRule();
  const showError = useErrorToast();
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<FieldRule | null>(null);
  const rows = query.data ?? [];
  const resourceLabel = (key: string) => t(`fields.resources.${resourceKey(key)}`, { defaultValue: key });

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
        summary={<InfoBanner tone="neutral" title={t("fields.serverEnforced")} description={t("fields.serverEnforcedHint")} />}
        filters={
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField id="fields-resource" label={t("fields.resource")} className="gap-1">
              <Select
                aria-label={t("fields.resource")}
                dir={i18n.dir()}
                value={list.filters.resource ?? ALL}
                onValueChange={(value) => list.setFilter("resource", value === ALL ? null : value)}
                options={[{ value: ALL, label: t("fields.allResources") }, ...resources.map((entry) => ({ value: entry.key, label: resourceLabel(entry.key) }))]}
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
              {rows.map((rule) => (
                <TableRow key={rule.id}>
                  <TableCell>{resourceLabel(rule.resource)}</TableCell>
                  <TableCell><bdi className="font-medium text-fg">{humanizeField(rule.field_name)}</bdi></TableCell>
                  <TableCell><bdi>{roles.nameOf(rule.role_id)}</bdi></TableCell>
                  <TableCell>
                    {canConfigure ? (
                      <div className="w-36">
                        <Select
                          aria-label={t("fields.accessFor", { field: humanizeField(rule.field_name) })}
                          dir={i18n.dir()}
                          value={rule.access}
                          disabled={update.isPending}
                          onValueChange={(value) => {
                            void update
                              .mutateAsync({ id: rule.id, body: { access: value as FieldAccess } })
                              .then(() => toast.success(t("fields.saved")))
                              .catch(showError);
                          }}
                          options={FIELD_ACCESS.map((value) => ({ value, label: t(`fields.accessLabel.${value}`) }))}
                        />
                      </div>
                    ) : (
                      t(`fields.accessLabel.${rule.access}`)
                    )}
                  </TableCell>
                  <TableCell><span className="type-caption text-fg-secondary">{rule.note || "—"}</span></TableCell>
                  {canConfigure && (
                    <TableCell>
                      <IconButton variant="ghost" aria-label={t("fields.removeNamed", { field: humanizeField(rule.field_name) })} icon={<Trash2 />} onClick={() => setRemoving(rule)} />
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>
      {adding && <AddRuleSheet onClose={() => setAdding(false)} />}
      {removing && (
        <ConfirmDialog
          open
          onOpenChange={() => setRemoving(null)}
          title={t("fields.removeTitle")}
          description={t("fields.removeHint", { field: humanizeField(removing.field_name), role: roles.nameOf(removing.role_id) })}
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
