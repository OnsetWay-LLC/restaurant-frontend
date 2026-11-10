import {
  useState,
} from "react";

import {
  Bike,
  Route,
  Sparkles,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  Checkbox,
  EmptyState,
  ErrorState,
  FormField,
  InfoBanner,
  SectionCard,
  Select,
  Skeleton,
  toast,
} from "@onsetway/ui";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  DLV_OPS,
} from "../delivery-permissions";

import {
  useCreateTrip,
  useDispatchBoard,
  useSuggestions,
} from "./orders.queries";

import type {
  DeliveryOrder,
  Suggestion,
} from "./orders.types";

import {
  OrderStatusBadge,
  SlaBadge,
} from "./order-ui";

/*
 * ==========================================
 * DISPATCH (D1 §3)
 * ==========================================
 *
 * Orders waiting for a driver, the drivers
 * and what they carry, the server's batches
 * (close together, same time window) and a
 * trip built by hand: tick orders, pick a
 * driver.
 */
export function DispatchPanel({
  branchId,
  onOpen,
}: {
  branchId: string;
  onOpen: (orderId: string) => void;
}) {
  const { t } = useTranslation("restaurant/delivery");
  const locale = i18n.resolvedLanguage ?? "en";
  const canAssign = useCan(DLV_OPS.dispatchAssign);
  const board = useDispatchBoard(branchId);
  const suggestions = useSuggestions(branchId);
  const trip = useCreateTrip();
  const errorToast = useErrorToast();
  const [picked, setPicked] = useState<string[]>([]);
  const [driverId, setDriverId] = useState("");

  if (board.isPending) return <Skeleton className="h-64 w-full" />;

  if (board.isError) {
    return (
      <ErrorState
        title={t("dispatch.error")}
        onRetry={() => {
          void board.refetch();
        }}
        retryLabel={t("common.retry")}
      />
    );
  }

  const { unassigned, drivers } = board.data;
  const available = drivers.filter((driver) => driver.id && driver.status !== "off_shift" && driver.status !== "suspended");

  const send = (driver: string, orderIds: string[]) => {
    trip
      .mutateAsync({ driverId: driver, orderIds })
      .then(() => {
        toast.success(t("dispatch.tripCreated", { count: orderIds.length, name: drivers.find((row) => row.id === driver)?.name ?? "" }));
        setPicked([]);
        setDriverId("");
      })
      .catch(errorToast);
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="space-y-4">
        <SectionCard
          title={t("dispatch.waiting", { count: unassigned.length })}
          icon={<Route aria-hidden="true" />}
        >
          {unassigned.length === 0 ? (
            <EmptyState title={t("dispatch.noneWaiting")} />
          ) : (
            <ul className="divide-y divide-border">
              {unassigned.map((order) => (
                <li
                  key={order.id}
                  className="flex items-start gap-3 py-2"
                >
                  {canAssign && (
                    <Checkbox
                      aria-label={t("dispatch.pick", { number: order.orderNo })}
                      checked={picked.includes(order.id)}
                      onCheckedChange={(on) => setPicked((current) => (on === true ? [...current, order.id] : current.filter((id) => id !== order.id)))}
                      className="mt-1"
                    />
                  )}
                  <WaitingOrder
                    order={order}
                    locale={locale}
                    onOpen={() => onOpen(order.id)}
                  />
                </li>
              ))}
            </ul>
          )}

          {canAssign && picked.length > 0 && (
            <div className="mt-3 flex flex-col gap-2 border-t border-border pt-3 sm:flex-row sm:items-end">
              <FormField
                id="dispatch-driver"
                label={t("dispatch.driver")}
                className="flex-1"
              >
                <Select
                  aria-label={t("dispatch.driver")}
                  dir={i18n.dir()}
                  value={driverId}
                  onValueChange={setDriverId}
                  placeholder={t("dispatch.pickDriver")}
                  options={available.map((driver) => ({ value: driver.id, label: `${driver.name} (${driver.orders.length})` }))}
                />
              </FormField>
              <Button
                disabled={!driverId || trip.isPending}
                onClick={() => send(driverId, picked)}
              >
                {t("dispatch.createTrip", { count: picked.length })}
              </Button>
            </div>
          )}
        </SectionCard>

        <SectionCard
          title={t("dispatch.suggestions")}
          icon={<Sparkles aria-hidden="true" />}
        >
          {suggestions.isPending ? (
            <Skeleton className="h-16 w-full" />
          ) : (suggestions.data ?? []).length === 0 ? (
            <p className="type-body-sm text-fg-muted">{t("dispatch.noSuggestions")}</p>
          ) : (
            <ul className="space-y-2">
              {(suggestions.data ?? []).map((group) => (
                <SuggestionRow
                  key={group.key}
                  group={group}
                  orders={unassigned}
                  canAssign={canAssign}
                  busy={trip.isPending}
                  onSend={(driver) => send(driver, group.orders.map((order) => order.id))}
                  onPickOrders={() => setPicked(group.orders.map((order) => order.id))}
                />
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      <SectionCard
        title={t("dispatch.drivers")}
        icon={<Bike aria-hidden="true" />}
      >
        {drivers.length === 0 ? (
          <p className="type-body-sm text-fg-muted">{t("dispatch.noDrivers")}</p>
        ) : (
          <ul className="divide-y divide-border">
            {drivers.map((driver) => (
              <li
                key={driver.id || driver.name}
                className="space-y-1 py-2"
              >
                <p className="flex items-center justify-between gap-2">
                  <span className="font-medium text-fg">{driver.name}</span>
                  {driver.status && <Badge variant="neutral">{t(`drivers.availability.${driver.status}`, { defaultValue: "" })}</Badge>}
                </p>
                {driver.orders.length > 0 ? (
                  <ul className="flex flex-wrap gap-1.5">
                    {driver.orders.map((order) => (
                      <li key={order.id}>
                        <button
                          type="button"
                          onClick={() => onOpen(order.id)}
                          className="rounded-control border border-border px-2 py-0.5 type-caption text-fg-secondary hover:bg-surface-muted"
                        >
                          <bdi dir="ltr">{order.orderNo}</bdi> · {t(`orders.status.${order.status}`)}
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="type-caption text-fg-muted">{t("dispatch.free")}</p>
                )}
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </div>
  );
}

function WaitingOrder({
  order,
  locale,
  onOpen,
}: {
  order: DeliveryOrder;
  locale: string;
  onOpen: () => void;
}) {
  const { t } = useTranslation("restaurant/delivery");

  return (
    <button
      type="button"
      onClick={onOpen}
      className="min-w-0 flex-1 space-y-1 text-start"
    >
      <span className="flex flex-wrap items-center gap-2">
        <bdi
          dir="ltr"
          className="font-semibold text-fg"
        >
          {order.orderNo}
        </bdi>
        <OrderStatusBadge status={order.status} />
        <SlaBadge sla={order.sla} />
      </span>
      <span className="block type-caption text-fg-muted">
        <bdi>{[order.address?.area, order.address?.line1].filter(Boolean).join(" — ") || "—"}</bdi>
        {order.promisedAt && (
          <>
            {" · "}
            {t("orders.fields.promisedAt")} <bdi>{formatDateTime(order.promisedAt, locale)}</bdi>
          </>
        )}
      </span>
    </button>
  );
}

function SuggestionRow({
  group,
  orders,
  canAssign,
  busy,
  onSend,
  onPickOrders,
}: {
  group: Suggestion;
  orders: DeliveryOrder[];
  canAssign: boolean;
  busy: boolean;
  onSend: (driverId: string) => void;
  onPickOrders: () => void;
}) {
  const { t } = useTranslation("restaurant/delivery");
  const numbers = group.orders.map((order) => order.orderNo || orders.find((row) => row.id === order.id)?.orderNo || "").filter(Boolean);

  return (
    <li className="space-y-2 rounded-card border border-border p-3">
      <p className="type-body-sm text-fg">
        {t("dispatch.batch", { count: group.orders.length })}
        {group.driverName && <span className="text-fg-muted"> · {t("dispatch.suggestedDriver", { name: group.driverName })}</span>}
      </p>
      {numbers.length > 0 && (
        <p className="flex flex-wrap gap-1.5">
          {numbers.map((number) => (
            <Badge
              key={number}
              variant="neutral"
            >
              <bdi dir="ltr">{number}</bdi>
            </Badge>
          ))}
        </p>
      )}
      {group.note && <p className="type-caption text-fg-muted">{group.note}</p>}
      {canAssign && (
        <div className="flex flex-wrap gap-2">
          {group.driverId ? (
            <Button
              size="sm"
              disabled={busy}
              onClick={() => onSend(group.driverId ?? "")}
            >
              {t("dispatch.sendBatch")}
            </Button>
          ) : null}
          <Button
            size="sm"
            variant="outline"
            onClick={onPickOrders}
          >
            {t("dispatch.pickBatch")}
          </Button>
        </div>
      )}
      {!group.driverId && !canAssign && <InfoBanner tone="neutral" title={t("dispatch.noDriverSuggested")} />}
    </li>
  );
}
