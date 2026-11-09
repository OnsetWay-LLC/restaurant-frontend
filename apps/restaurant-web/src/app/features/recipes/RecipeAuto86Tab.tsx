import {
  useCan,
} from "@onsetway/access-control";

import {
  QueryErrorState,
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
  Skeleton,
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
  Section,
} from "../menu/menu-ui";

import {
  RCP,
  useAuto86,
  useCheckNow,
  useRecipeAvailability,
  type MissingStock,
  type RecipeDetail,
  useUnitLabel,
} from "./recipes-common";

import {
  branchState,
  plainQty,
  type BranchState,
} from "./recipes-logic";


const TONE: Record<BranchState, "success" | "warning" | "danger" | "neutral"> = { available: "success", auto: "danger", manual: "warning", short: "warning" };

function MissingList({
  rows,
}: {
  rows: readonly MissingStock[];
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/recipes",
    );

  const unit =
    useUnitLabel();

  if (!rows.length) return <span className="text-fg-muted">—</span>;

  return (
    <ul className="space-y-0.5 type-caption">
      {rows.map((row) => (
        <li key={row.inventory_item_id}>
          <bdi className="font-semibold text-fg">{row.item_name}</bdi>{" "}
          {t("auto86.short", { have: `${plainQty(row.on_hand)} ${unit(row.base_uom_code)}`, need: `${plainQty(row.required_qty)} ${unit(row.base_uom_code)}` })}
        </li>
      ))}
    </ul>
  );
}

/*
 * ==========================================
 * RECIPE — AUTO 86 (§13)
 * ==========================================
 *
 * Pauses the menu item in a branch when a main
 * ingredient runs out there, and brings it back
 * when stock returns. A pause by hand is never
 * touched.
 */
export function RecipeAuto86Tab({
  recipe,
}: {
  recipe: RecipeDetail;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/recipes",
    );

  const language =
    i18n.resolvedLanguage ?? "en";

  const showError =
    useErrorToast();

  const canUpdate =
    useCan(RCP.update);

  const query =
    useRecipeAvailability(recipe.id);

  const toggle =
    useAuto86();

  const check =
    useCheckNow();

  if (query.isPending) return <Skeleton className="h-64 w-full" />;

  if (query.isError) {
    return (
      <QueryErrorState
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
      />
    );
  }

  const data =
    query.data;

  return (
    <div className="space-y-5">
      <Section
        title={t("auto86.title")}
        description={t("auto86.hint")}
      >
        <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3">
          <span>
            <span className="block type-body-sm font-semibold text-fg">{t("auto86.enabled")}</span>
            <span className="type-caption text-fg-secondary">
              {data.last_run_at ? t("auto86.lastRun", { time: formatDateTime(data.last_run_at, language), minutes: data.interval_minutes, count: data.interval_minutes }) : t("auto86.every", { minutes: data.interval_minutes, count: data.interval_minutes })}
            </span>
          </span>
          <Switch
            checked={data.auto_86_enabled}
            disabled={!canUpdate || recipe.status === "archived" || toggle.isPending}
            onCheckedChange={(enabled) => {
              void toggle
                .mutateAsync({ id: recipe.id, enabled })
                .then(() => toast.success(t(enabled ? "auto86.turnedOn" : "auto86.turnedOff")))
                .catch(showError);
            }}
          />
        </label>
        {canUpdate && (
          <Button
            size="sm"
            variant="outline"
            disabled={check.isPending}
            onClick={() => {
              void check
                .mutateAsync()
                .then((result) => (result.ran ? toast.success(t("auto86.checked", { checked: result.checked, disabled: result.disabled, enabled: result.enabled })) : toast.info(t("auto86.busy"))))
                .catch(showError);
            }}
          >
            {t("auto86.checkNow")}
          </Button>
        )}
      </Section>

      <Section title={t("auto86.branchesTitle")}>
        {data.branches.length === 0 ? (
          <p className="type-body-sm text-fg-secondary">{t("auto86.noBranches")}</p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("common.branch")}</TableHead>
                  <TableHead>{t("list.status")}</TableHead>
                  <TableHead>{t("auto86.missing")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.branches.map((row) => {
                  const state = branchState(row);

                  return (
                    <TableRow key={row.branch_id}>
                      <TableCell>
                        <bdi className="font-semibold text-fg">{row.branch_name}</bdi>
                        {row.is_branch_copy && <span className="block type-caption text-fg-secondary">{t(row.auto_86_enabled ? "auto86.copyOn" : "auto86.copyOff")}</span>}
                      </TableCell>
                      <TableCell><Badge variant={TONE[state]}>{t(`auto86.states.${state}`)}</Badge></TableCell>
                      <TableCell><MissingList rows={row.missing} /></TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </Section>

      <Section title={t("auto86.eventsTitle")}>
        {data.recent_events.length === 0 ? (
          <p className="type-body-sm text-fg-secondary">{t("auto86.noEvents")}</p>
        ) : (
          <ul className="divide-y divide-border">
            {data.recent_events.map((event) => (
              <li
                key={event.id}
                className="flex flex-wrap items-start justify-between gap-2 py-2"
              >
                <span>
                  <span className="block type-body-sm font-semibold text-fg">
                    {t(event.action_taken === "disabled" ? "auto86.eventOff" : "auto86.eventOn", { branch: event.branch_name })}
                  </span>
                  <span className="type-caption text-fg-secondary">{t(`auto86.triggers.${event.trigger}`)}</span>
                </span>
                <span className="type-caption text-fg-secondary">{formatDateTime(event.checked_at, language)}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}
