import {
  useState,
} from "react";

import {
  Check,
  MapPin,
  Search,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  FormField,
  InfoBanner,
  Input,
  StatusBadge,
  type StatusBadgeStatus,
} from "@onsetway/ui";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  useGeocode,
} from "./orders.queries";

import type {
  GeocodeResult,
  OrderStatus,
  SlaTone,
} from "./orders.types";

/*
 * ==========================================
 * DELIVERY ORDERS — shared pieces
 * ==========================================
 */
const STATUS_TONE: Record<OrderStatus, StatusBadgeStatus> = {
  new: "pending",
  confirmed: "info",
  preparing: "info",
  ready_for_dispatch: "warning",
  assigned: "info",
  picked_up: "info",
  out_for_delivery: "active",
  delivered: "success",
  failed_delivery: "error",
  returned: "inactive",
  cancelled: "inactive",
};

export function OrderStatusBadge({
  status,
}: {
  status: OrderStatus;
}) {
  const { t } = useTranslation("restaurant/delivery");

  return <StatusBadge status={STATUS_TONE[status]}>{t(`orders.status.${status}`)}</StatusBadge>;
}

const SLA_VARIANT: Record<Exclude<SlaTone, "none">, "success" | "warning" | "danger"> = {
  on_time: "success",
  at_risk: "warning",
  late: "danger",
};

export function SlaBadge({
  sla,
}: {
  sla: SlaTone;
}) {
  const { t } = useTranslation("restaurant/delivery");

  if (sla === "none") return null;

  return <Badge variant={SLA_VARIANT[sla]}>{t(`orders.sla.${sla}`)}</Badge>;
}

export interface PickedLocation {
  line1: string;
  area: string;
  lat: number;
  lng: number;
}

/*
 * D2 §2: search the address, pick a result →
 * line, area and the point. "Limited results"
 * when the provider is down / out of quota;
 * nothing found → fix the text and search
 * again (an address without a point is
 * refused: MAP_ADDRESS_NOT_GEOCODABLE).
 */
export function AddressSearch({
  id,
  picked,
  onPick,
  error,
}: {
  id: string;
  picked: PickedLocation | null;
  onPick: (location: PickedLocation) => void;
  error?: string;
}) {
  const { t } = useTranslation("restaurant/delivery");
  const search = useGeocode();
  const errorToast = useErrorToast();
  const [query, setQuery] = useState(picked?.line1 ?? "");

  const run = () => {
    if (query.trim().length < 3) return;

    search.mutate(query.trim(), { onError: errorToast });
  };

  const choose = (result: GeocodeResult) => {
    onPick({ line1: result.label, area: result.area ?? result.city ?? "", lat: result.lat, lng: result.lng });
  };

  const reply = search.data;

  return (
    <div className="space-y-2">
      <FormField
        id={id}
        label={t("orders.address.search")}
        description={t("orders.address.searchHint")}
        required
        error={error}
      >
        <Input
            id={id}
            autoComplete="off"
            maxLength={200}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                run();
              }
            }}
        />
      </FormField>
      <Button
            type="button"
            variant="secondary"
            onClick={run}
            disabled={query.trim().length < 3 || search.isPending}
          >
            <Search
              aria-hidden="true"
              className="size-4"
            />
            {t("orders.address.find")}
      </Button>

      {reply?.limited && (
        <InfoBanner
          tone="warning"
          title={t("orders.address.limited")}
        />
      )}

      {reply && reply.results.length === 0 && (
        <InfoBanner
          tone="neutral"
          title={t("orders.address.noResults")}
          description={t("orders.address.noResultsHint")}
        />
      )}

      {reply && reply.results.length > 0 && (
        <ul className="divide-y divide-border rounded-card border border-border">
          {reply.results.map((result, index) => {
            const selected = picked?.lat === result.lat && picked?.lng === result.lng;

            return (
              <li key={`${result.lat}-${result.lng}-${index}`}>
                <button
                  type="button"
                  onClick={() => choose(result)}
                  className={`flex w-full items-start gap-2 px-3 py-2 text-start type-body-sm transition-colors hover:bg-surface-muted ${selected ? "bg-surface-muted font-semibold" : ""}`}
                >
                  {selected ? (
                    <Check
                      aria-hidden="true"
                      className="mt-0.5 size-4 shrink-0 text-success"
                    />
                  ) : (
                    <MapPin
                      aria-hidden="true"
                      className="mt-0.5 size-4 shrink-0 text-fg-muted"
                    />
                  )}
                  <span className="min-w-0">
                    <bdi className="block text-fg">{result.label}</bdi>
                    {(result.area || result.city) && <span className="block type-caption text-fg-muted">{[result.area, result.city].filter(Boolean).join("، ")}</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {picked && (
        <p className="flex items-center gap-1.5 type-caption text-success">
          <Check
            aria-hidden="true"
            className="size-3.5"
          />
          {t("orders.address.located")}
        </p>
      )}
    </div>
  );
}
