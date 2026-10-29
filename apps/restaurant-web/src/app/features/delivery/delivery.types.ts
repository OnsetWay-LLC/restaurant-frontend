/*
 * ==========================================
 * DELIVERY — settings (contract DLV v1)
 * ==========================================
 *
 * Part 5a: drivers (+ shifts) and delivery
 * zones. Orders, dispatch and cash come with
 * the POS. Amounts arrive as text with 4
 * decimals, dates as YYYY-MM-DD.
 */
export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

// ---------- §2 drivers ----------
export const VEHICLE_TYPES = ["motorcycle", "car", "bicycle", "on_foot"] as const;

export type VehicleType = (typeof VEHICLE_TYPES)[number];

export const AVAILABILITY_STATUSES = ["off_shift", "available", "on_delivery", "on_break", "suspended"] as const;

export type AvailabilityStatus = (typeof AVAILABILITY_STATUSES)[number];

/*
 * on_delivery is set by the system only
 * (with orders): never offered.
 */
export const SETTABLE_STATUSES = ["available", "on_break", "off_shift", "suspended"] as const satisfies readonly AvailabilityStatus[];

export interface DriverShiftDto {
  id: string;
  branch_id: string;
  branch_name?: string | null;
  status: "open" | "closed";
  started_at: string;
  ended_at?: string | null;
  notes?: string | null;
  started_by_name?: string | null;
  ended_by_name?: string | null;
}

export interface DriverDto {
  id: string;
  employee_id: string | null;
  employee: { id: string; employee_code: string | null; full_name: string | null } | null;
  name: string;
  phone: string;
  vehicle_type: VehicleType;
  vehicle_plate: string | null;
  license_no: string | null;
  license_expiry: string | null;
  license_expired: boolean;
  max_concurrent_orders: number;
  availability_status: AvailabilityStatus;
  status_reason: string | null;
  status_changed_at: string | null;
  branches: { id: string; name: string }[];
  open_shift: DriverShiftDto | null;
  active_orders: number;
  notes: string | null;
  is_active: boolean;
  archived_at: string | null;
}

export interface DriverShift {
  id: string;
  branchId: string;
  branchName: string | null;
  isOpen: boolean;
  startedAt: string;
  endedAt: string | null;
  notes: string | null;
}

export interface Driver {
  id: string;
  employeeId: string | null;
  employeeLabel: string | null;
  name: string;
  phone: string;
  vehicleType: VehicleType;
  vehiclePlate: string | null;
  licenseNo: string | null;
  licenseExpiry: string | null;
  licenseExpired: boolean;
  maxConcurrentOrders: number;
  status: AvailabilityStatus;
  statusReason: string | null;
  statusChangedAt: string | null;
  branches: { id: string; name: string }[];
  openShift: DriverShift | null;
  activeOrders: number;
  notes: string | null;
  archived: boolean;
}

export interface DriverListParams {
  branchId?: string;
  status?: AvailabilityStatus;
  archived?: "active" | "archived" | "all";
  licenseExpired?: boolean;
  search?: string;
  page: number;
  limit: number;
}

export interface SaveDriverDto {
  employee_id?: string | null;
  name?: string;
  phone: string;
  vehicle_type: VehicleType;
  vehicle_plate?: string | null;
  license_no?: string | null;
  license_expiry?: string | null;
  max_concurrent_orders: number;
  branch_ids: string[];
  notes?: string | null;
}

// ---------- §3 zones ----------
export const ZONE_TYPES = ["polygon", "radius", "named_area"] as const;

export type ZoneType = (typeof ZONE_TYPES)[number];

export type FeeMode = "fixed" | "tiered";

/*
 * GeoJSON: [lng, lat], closed (first point =
 * last point).
 */
export interface PolygonGeometry {
  type: "Polygon";
  coordinates: [number, number][][];
}

export interface FeeTierDto {
  up_to: string | number | null;
  fee: string | number;
}

export interface FeeTier {
  /*
   * Orders below this pay `fee`; null = the
   * rest.
   */
  upTo: number | null;
  fee: number;
}

export interface ZoneDto {
  id: string;
  branch_id: string;
  branch_name: string | null;
  currency_code: string | null;
  name: string;
  zone_type: ZoneType;
  boundary: PolygonGeometry | null;
  radius_m: number | null;
  areas: string[] | null;
  center: { latitude: string | number; longitude: string | number } | null;
  fee_mode: FeeMode;
  base_fee: string | null;
  fee_tiers: FeeTierDto[] | null;
  min_order_amount: string | null;
  eta_minutes: number | null;
  priority: number;
  is_active: boolean;
  archived_at: string | null;
}

export interface Zone {
  id: string;
  branchId: string;
  branchName: string | null;
  currency: string | null;
  name: string;
  type: ZoneType;
  /*
   * [lat, lng] for the map (GeoJSON is lng,
   * lat), without the closing point.
   */
  polygon: [number, number][] | null;
  radiusM: number | null;
  areas: string[];
  center: [number, number] | null;
  feeMode: FeeMode;
  baseFee: number | null;
  tiers: FeeTier[];
  minOrder: number | null;
  etaMinutes: number | null;
  priority: number;
  isActive: boolean;
  archived: boolean;
}

export interface SaveZoneDto {
  branch_id?: string;
  name: string;
  zone_type?: ZoneType;
  boundary?: PolygonGeometry | null;
  radius_m?: number | null;
  areas?: string[] | null;
  fee_mode: FeeMode;
  base_fee?: number | null;
  fee_tiers?: { up_to: number | null; fee: number }[] | null;
  min_order_amount?: number | null;
  eta_minutes?: number | null;
  priority: number;
  is_active?: boolean;
}

export interface ResolveRequestDto {
  branch_id: string;
  latitude?: number;
  longitude?: number;
  area?: string;
  order_amount?: number;
}

export interface ResolveResultDto {
  branch_id: string;
  resolution: "coordinates" | "area";
  zone: { id: string; name: string; zone_type: ZoneType; priority: number };
  currency_code: string | null;
  delivery_fee: string | null;
  fee_mode: FeeMode;
  fee_tiers: FeeTierDto[] | null;
  min_order_amount: string | null;
  eta_minutes: number | null;
  below_min_order: boolean;
  amount_missing: string | null;
  other_matches: { id: string; name: string }[];
}
