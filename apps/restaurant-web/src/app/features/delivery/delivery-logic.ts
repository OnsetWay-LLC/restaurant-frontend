import {
  z,
} from "zod";

import {
  isValidPhone,
} from "@onsetway/ui";

import {
  PHONE_INVALID_KEY,
} from "../../lib/phone";

import {
  VEHICLE_TYPES,
  type AvailabilityStatus,
  type Driver,
  type DriverDto,
  type DriverShift,
  type DriverShiftDto,
  type FeeTier,
  type PolygonGeometry,
  type SaveDriverDto,
  type SaveZoneDto,
  type Zone,
  type ZoneDto,
} from "./delivery.types";

const num = (value: string | number | null | undefined): number | null => {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const parsed = Number(value);

  return Number.isFinite(parsed) ? parsed : null;
};

// ---------- drivers ----------
export function mapShift(dto: DriverShiftDto): DriverShift {
  return {
    id: dto.id,
    branchId: dto.branch_id,
    branchName: dto.branch_name ?? null,
    isOpen: dto.status === "open",
    startedAt: dto.started_at,
    endedAt: dto.ended_at ?? null,
    notes: dto.notes ?? null,
  };
}

export function mapDriver(dto: DriverDto): Driver {
  return {
    id: dto.id,
    employeeId: dto.employee_id ?? null,
    employeeLabel: dto.employee ? [dto.employee.full_name, dto.employee.employee_code].filter(Boolean).join(" · ") || null : null,
    name: dto.name,
    phone: dto.phone,
    vehicleType: dto.vehicle_type,
    vehiclePlate: dto.vehicle_plate ?? null,
    licenseNo: dto.license_no ?? null,
    licenseExpiry: dto.license_expiry ?? null,
    licenseExpired: Boolean(dto.license_expired),
    maxConcurrentOrders: dto.max_concurrent_orders,
    status: dto.availability_status,
    statusReason: dto.status_reason ?? null,
    statusChangedAt: dto.status_changed_at ?? null,
    branches: dto.branches ?? [],
    openShift: dto.open_shift ? mapShift(dto.open_shift) : null,
    activeOrders: dto.active_orders ?? 0,
    notes: dto.notes ?? null,
    archived: Boolean(dto.archived_at) || !dto.is_active,
  };
}

/*
 * The phone must be international
 * ("+9627…"): the server refuses others.
 */
export const driverFormSchema = z
  .object({
    employeeId: z.string(),
    name: z.string().trim().max(150, "drivers.form.errors.tooLong"),
    phone: z
      .string()
      .trim()
      .min(1, "drivers.form.errors.phoneRequired")
      .refine((value) => value.startsWith("+") && isValidPhone(value), PHONE_INVALID_KEY),
    vehicleType: z.enum(VEHICLE_TYPES),
    vehiclePlate: z.string().trim().max(30, "drivers.form.errors.tooLong"),
    licenseNo: z.string().trim().max(50, "drivers.form.errors.tooLong"),
    licenseExpiry: z.string(),
    maxConcurrentOrders: z.string().trim().refine((value) => /^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= 20, "drivers.form.errors.maxOrders"),
    branchIds: z.array(z.string()).min(1, "drivers.form.errors.branchesRequired"),
    notes: z.string().trim().max(500, "drivers.form.errors.tooLong"),
  })
  .superRefine((values, context) => {
    // without an employee the driver needs a name of their own
    if (!values.employeeId && !values.name) {
      context.addIssue({ code: "custom", path: ["name"], message: "drivers.form.errors.nameRequired" });
    }
  });

export type DriverFormValues = z.infer<typeof driverFormSchema>;

export function driverFormValues(driver: Driver | null, branchId: string | null): DriverFormValues {
  return {
    employeeId: driver?.employeeId ?? "",
    name: driver?.name ?? "",
    phone: driver?.phone ?? "",
    vehicleType: driver?.vehicleType ?? "motorcycle",
    vehiclePlate: driver?.vehiclePlate ?? "",
    licenseNo: driver?.licenseNo ?? "",
    licenseExpiry: driver?.licenseExpiry ?? "",
    maxConcurrentOrders: String(driver?.maxConcurrentOrders ?? 3),
    branchIds: driver?.branches.map((branch) => branch.id) ?? (branchId ? [branchId] : []),
    notes: driver?.notes ?? "",
  };
}

const orNull = (value: string): string | null => value.trim() || null;

export function toDriverBody(values: DriverFormValues, editing: boolean): SaveDriverDto {
  return {
    ...(values.employeeId ? { employee_id: values.employeeId } : editing ? { employee_id: null } : {}),
    ...(values.name.trim() ? { name: values.name.trim() } : {}),
    phone: values.phone.trim(),
    vehicle_type: values.vehicleType,
    vehicle_plate: orNull(values.vehiclePlate),
    license_no: orNull(values.licenseNo),
    license_expiry: values.licenseExpiry || null,
    max_concurrent_orders: Number(values.maxConcurrentOrders),
    branch_ids: values.branchIds,
    notes: orNull(values.notes),
  };
}

/*
 * What can be done with a driver right now
 * (§2 status rules):
 * - a shift opens unless one is open or the
 *   driver is suspended, and closes when open
 * - available / on break need an open shift;
 *   off shift needs none open; suspended
 *   needs a reason
 */
export function driverActions(driver: Pick<Driver, "status" | "openShift" | "archived">, can: { manage: boolean; shift: boolean }) {
  const live = !driver.archived;
  const onShift = Boolean(driver.openShift);

  return {
    edit: live && can.manage,
    archive: live && can.manage && !onShift,
    restore: driver.archived && can.manage,
    openShift: live && can.shift && !onShift && driver.status !== "suspended",
    closeShift: live && can.shift && onShift,
    changeStatus: live && can.shift && driver.status !== "on_delivery",
  };
}

export function allowedStatuses(driver: Pick<Driver, "status" | "openShift">): AvailabilityStatus[] {
  const onShift = Boolean(driver.openShift);

  return (onShift ? (["available", "on_break", "suspended"] as const) : (["off_shift", "suspended"] as const)).filter((status) => status !== driver.status);
}

// ---------- zones ----------
/*
 * GeoJSON [lng, lat] closed ring ↔ map
 * [lat, lng] points (no closing point).
 */
export function polygonToLatLngs(boundary: PolygonGeometry | null | undefined): [number, number][] | null {
  const ring = boundary?.coordinates?.[0];

  if (!ring || ring.length < 4) {
    return null;
  }

  const open = ring.slice(0, -1);

  return open.map(([lng, lat]) => [lat, lng]);
}

export function latLngsToPolygon(points: [number, number][]): PolygonGeometry {
  const ring = points.map(([lat, lng]) => [Number(lng.toFixed(6)), Number(lat.toFixed(6))] as [number, number]);

  return { type: "Polygon", coordinates: [[...ring, ring[0]!]] };
}

export function mapZone(dto: ZoneDto): Zone {
  const lat = num(dto.center?.latitude);
  const lng = num(dto.center?.longitude);

  return {
    id: dto.id,
    branchId: dto.branch_id,
    branchName: dto.branch_name ?? null,
    currency: dto.currency_code ?? null,
    name: dto.name,
    type: dto.zone_type,
    polygon: polygonToLatLngs(dto.boundary),
    radiusM: dto.radius_m ?? null,
    areas: dto.areas ?? [],
    center: lat !== null && lng !== null ? [lat, lng] : null,
    feeMode: dto.fee_mode,
    baseFee: num(dto.base_fee),
    tiers: (dto.fee_tiers ?? []).map((tier) => ({ upTo: num(tier.up_to), fee: num(tier.fee) ?? 0 })),
    minOrder: num(dto.min_order_amount),
    etaMinutes: dto.eta_minutes ?? null,
    priority: dto.priority ?? 0,
    isActive: Boolean(dto.is_active),
    archived: Boolean(dto.archived_at),
  };
}

const money = /^\d+([.,]\d{1,4})?$/;

const toNumber = (value: string): number => Number(value.trim().replace(",", "."));

/*
 * Tiers: ascending limits, only the last one
 * open ("and above").
 */
export function tierErrors(tiers: { upTo: string; fee: string }[]): { index: number; field: "upTo" | "fee"; key: string }[] {
  const errors: { index: number; field: "upTo" | "fee"; key: string }[] = [];
  let previous = 0;

  tiers.forEach((tier, index) => {
    const last = index === tiers.length - 1;

    if (!money.test(tier.fee.trim())) {
      errors.push({ index, field: "fee", key: "zones.form.errors.fee" });
    }

    if (last) {
      return;
    }

    if (!money.test(tier.upTo.trim()) || toNumber(tier.upTo) <= previous) {
      errors.push({ index, field: "upTo", key: "zones.form.errors.tierAscending" });

      return;
    }

    previous = toNumber(tier.upTo);
  });

  return errors;
}

export const zoneFormSchema = z
  .object({
    name: z.string().trim().min(1, "zones.form.errors.nameRequired").max(100, "zones.form.errors.tooLong"),
    type: z.enum(["polygon", "radius", "named_area"]),
    polygon: z.array(z.tuple([z.number(), z.number()])),
    radiusKm: z.string().trim(),
    areas: z.array(z.string()),
    feeMode: z.enum(["fixed", "tiered"]),
    baseFee: z.string().trim(),
    tiers: z.array(z.object({ upTo: z.string(), fee: z.string() })),
    minOrder: z.string().trim(),
    eta: z.string().trim(),
    priority: z.string().trim(),
    isActive: z.boolean(),
  })
  .superRefine((values, context) => {
    const add = (path: string, message: string) => context.addIssue({ code: "custom", path: [path], message });

    if (values.type === "polygon" && values.polygon.length < 3) {
      add("polygon", "zones.form.errors.polygonRequired");
    }

    if (values.type === "radius" && (!/^\d+([.,]\d{1,3})?$/.test(values.radiusKm) || toNumber(values.radiusKm) <= 0 || toNumber(values.radiusKm) > 100)) {
      add("radiusKm", "zones.form.errors.radius");
    }

    if (values.type === "named_area" && values.areas.length === 0) {
      add("areas", "zones.form.errors.areasRequired");
    }

    if (values.feeMode === "fixed" && !money.test(values.baseFee)) {
      add("baseFee", "zones.form.errors.fee");
    }

    if (values.feeMode === "tiered" && (values.tiers.length < 2 || tierErrors(values.tiers).length > 0)) {
      add("tiers", values.tiers.length < 2 ? "zones.form.errors.tiersMin" : "zones.form.errors.tiers");
    }

    if (values.minOrder && !money.test(values.minOrder)) {
      add("minOrder", "zones.form.errors.amount");
    }

    if (values.eta && !/^\d{1,3}$/.test(values.eta)) {
      add("eta", "zones.form.errors.eta");
    }

    if (!/^-?\d{1,4}$/.test(values.priority)) {
      add("priority", "zones.form.errors.priority");
    }
  });

export type ZoneFormValues = z.infer<typeof zoneFormSchema>;

export function zoneFormValues(zone: Zone | null): ZoneFormValues {
  return {
    name: zone?.name ?? "",
    type: zone?.type ?? "radius",
    polygon: zone?.polygon ?? [],
    radiusKm: zone?.radiusM ? String(zone.radiusM / 1000) : "3",
    areas: zone?.areas ?? [],
    feeMode: zone?.feeMode ?? "fixed",
    baseFee: zone?.baseFee === null || zone?.baseFee === undefined ? "" : String(zone.baseFee),
    tiers: zone?.tiers.length
      ? zone.tiers.map((tier) => ({ upTo: tier.upTo === null ? "" : String(tier.upTo), fee: String(tier.fee) }))
      : [
          { upTo: "10", fee: "2" },
          { upTo: "", fee: "0" },
        ],
    minOrder: zone?.minOrder === null || zone?.minOrder === undefined ? "" : String(zone.minOrder),
    eta: zone?.etaMinutes === null || zone?.etaMinutes === undefined ? "" : String(zone.etaMinutes),
    priority: String(zone?.priority ?? 0),
    isActive: zone?.isActive ?? true,
  };
}

/*
 * Only the field of the chosen type goes
 * (the type never changes after creation).
 */
export function toZoneBody(values: ZoneFormValues, branchId: string, editing: boolean): SaveZoneDto {
  return {
    ...(editing ? {} : { branch_id: branchId, zone_type: values.type }),
    name: values.name.trim(),
    ...(values.type === "polygon" ? { boundary: latLngsToPolygon(values.polygon) } : {}),
    ...(values.type === "radius" ? { radius_m: Math.round(toNumber(values.radiusKm) * 1000) } : {}),
    ...(values.type === "named_area" ? { areas: values.areas } : {}),
    fee_mode: values.feeMode,
    ...(values.feeMode === "fixed"
      ? { base_fee: toNumber(values.baseFee), fee_tiers: null }
      : {
          base_fee: null,
          fee_tiers: values.tiers.map((tier, index) => ({
            up_to: index === values.tiers.length - 1 ? null : toNumber(tier.upTo),
            fee: toNumber(tier.fee),
          })),
        }),
    min_order_amount: values.minOrder ? toNumber(values.minOrder) : null,
    eta_minutes: values.eta ? Number(values.eta) : null,
    priority: Number(values.priority),
    ...(editing ? { is_active: values.isActive } : {}),
  };
}

/*
 * "Below 10 → 2.000 · 10 and above → free".
 */
export function describeTiers(tiers: FeeTier[]): { from: number; to: number | null; fee: number }[] {
  let from = 0;

  return tiers.map((tier) => {
    const row = { from, to: tier.upTo, fee: tier.fee };

    from = tier.upTo ?? from;

    return row;
  });
}
