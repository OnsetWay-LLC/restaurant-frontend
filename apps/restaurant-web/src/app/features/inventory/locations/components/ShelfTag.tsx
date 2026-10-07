import {
  LayoutGrid,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  INV,
} from "../../inventory-permissions";

import {
  useLocations,
} from "../locations.queries";

/*
 * The shelf a movement landed on ("A-01"),
 * from the warehouse's shelves (one cached
 * request per warehouse). Nothing for stock
 * from before shelves, or without
 * inv.warehouse.view.
 */
export function ShelfTag({
  warehouseId,
  locationId,
}: {
  warehouseId: string;
  locationId: string | null;
}) {
  const canView =
    useCan(INV.warehouseView);

  const query =
    useLocations(
      warehouseId,
      {
        includeInactive: true,
        enabled:
          canView &&
          Boolean(locationId),
      },
    );

  const shelf =
    locationId
      ? query.data?.find(
          (entry) =>
            entry.id ===
            locationId,
        )
      : undefined;

  if (!shelf) {
    return null;
  }

  return (
    <span
      title={shelf.name}
      className="inline-flex items-center gap-1 type-caption text-fg-secondary"
    >
      <LayoutGrid
        aria-hidden="true"
        className="size-3.5 shrink-0"
      />
      <span
        dir="ltr"
        className="font-mono font-semibold"
      >
        {shelf.code}
      </span>
    </span>
  );
}
