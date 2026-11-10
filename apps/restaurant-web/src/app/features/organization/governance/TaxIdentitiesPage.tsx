import {
  useState,
} from "react";

import {
  BadgeCheck,
  CalendarClock,
  Pencil,
  Plus,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  todayDay,
} from "@onsetway/app-kit";

import {
  i18n,
} from "@onsetway/i18n";

import {
  Button,
  FormField,
  IconButton,
  InfoBanner,
  Input,
  Select,
  Skeleton,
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
} from "../../../templates/FormSheet";

import {
  ORG,
  useActiveTaxIdentity,
  useExpiringTaxIdentities,
  useSaveTaxIdentity,
  useTaxIdentities,
} from "./governance-api";

import {
  errorCodeOf,
  useOrgErrorToast,
} from "./governance-errors";

import {
  taxIdentityBody,
  taxIdentityProblems,
  type TaxIdentityValues,
} from "./governance.logic";

import type {
  TaxIdentity,
} from "./governance-types";

import {
  BranchSelect,
  Day,
  FilterBox,
  TabbedPage,
  TableState,
} from "./governance-ui";

import {
  useBranchNames,
  useGt,
} from "./governance-hooks";

function TaxIdentitySheet({ branchId, identity, onClose }: { branchId: string; identity: TaxIdentity | null; onClose: () => void }) {
  const { t } = useGt();
  const branches = useBranchNames();
  const showError = useOrgErrorToast();
  const save = useSaveTaxIdentity();
  const [values, setValues] = useState<TaxIdentityValues>({
    legal_name: identity?.legal_name ?? "",
    tax_registration_no: identity?.tax_registration_no ?? "",
    commercial_registration_no: identity?.commercial_registration_no ?? "",
    country_code: identity?.country_code ?? branches.byId.get(branchId)?.countryCode ?? "",
    valid_from: identity?.valid_from?.slice(0, 10) ?? todayDay(),
    valid_to: identity?.valid_to?.slice(0, 10) ?? "",
  });
  const [tried, setTried] = useState(false);
  const problems = taxIdentityProblems(values, !identity);
  const set = (patch: Partial<TaxIdentityValues>) => setValues((current) => ({ ...current, ...patch }));
  const error = (key: keyof typeof problems) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={identity ? t("taxIdentities.edit") : t("taxIdentities.add")}
      description={identity ? t("taxIdentities.editHint") : t("taxIdentities.addHint", { name: branches.nameOf(branchId) })}
      submitLabel={identity ? t("common.save") : t("taxIdentities.create")}
      isSubmitting={save.isPending}
      isDirty={Boolean(values.legal_name || values.tax_registration_no)}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        const body = taxIdentityBody(values, identity);

        if (identity && !Object.keys(body).length) {
          onClose();

          return;
        }

        try {
          await save.mutateAsync({ branchId, id: identity?.id, body });
          toast.success(t("taxIdentities.saved"));
          onClose();
        } catch (failure) {
          showError(failure);
        }
      }}
    >
      <FormField id="tax-legal" label={t("taxIdentities.legalName")} required error={error("legal_name")}>
        <Input id="tax-legal" maxLength={200} value={values.legal_name} onChange={(event) => set({ legal_name: event.target.value })} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="tax-no" label={t("taxIdentities.taxNo")} description={!identity ? t("taxIdentities.formatHint") : undefined} required={!identity} error={error("tax_registration_no")}>
          <Input id="tax-no" dir="ltr" maxLength={50} disabled={Boolean(identity)} value={values.tax_registration_no} onChange={(event) => set({ tax_registration_no: event.target.value })} />
        </FormField>
        <FormField id="tax-cr" label={t("taxIdentities.crNo")} error={error("commercial_registration_no")}>
          <Input id="tax-cr" dir="ltr" maxLength={50} disabled={Boolean(identity)} value={values.commercial_registration_no} onChange={(event) => set({ commercial_registration_no: event.target.value })} />
        </FormField>
      </div>
      <FormField id="tax-country" label={t("taxIdentities.country")} description={t("taxIdentities.countryHint")} required={!identity} error={error("country_code")}>
        <Input id="tax-country" dir="ltr" maxLength={2} className="uppercase" disabled={Boolean(identity)} value={values.country_code} onChange={(event) => set({ country_code: event.target.value.replace(/[^a-z]/gi, "").toUpperCase() })} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="tax-from" label={t("taxIdentities.validFrom")} required={!identity} error={error("valid_from")}>
          <Input id="tax-from" type="date" dir="ltr" disabled={Boolean(identity)} value={values.valid_from} onChange={(event) => set({ valid_from: event.target.value })} />
        </FormField>
        <FormField id="tax-to" label={t("taxIdentities.validTo")} description={t("taxIdentities.validToHint")} error={error("valid_to")}>
          <Input id="tax-to" type="date" dir="ltr" value={values.valid_to} onChange={(event) => set({ valid_to: event.target.value })} />
        </FormField>
      </div>
    </FormSheet>
  );
}

function BranchTab() {
  const { t } = useGt();
  const canManage = useCan(ORG.taxIdentityManage);
  const [branch, setBranch] = useState("");
  const [editing, setEditing] = useState<TaxIdentity | null | undefined>(undefined);
  const query = useTaxIdentities(branch);
  const active = useActiveTaxIdentity(branch, todayDay());
  const rows = query.data ?? [];

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <FilterBox wide><BranchSelect value={branch} onChange={setBranch} /></FilterBox>
        {canManage && branch && (
          <Button className="sm:ms-auto" onClick={() => setEditing(null)}>
            <Plus aria-hidden="true" className="size-4" />
            {t("taxIdentities.add")}
          </Button>
        )}
      </div>
      {!branch ? (
        <p className="type-body-sm text-fg-secondary">{t("taxIdentities.pickBranch")}</p>
      ) : (
        <>
          {active.isPending ? (
            <Skeleton className="h-16 w-full" />
          ) : active.data && !active.isError ? (
            <InfoBanner tone="success" icon={<BadgeCheck aria-hidden="true" />} title={t("taxIdentities.activeNow", { name: active.data.legal_name })} description={<bdi dir="ltr">{active.data.tax_registration_no}</bdi>} />
          ) : (
            <InfoBanner tone="warning" title={t("taxIdentities.noActive")} description={errorCodeOf(active.error) === "NO_ACTIVE_TAX_IDENTITY" ? t("taxIdentities.noActiveHint") : undefined} />
          )}
          <TableState query={query} isEmpty={rows.length === 0} emptyTitle={t("taxIdentities.empty")} icon={<BadgeCheck aria-hidden="true" className="size-6" />}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("taxIdentities.legalName")}</TableHead>
                  <TableHead>{t("taxIdentities.taxNo")}</TableHead>
                  <TableHead>{t("taxIdentities.crNo")}</TableHead>
                  <TableHead>{t("taxIdentities.validity")}</TableHead>
                  {canManage && <TableHead><span className="sr-only">{t("common.actions")}</span></TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-semibold text-fg"><bdi>{row.legal_name}</bdi></TableCell>
                    <TableCell className="tabular-nums"><bdi dir="ltr">{row.tax_registration_no}</bdi></TableCell>
                    <TableCell className="tabular-nums"><bdi dir="ltr">{row.commercial_registration_no || "—"}</bdi></TableCell>
                    <TableCell><span className="flex flex-wrap gap-1"><Day value={row.valid_from} /><span aria-hidden="true">–</span>{row.valid_to ? <Day value={row.valid_to} /> : <span>{t("overrides.openEnded")}</span>}</span></TableCell>
                    {canManage && (
                      <TableCell>
                        <IconButton variant="ghost" aria-label={t("taxIdentities.edit")} icon={<Pencil />} onClick={() => setEditing(row)} />
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableState>
        </>
      )}

      {editing !== undefined && branch && <TaxIdentitySheet branchId={branch} identity={editing} onClose={() => setEditing(undefined)} />}
    </div>
  );
}

function ExpiringTab() {
  const { t } = useGt();
  const branches = useBranchNames();
  const [days, setDays] = useState("30");
  const query = useExpiringTaxIdentities(Number(days));
  const rows = query.data ?? [];

  return (
    <div className="space-y-3">
      <FilterBox>
        <Select aria-label={t("taxIdentities.within")} dir={i18n.dir()} value={days} onValueChange={setDays} options={["30", "60", "90", "180"].map((value) => ({ value, label: t("taxIdentities.withinDays", { count: Number(value) }) }))} />
      </FilterBox>
      <TableState query={query} isEmpty={rows.length === 0} emptyTitle={t("taxIdentities.noExpiring")} icon={<CalendarClock aria-hidden="true" className="size-6" />}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("common.branch")}</TableHead>
              <TableHead>{t("taxIdentities.legalName")}</TableHead>
              <TableHead>{t("taxIdentities.taxNo")}</TableHead>
              <TableHead>{t("taxIdentities.validTo")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell className="font-semibold text-fg"><bdi>{branches.nameOf(row.branch_id)}</bdi></TableCell>
                <TableCell><bdi>{row.legal_name}</bdi></TableCell>
                <TableCell className="tabular-nums"><bdi dir="ltr">{row.tax_registration_no}</bdi></TableCell>
                <TableCell>
                  <Day value={row.valid_to} />
                  {typeof row.days_left === "number" && <p className="type-caption text-warning">{t("taxIdentities.daysLeft", { count: row.days_left })}</p>}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableState>
    </div>
  );
}

/*
 * ==========================================
 * TAX IDENTITIES — /organization/tax-identities (N6 §9)
 * ==========================================
 *
 * Each branch's legal tax identity over time
 * (no overlaps), and the ones about to expire.
 */
export function TaxIdentitiesPage() {
  const { t } = useGt();

  return (
    <TabbedPage
      title={t("taxIdentities.title")}
      description={t("taxIdentities.description")}
      tabs={[
        { value: "branch", label: t("taxIdentities.tabs.branch"), content: <BranchTab /> },
        { value: "expiring", label: t("taxIdentities.tabs.expiring"), content: <ExpiringTab /> },
      ]}
    />
  );
}
