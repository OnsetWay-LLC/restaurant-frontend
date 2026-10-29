import { describe, expect, it } from "vitest";

import {
  allowedStatuses,
  describeTiers,
  driverActions,
  driverFormSchema,
  driverFormValues,
  latLngsToPolygon,
  mapZone,
  polygonToLatLngs,
  tierErrors,
  toDriverBody,
  toZoneBody,
  zoneFormSchema,
  zoneFormValues,
} from "./delivery-logic";

import type { Driver } from "./delivery.types";

const driver = (over: Partial<Driver> = {}): Driver => ({
  id: "d1",
  employeeId: null,
  employeeLabel: null,
  name: "Khaled",
  phone: "+962791112233",
  vehicleType: "motorcycle",
  vehiclePlate: null,
  licenseNo: null,
  licenseExpiry: null,
  licenseExpired: false,
  maxConcurrentOrders: 3,
  status: "off_shift",
  statusReason: null,
  statusChangedAt: null,
  branches: [{ id: "b1", name: "Abdoun" }],
  openShift: null,
  activeOrders: 0,
  notes: null,
  archived: false,
  ...over,
});

const shift = { id: "s1", branchId: "b1", branchName: "Abdoun", isOpen: true, startedAt: "2026-10-29T08:00:00Z", endedAt: null, notes: null };

describe("drivers (DLV §2)", () => {
  it("international phone, a name or an employee, at least one branch", () => {
    const values = driverFormValues(null, "b1");

    expect(driverFormSchema.safeParse({ ...values, name: "Ali", phone: "+962791112233" }).success).toBe(true);
    expect(driverFormSchema.safeParse({ ...values, name: "Ali", phone: "0791112233" }).success).toBe(false);
    expect(driverFormSchema.safeParse({ ...values, name: "", phone: "+962791112233" }).success).toBe(false);
    expect(driverFormSchema.safeParse({ ...values, employeeId: "e1", name: "", phone: "+962791112233" }).success).toBe(true);
    expect(driverFormSchema.safeParse({ ...values, name: "Ali", phone: "+962791112233", branchIds: [] }).success).toBe(false);
    expect(driverFormSchema.safeParse({ ...values, name: "Ali", phone: "+962791112233", maxConcurrentOrders: "0" }).success).toBe(false);
  });

  it("editing can unlink the employee; empty optional fields are cleared", () => {
    const body = toDriverBody({ ...driverFormValues(driver({ employeeId: "e1" }), null), employeeId: "", vehiclePlate: " " }, true);

    expect(body).toMatchObject({ employee_id: null, name: "Khaled", vehicle_plate: null, branch_ids: ["b1"], max_concurrent_orders: 3 });
  });

  it("status rules: available / on a break need a shift, off shift needs none", () => {
    expect(allowedStatuses(driver())).toEqual(["suspended"]);
    expect(allowedStatuses(driver({ status: "available", openShift: shift }))).toEqual(["on_break", "suspended"]);
  });

  it("a suspended driver can't open a shift; one on shift can't be removed", () => {
    const can = { manage: true, shift: true };

    expect(driverActions(driver({ status: "suspended" }), can)).toMatchObject({ openShift: false, changeStatus: true });
    expect(driverActions(driver({ status: "available", openShift: shift }), can)).toMatchObject({ openShift: false, closeShift: true, archive: false });
    expect(driverActions(driver({ archived: true }), can)).toMatchObject({ edit: false, restore: true, openShift: false });
  });
});

describe("zones (DLV §3)", () => {
  it("GeoJSON [lng, lat] closed ring ↔ map points", () => {
    const geometry = latLngsToPolygon([
      [31.94, 35.93],
      [31.94, 35.95],
      [31.97, 35.95],
    ]);

    expect(geometry.coordinates[0]).toEqual([
      [35.93, 31.94],
      [35.95, 31.94],
      [35.95, 31.97],
      [35.93, 31.94],
    ]);
    expect(polygonToLatLngs(geometry)).toEqual([
      [31.94, 35.93],
      [31.94, 35.95],
      [31.97, 35.95],
    ]);
  });

  it("tiers go up; only the last is open", () => {
    expect(tierErrors([{ upTo: "10", fee: "2" }, { upTo: "", fee: "0" }])).toEqual([]);
    expect(tierErrors([{ upTo: "10", fee: "2" }, { upTo: "5", fee: "1" }, { upTo: "", fee: "0" }])[0]).toMatchObject({ index: 1, field: "upTo" });
    expect(describeTiers([{ upTo: 10, fee: 2 }, { upTo: null, fee: 0 }])).toEqual([
      { from: 0, to: 10, fee: 2 },
      { from: 10, to: null, fee: 0 },
    ]);
  });

  it("each type needs its own field", () => {
    const base = zoneFormValues(null);

    expect(zoneFormSchema.safeParse({ ...base, name: "Center", baseFee: "1" }).success).toBe(true);
    expect(zoneFormSchema.safeParse({ ...base, name: "East", type: "polygon", baseFee: "1" }).success).toBe(false);
    expect(zoneFormSchema.safeParse({ ...base, name: "North", type: "named_area", baseFee: "1" }).success).toBe(false);
    expect(zoneFormSchema.safeParse({ ...base, name: "Center", radiusKm: "0", baseFee: "1" }).success).toBe(false);
  });

  it("body: only the chosen type's field; tiers with an open last row", () => {
    const body = toZoneBody({ ...zoneFormValues(null), name: "Center", radiusKm: "2.5", feeMode: "tiered", minOrder: "5", eta: "30", priority: "1" }, "b1", false);

    expect(body).toEqual({
      branch_id: "b1",
      zone_type: "radius",
      name: "Center",
      radius_m: 2500,
      fee_mode: "tiered",
      base_fee: null,
      fee_tiers: [
        { up_to: 10, fee: 2 },
        { up_to: null, fee: 0 },
      ],
      min_order_amount: 5,
      eta_minutes: 30,
      priority: 1,
    });
  });

  it("a circle zone keeps the branch as its centre", () => {
    const zone = mapZone({
      id: "z",
      branch_id: "b1",
      branch_name: "Abdoun",
      currency_code: "JOD",
      name: "Center",
      zone_type: "radius",
      boundary: null,
      radius_m: 3000,
      areas: null,
      center: { latitude: "31.9454", longitude: "35.8822" },
      fee_mode: "fixed",
      base_fee: "1.0000",
      fee_tiers: null,
      min_order_amount: null,
      eta_minutes: 30,
      priority: 0,
      is_active: true,
      archived_at: null,
    });

    expect([zone.center, zone.baseFee, zone.radiusM]).toEqual([[31.9454, 35.8822], 1, 3000]);
  });
});
