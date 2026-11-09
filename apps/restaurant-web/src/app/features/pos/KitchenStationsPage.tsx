import {
  useState,
} from "react";

import {
  Flame,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  Combobox,
  ConfirmDialog,
  EmptyState,
  FormField,
  IconButton,
  Input,
  PageHeader,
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
  toast,
} from "@onsetway/ui";

import {
  useDebouncedValue,
} from "../../lib/use-debounced-value";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  useCategories,
} from "../menu/categories/categories";

import {
  pickName,
} from "../menu/menu-common";

import {
  useItem,
  useItems,
} from "../menu/items/items";

import {
  Section as Card,
} from "../menu/menu-ui";

import {
  usePageBranch,
} from "../dining/dining-common";

import {
  POS,
  useDeleteRoute,
  useKitchen,
  useSaveRoute,
  useSaveStation,
} from "./pos-common";

import {
  posErrorCode,
  usePosErrorToast,
} from "./pos-errors";

import {
  routeBody,
  routeTarget,
  sortRoutes,
  stationCode,
  type RouteTarget,
} from "./pos-logic";

import type {
  KitchenRoute,
  Station,
} from "./pos-types";

import {
  BranchSelect,
} from "./pos-ui";

function StationSheet({
  branchId,
  station,
  onClose,
}: {
  branchId: string;
  station: Station | null;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/pos");
  const showError = usePosErrorToast();
  const save = useSaveStation();
  const [name, setName] = useState(station?.name ?? "");
  const [active, setActive] = useState(station?.is_active ?? true);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={station ? t("kitchen.editStation", { name: station.name }) : t("kitchen.addStation")}
      description={t("kitchen.stationHint")}
      submitLabel={t("common.save")}
      submitDisabled={!name.trim()}
      isSubmitting={save.isPending}
      isDirty={name !== (station?.name ?? "") || active !== (station?.is_active ?? true)}
      size="sm"
      onSubmit={async () => {
        try {
          if (station) {
            await save.mutateAsync({ id: station.id, body: { name: name.trim(), is_active: active } });
          } else {
            /*
             * The hidden code comes from the name; a
             * taken one gets a random tail and one retry.
             */
            try {
              await save.mutateAsync({ body: { branch_id: branchId, code: stationCode(name), name: name.trim() } });
            } catch (error) {
              if (posErrorCode(error) !== "KDS_STATION_EXISTS") throw error;

              await save.mutateAsync({ body: { branch_id: branchId, code: stationCode(name, 1), name: name.trim() } });
            }
          }

          toast.success(t("kitchen.stationSaved"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="station-name" label={t("kitchen.stationName")} description={t("kitchen.stationNameHint")} required>
        <Input id="station-name" maxLength={100} value={name} onChange={(event) => setName(event.target.value)} />
      </FormField>
      {station && (
        <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3 type-body-sm text-fg">
          {t("kitchen.active")}
          <Switch checked={active} onCheckedChange={setActive} />
        </label>
      )}
    </FormSheet>
  );
}

function RouteSheet({
  branchId,
  stations,
  onClose,
}: {
  branchId: string;
  stations: Station[];
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/pos");
  const language = i18n.resolvedLanguage ?? "en";
  const showError = usePosErrorToast();
  const save = useSaveRoute();
  const categories = useCategories();
  const [target, setTarget] = useState<RouteTarget>("category");
  const [stationId, setStationId] = useState(stations.find((row) => row.is_active)?.id ?? "");
  const [targetId, setTargetId] = useState("");
  const [search, setSearch] = useState("");
  const term = useDebouncedValue(search);
  const items = useItems({ search: term || undefined, limit: 50 });
  const [tried, setTried] = useState(false);
  const problem = !stationId ? "errors.station" : target !== "default" && !targetId ? "errors.target" : null;

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("kitchen.addRoute")}
      description={t("kitchen.routeHint")}
      submitLabel={t("common.save")}
      isSubmitting={save.isPending}
      isDirty={Boolean(targetId)}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (problem) return;

        try {
          await save.mutateAsync(routeBody(branchId, stationId, target, targetId));
          toast.success(t("kitchen.routeSaved"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="route-target" label={t("kitchen.routeFor")}>
        <SegmentedControl
          aria-label={t("kitchen.routeFor")}
          value={target}
          onValueChange={(value) => {
            setTarget(value as RouteTarget);
            setTargetId("");
          }}
          options={(["category", "item", "default"] as const).map((value) => ({ value, label: t(`kitchen.targets.${value}`) }))}
        />
      </FormField>
      <p className="type-caption text-fg-secondary">{t(`kitchen.targets.${target}Hint`)}</p>
      {target === "category" && (
        <FormField id="route-category" label={t("kitchen.targets.category")} required error={tried && problem === "errors.target" ? t(problem) : undefined}>
          <Select aria-label={t("kitchen.targets.category")} dir={i18n.dir()} value={targetId} placeholder={t("kitchen.chooseCategory")} onValueChange={setTargetId} options={(categories.data ?? []).map((row) => ({ value: row.id, label: pickName(row, language) }))} />
        </FormField>
      )}
      {target === "item" && (
        <FormField id="route-item" label={t("kitchen.targets.item")} required error={tried && problem === "errors.target" ? t(problem) : undefined}>
          <Combobox
            id="route-item"
            aria-label={t("kitchen.targets.item")}
            value={targetId}
            placeholder={t("kitchen.chooseItem")}
            emptyLabel={t("kitchen.noItems")}
            isLoading={items.isFetching}
            onQueryChange={setSearch}
            onValueChange={setTargetId}
            options={(items.data?.items ?? []).map((item) => ({ value: item.id, label: pickName(item, language), description: item.category_name ?? undefined }))}
          />
        </FormField>
      )}
      <FormField id="route-station" label={t("kitchen.station")} required error={tried && problem === "errors.station" ? t(problem) : undefined}>
        <Select aria-label={t("kitchen.station")} dir={i18n.dir()} value={stationId} onValueChange={setStationId} options={stations.filter((row) => row.is_active).map((row) => ({ value: row.id, label: row.name }))} />
      </FormField>
    </FormSheet>
  );
}

function ItemName({
  id,
}: {
  id: string;
}) {
  const item = useItem(id);
  const language = i18n.resolvedLanguage ?? "en";

  return <bdi>{item.data ? pickName(item.data, language) : "…"}</bdi>;
}

/*
 * ==========================================
 * KITCHEN STATIONS — /pos/kitchen (POS §5.4)
 * ==========================================
 *
 * The screens in the kitchen (grill, cold, bar…)
 * and which items go to which: an item's own
 * route wins, then its category's, then the
 * branch default.
 */
export function KitchenStationsPage() {
  const { t } = useTranslation("restaurant/pos");
  const language = i18n.resolvedLanguage ?? "en";
  const showError = usePosErrorToast();
  const canManage = useCan(POS.kitchenManage);
  const [branchId, setBranchId] = usePageBranch();
  const kitchen = useKitchen(branchId);
  const categories = useCategories();
  const removeRoute = useDeleteRoute();
  const [stationSheet, setStationSheet] = useState<Station | "new" | null>(null);
  const [routeSheet, setRouteSheet] = useState(false);
  const [removing, setRemoving] = useState<KitchenRoute | null>(null);
  const stations = kitchen.data?.stations ?? [];
  const routes = sortRoutes(kitchen.data?.routes ?? []);
  const stationName = (id: string) => stations.find((row) => row.id === id)?.name ?? "—";
  const categoryName = (id: string) => {
    const row = (categories.data ?? []).find((category) => category.id === id);

    return row ? pickName(row, language) : "…";
  };

  const targetCell = (route: KitchenRoute) => {
    const kind = routeTarget(route);

    if (kind === "default") return <Badge variant="info">{t("kitchen.targets.default")}</Badge>;

    return (
      <span>
        <span className="me-2 type-caption text-fg-secondary">{t(`kitchen.targets.${kind}`)}</span>
        {kind === "item" ? <ItemName id={route.item_id ?? ""} /> : <bdi>{categoryName(route.category_id ?? "")}</bdi>}
      </span>
    );
  };

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("kitchen.title")}
        description={t("kitchen.description")}
        actions={
          canManage ? (
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => setStationSheet("new")}>
                <Plus aria-hidden="true" className="size-4" />
                {t("kitchen.addStation")}
              </Button>
              <Button disabled={!stations.some((row) => row.is_active)} onClick={() => setRouteSheet(true)}>
                <Plus aria-hidden="true" className="size-4" />
                {t("kitchen.addRoute")}
              </Button>
            </div>
          ) : undefined
        }
      />
      <BranchSelect value={branchId} onChange={setBranchId} />

      {kitchen.isPending ? (
        <Skeleton className="h-64 w-full" />
      ) : kitchen.isError ? (
        <QueryErrorState error={kitchen.error} onRetry={() => void kitchen.refetch()} />
      ) : (
        <>
          <Card title={t("kitchen.stations")}>
            {stations.length === 0 ? (
              <EmptyState icon={<Flame aria-hidden="true" className="size-6" />} title={t("kitchen.noStations")} description={t("kitchen.noStationsHint")} />
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("kitchen.stationName")}</TableHead>
                      <TableHead>{t("common.status")}</TableHead>
                      {canManage && <TableHead>{t("common.actions")}</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {stations.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell><bdi className="font-semibold text-fg">{row.name}</bdi></TableCell>
                        <TableCell><Badge variant={row.is_active ? "success" : "neutral"}>{t(row.is_active ? "kitchen.active" : "kitchen.inactive")}</Badge></TableCell>
                        {canManage && (
                          <TableCell>
                            <IconButton variant="ghost" aria-label={t("kitchen.editStation", { name: row.name })} icon={<Pencil />} onClick={() => setStationSheet(row)} />
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </Card>

          <Card title={t("kitchen.routes")} description={t("kitchen.routesHint")}>
            {routes.length === 0 ? (
              <p className="type-body-sm text-fg-secondary">{t("kitchen.noRoutes")}</p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("kitchen.routeFor")}</TableHead>
                      <TableHead>{t("kitchen.station")}</TableHead>
                      {canManage && <TableHead>{t("common.actions")}</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {routes.map((route) => (
                      <TableRow key={route.id}>
                        <TableCell>{targetCell(route)}</TableCell>
                        <TableCell><bdi>{stationName(route.station_id)}</bdi></TableCell>
                        {canManage && (
                          <TableCell>
                            <IconButton variant="ghost" aria-label={t("kitchen.removeRoute")} icon={<Trash2 />} onClick={() => setRemoving(route)} />
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </Card>
        </>
      )}

      {stationSheet && <StationSheet branchId={branchId} station={stationSheet === "new" ? null : stationSheet} onClose={() => setStationSheet(null)} />}
      {routeSheet && <RouteSheet branchId={branchId} stations={stations} onClose={() => setRouteSheet(false)} />}
      {removing && (
        <ConfirmDialog
          open
          onOpenChange={() => setRemoving(null)}
          title={t("kitchen.removeRouteTitle")}
          description={t("kitchen.removeRouteHint")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("kitchen.removeRoute")}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await removeRoute.mutateAsync(removing.id);
            toast.success(t("kitchen.routeRemoved"));
          }}
          onConfirmError={showError}
        />
      )}
    </section>
  );
}
