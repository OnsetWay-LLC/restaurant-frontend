import {
  useState,
} from "react";

import {
  Archive,
  EyeOff,
} from "lucide-react";

import {
  formatDate,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  Checkbox,
  ConfirmDialog,
  InfoBanner,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@onsetway/ui";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  useAnonymize,
  useRetentionCandidates,
} from "./crm-common";

import {
  useCrmErrorToast,
} from "./crm-errors";

import {
  RETENTION_BATCH,
  toggleId,
} from "./crm-logic";

import {
  PhoneText,
} from "./crm-ui";

/*
 * ==========================================
 * DATA RETENTION — /crm/retention (C2 §13)
 * ==========================================
 *
 * Customers with no activity for the kept months
 * and a zero wallet. Anonymizing hides who they
 * were (name, phone, addresses, notes) and can't
 * be undone. At most 200 at a time.
 */
export function RetentionPage() {
  const { t } = useTranslation("restaurant/crm");
  const language = i18n.resolvedLanguage ?? "en";
  const showError = useCrmErrorToast();
  const query = useRetentionCandidates(RETENTION_BATCH);
  const anonymize = useAnonymize();
  const [selected, setSelected] = useState<string[]>([]);
  const [confirm, setConfirm] = useState<"selected" | "all" | null>(null);
  const rows = query.data?.items ?? [];
  const visible = selected.filter((id) => rows.some((row) => row.id === id));
  const allChecked = rows.length > 0 && visible.length === rows.length;

  return (
    <>
      <ListPageTemplate
        title={t("retention.title")}
        description={t("retention.description")}
        total={query.data ? rows.length : undefined}
        primaryAction={
          rows.length ? (
            <div className="flex flex-wrap gap-2">
              <Button variant="destructive-outline" disabled={!visible.length} onClick={() => setConfirm("selected")}>
                <EyeOff aria-hidden="true" className="size-4" />
                {t("retention.anonymizeSelected", { count: visible.length })}
              </Button>
              <Button variant="destructive" onClick={() => setConfirm("all")}>
                {t("retention.anonymizeAll")}
              </Button>
            </div>
          ) : undefined
        }
        summary={
          query.data?.retention_months ? <InfoBanner tone="info" title={t("retention.rule", { count: query.data.retention_months })} description={t("retention.ruleHint")} /> : undefined
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        isEmpty={rows.length === 0}
        empty={{ icon: <Archive aria-hidden="true" className="size-6" />, title: t("retention.empty"), description: t("retention.emptyHint") }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">
                  <Checkbox aria-label={t("retention.selectAll")} checked={allChecked ? true : visible.length ? "indeterminate" : false} onCheckedChange={() => setSelected(allChecked ? [] : rows.map((row) => row.id))} />
                </TableHead>
                <TableHead>{t("customer.name")}</TableHead>
                <TableHead>{t("customer.phone")}</TableHead>
                <TableHead>{t("retention.lastActivity")}</TableHead>
                <TableHead>{t("retention.notes")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const last = row.last_order_at ?? row.last_activity_at;

                return (
                  <TableRow key={row.id}>
                    <TableCell>
                      <Checkbox aria-label={t("retention.select", { name: row.name })} checked={visible.includes(row.id)} onCheckedChange={() => setSelected((current) => toggleId(current, row.id))} />
                    </TableCell>
                    <TableCell className="font-medium text-fg"><bdi>{row.name}</bdi></TableCell>
                    <TableCell><PhoneText phone={row.phone} /></TableCell>
                    <TableCell>{last ? formatDate(last, language) : t("retention.never")}</TableCell>
                    <TableCell>{row.on_account_history ? <Badge variant="warning">{t("retention.onAccount")}</Badge> : "—"}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {confirm && (
        <ConfirmDialog
          open
          onOpenChange={() => setConfirm(null)}
          title={t(confirm === "all" ? "retention.confirmAll" : "retention.confirmSelected", { count: confirm === "all" ? rows.length : visible.length })}
          description={t("retention.confirmHint")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("retention.anonymize")}
          confirmLoadingLabel={t("common.saving")}
          onConfirm={async () => {
            const result = await anonymize.mutateAsync(confirm === "all" ? undefined : visible);
            const skipped = Array.isArray(result?.skipped) ? result.skipped.length : 0;

            setSelected([]);
            toast.success(t("retention.done", { count: result?.anonymized ?? 0 }), skipped ? { description: t("retention.skipped", { count: skipped }) } : undefined);
          }}
          onConfirmError={showError}
        />
      )}
    </>
  );
}
