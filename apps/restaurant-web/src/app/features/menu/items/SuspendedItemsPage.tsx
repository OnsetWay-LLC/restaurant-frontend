import {
  CirclePause,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  MNU,
  pickName,
} from "../menu-common";

import {
  useResume,
  useSuspensions,
} from "./item-extras";

/*
 * ==========================================
 * PAUSED ITEMS (86) — /menu/86
 * ==========================================
 *
 * What each branch has stopped selling, for the
 * kitchen and the floor: bring an item back from
 * here.
 */
export function SuspendedItemsPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/menu",
    );

  const language =
    i18n.resolvedLanguage ?? "en";

  const showError =
    useErrorToast();

  const canResume =
    useCan(MNU.suspend);

  const {
    branches,
  } =
    useBranchContext();

  const list =
    useListUrlState(["branch", "ended"]);

  const query =
    useSuspensions({ branch_id: list.filters.branch, include_ended: list.filters.ended === "yes" ? true : undefined });

  const resume =
    useResume();

  const rows =
    query.data ?? [];

  return (
    <ListPageTemplate
      title={t("suspended.title")}
      description={t("suspended.description")}
      filters={
        <>
          <Select
            aria-label={t("shared.branch")}
            dir={i18n.dir()}
            value={list.filters.branch ?? "all"}
            onValueChange={(value) => list.setFilter("branch", value === "all" ? null : value)}
            options={[{ value: "all", label: t("shared.allBranches") }, ...branches.map((branch) => ({ value: branch.id, label: branch.name }))]}
          />
          <Select
            aria-label={t("suspended.show")}
            dir={i18n.dir()}
            value={list.filters.ended ?? "open"}
            onValueChange={(value) => list.setFilter("ended", value === "yes" ? "yes" : null)}
            options={[{ value: "open", label: t("suspended.openOnly") }, { value: "yes", label: t("suspended.withEnded") }]}
          />
        </>
      }
      status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
      error={query.error}
      onRetry={() => {
        void query.refetch();
      }}
      isFiltered={Boolean(list.filters.branch || list.filters.ended)}
      onClearFilters={list.clearAll}
      isEmpty={rows.length === 0}
      empty={{
        icon: (
          <CirclePause
            aria-hidden="true"
            className="size-6"
          />
        ),
        title: t("suspended.empty"),
        description: t("suspended.emptyHint"),
      }}
    >
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("suspended.item")}</TableHead>
              <TableHead>{t("shared.branch")}</TableHead>
              <TableHead>{t("branchTab.reason")}</TableHead>
              <TableHead>{t("suspended.since")}</TableHead>
              <TableHead>{t("suspended.back")}</TableHead>
              <TableHead>{t("shared.actions")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => {
              const ended = Boolean(row.ended_at);

              return (
                <TableRow key={row.id}>
                  <TableCell>
                    <Link
                      to={`/menu/items/${row.item_id}?tab=branches`}
                      className="font-semibold text-fg underline-offset-4 hover:underline focus-visible:underline"
                    >
                      <bdi>{pickName({ name: row.item_name, names: row.item_names }, language)}</bdi>
                    </Link>
                  </TableCell>
                  <TableCell><bdi>{row.branch_name ?? branches.find((branch) => branch.id === row.branch_id)?.name}</bdi></TableCell>
                  <TableCell>
                    <span className="flex flex-wrap items-center gap-2">
                      {row.source === "auto" && <Badge variant="warning">{t("suspended.auto")}</Badge>}
                      <bdi>{row.source === "auto" ? new Intl.ListFormat(language).format((row.auto_missing ?? []).map((missing) => missing.item_name)) : row.reason}</bdi>
                    </span>
                  </TableCell>
                  <TableCell>{formatDateTime(row.started_at, language)}</TableCell>
                  <TableCell>
                    {ended
                      ? t("suspended.endedAt", { time: formatDateTime(row.ended_at ?? "", language) })
                      : row.auto_reset_at
                        ? formatDateTime(row.auto_reset_at, language)
                        : t("suspended.byHand")}
                  </TableCell>
                  <TableCell>
                    {!ended && canResume && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={resume.isPending}
                        onClick={() => {
                          void resume
                            .mutateAsync({ id: row.item_id, recordId: row.id })
                            .then(() => toast.success(t("branchTab.resumed")))
                            .catch(showError);
                        }}
                      >
                        {t("branchTab.resume")}
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </ListPageTemplate>
  );
}
