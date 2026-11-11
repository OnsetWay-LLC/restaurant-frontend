import {
  ArrowDown,
  ArrowUp,
  ImageOff,
  Layers,
  Plus,
} from "lucide-react";

import {
  Link,
  useNavigate,
} from "react-router-dom";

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
  formatMenuPrice,
  mediaUrl,
} from "@onsetway/menu-renderer";

import {
  Badge,
  Button,
  IconButton,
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
  apiMediaBase,
} from "../../../lib/media-base";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  pickName,
  useMenuSettings,
} from "../menu-common";

import {
  BarcodeLookup,
} from "../BarcodeLookup";

import {
  COMBO,
  COMBO_STATUS_TONE,
  COMBO_STATUSES,
  filterCombos,
  moveCombo,
  sortCombos,
  useCombos,
  useReorderCombos,
} from "./combos";

/*
 * ==========================================
 * COMBOS — /menu/combos
 * ==========================================
 *
 * GET /menu/combos returns them all (no
 * paging); the search runs on the page. The
 * order guests see is changed here, only on the
 * full list (no search or filter).
 */
export function CombosListPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/menu",
    );

  const language =
    i18n.resolvedLanguage ?? "en";

  const navigate =
    useNavigate();

  const canCreate =
    useCan(COMBO.create);

  const {
    branches,
  } =
    useBranchContext();

  const list =
    useListUrlState(["status", "branch"]);

  const query =
    useCombos({ status: list.filters.status ?? null, branch_id: list.filters.branch ?? null });

  const settings =
    useMenuSettings();

  const canUpdate =
    useCan(COMBO.update);

  const reorder =
    useReorderCombos();

  const showError =
    useErrorToast();

  const rows =
    sortCombos(filterCombos(query.data ?? [], list.search));

  const filtered =
    Boolean(list.search || list.filters.status || list.filters.branch);

  const canMove =
    canUpdate && !filtered && rows.length > 1;

  const move =
    (id: string, direction: -1 | 1) => {
      const items = moveCombo(rows, id, direction);

      if (!items) return;

      reorder
        .mutateAsync(items)
        .then(() => toast.success(t("combos.orderSaved")))
        .catch(showError);
    };

  const currency =
    settings.data?.base_currency ?? "";

  return (
    <ListPageTemplate
      title={t("combos.title")}
      description={t("combos.description")}
      primaryAction={
        canCreate ? (
          <Button onClick={() => navigate("/menu/combos/new")}>
            <Plus
              aria-hidden="true"
              className="size-4"
            />
            {t("combos.add")}
          </Button>
        ) : undefined
      }
      summary={
        <div className="space-y-1">
          <BarcodeLookup />
          {canUpdate && filtered && rows.length > 1 && <p className="type-caption text-fg-muted">{t("combos.orderFiltered")}</p>}
        </div>
      }
      search={{ value: list.search, onChange: list.setSearch, placeholder: t("combos.search") }}
      filters={
        <>
          <Select
            aria-label={t("items.status")}
            dir={i18n.dir()}
            value={list.filters.status ?? "all"}
            onValueChange={(value) => list.setFilter("status", value === "all" ? null : value)}
            options={[{ value: "all", label: t("items.allStatuses") }, ...[...COMBO_STATUSES, "archived"].map((status) => ({ value: status, label: t(`items.statuses.${status}`) }))]}
          />
          {branches.length > 1 && (
            <Select
              aria-label={t("shared.branch")}
              dir={i18n.dir()}
              value={list.filters.branch ?? "all"}
              onValueChange={(value) => list.setFilter("branch", value === "all" ? null : value)}
              options={[{ value: "all", label: t("shared.allBranches") }, ...branches.map((branch) => ({ value: branch.id, label: branch.name }))]}
            />
          )}
        </>
      }
      status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
      error={query.error}
      onRetry={() => {
        void query.refetch();
      }}
      isFiltered={filtered}
      onClearFilters={list.clearAll}
      isEmpty={rows.length === 0}
      empty={{
        icon: (
          <Layers
            aria-hidden="true"
            className="size-6"
          />
        ),
        title: t("combos.empty"),
        description: t("combos.emptyHint"),
      }}
    >
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("shared.name")}</TableHead>
              <TableHead>{t("combos.slotCount")}</TableHead>
              <TableHead>{t("items.price")}</TableHead>
              <TableHead>{t("shared.branch")}</TableHead>
              <TableHead>{t("items.status")}</TableHead>
              {canMove && <TableHead>{t("combos.order")}</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((combo, index) => (
              <TableRow key={combo.id}>
                <TableCell>
                  <span className="flex items-center gap-2">
                    {combo.image_url ? (
                      <img
                        alt=""
                        src={mediaUrl(combo.image_url, apiMediaBase()) ?? undefined}
                        className="size-10 shrink-0 rounded-control object-cover"
                      />
                    ) : (
                      <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-control bg-surface-muted text-fg-muted">
                        <ImageOff
                          aria-hidden="true"
                          className="size-4"
                        />
                      </span>
                    )}
                    <Link
                      to={`/menu/combos/${combo.id}`}
                      className="font-semibold text-fg underline-offset-4 hover:underline focus-visible:underline"
                    >
                      <bdi>{pickName(combo, language)}</bdi>
                    </Link>
                  </span>
                </TableCell>
                <TableCell>{combo.slots.length}</TableCell>
                <TableCell>{formatMenuPrice(combo.base_price, currency, language)}</TableCell>
                <TableCell><bdi>{combo.branch_id ? (branches.find((branch) => branch.id === combo.branch_id)?.name ?? "—") : t("shared.allBranches")}</bdi></TableCell>
                <TableCell><Badge variant={COMBO_STATUS_TONE[combo.status]}>{t(`items.statuses.${combo.status}`)}</Badge></TableCell>
                {canMove && (
                  <TableCell>
                    <span className="flex items-center gap-1">
                      <IconButton
                        variant="ghost"
                        aria-label={t("combos.moveComboUp", { name: pickName(combo, language) })}
                        icon={<ArrowUp />}
                        disabled={index === 0 || reorder.isPending}
                        onClick={() => move(combo.id, -1)}
                      />
                      <IconButton
                        variant="ghost"
                        aria-label={t("combos.moveComboDown", { name: pickName(combo, language) })}
                        icon={<ArrowDown />}
                        disabled={index === rows.length - 1 || reorder.isPending}
                        onClick={() => move(combo.id, 1)}
                      />
                    </span>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </ListPageTemplate>
  );
}
