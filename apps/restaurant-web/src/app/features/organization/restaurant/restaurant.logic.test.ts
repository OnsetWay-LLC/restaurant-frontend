import { describe, expect, it } from "vitest";

import {
  buildRestaurantPatch,
  changesLocalization,
  restaurantFormSchema,
  restaurantFormValues,
} from "./restaurant-form";

import type { RestaurantProfile } from "./restaurant.types";

const PROFILE: RestaurantProfile = {
  id: "r1",
  name: "Onset Way Restaurant",
  legalName: "Onset Restaurant Demo",
  email: "restaurant@example.com",
  phone: "0790000000",
  commercialRegistrationNumber: null,
  taxNumber: null,
  countryCode: "JO",
  currencyCode: "JOD",
  timezone: "Asia/Amman",
  menuLanguages: ["ar", "en"],
  createdAt: "2026-08-31T12:17:34.920Z",
  updatedAt: "2026-09-20T08:43:42.519Z",
};

describe("restaurant form", () => {
  it("nulls become empty fields", () => {
    expect(restaurantFormValues(PROFILE).taxNumber).toBe("");
  });

  it("nothing changed → empty patch (Save stays disabled)", () => {
    expect(buildRestaurantPatch(PROFILE, restaurantFormValues(PROFILE))).toEqual({});
  });

  it("only changed fields, trimmed; emptied optional field → null", () => {
    const values = {
      ...restaurantFormValues(PROFILE),
      name: "  Onset Way  ",
      legalName: "",
      taxNumber: "TX-1",
    };

    expect(buildRestaurantPatch(PROFILE, values)).toEqual({
      name: "Onset Way",
      legal_name: null,
      tax_number: "TX-1",
    });
  });

  it("validates limits from §5", () => {
    const ok = restaurantFormSchema.safeParse(restaurantFormValues(PROFILE));
    const bad = restaurantFormSchema.safeParse({
      ...restaurantFormValues(PROFILE),
      name: "",
      email: "not-an-email",
      phone: "1".repeat(31),
      currencyCode: "JO",
    });

    expect(ok.success).toBe(true);
    expect(bad.success).toBe(false);
    expect(bad.error?.issues.map((issue) => issue.path[0]).sort()).toEqual([
      "currencyCode",
      "email",
      "name",
      "phone",
    ]);
  });

  it("empty email is fine (optional)", () => {
    expect(
      restaurantFormSchema.safeParse({ ...restaurantFormValues(PROFILE), email: "" }).success,
    ).toBe(true);
  });

  it("warns on currency / time zone change", () => {
    expect(
      changesLocalization(PROFILE, { currencyCode: "USD", timezone: "Asia/Amman" }),
    ).toEqual({ currency: true, timezone: false });
  });
});
