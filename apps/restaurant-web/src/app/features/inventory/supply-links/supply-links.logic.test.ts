import { describe, expect, it } from "vitest";

import {
  ANY_SUPPLIER,
  deleteEffect,
  groupByWarehouse,
  isReturnLink,
  mapSupplyLink,
  matchesLink,
  sortLinkOptions,
  SUPPLY_LINK_FORM_DEFAULTS,
  supplierAccessOf,
  supplyLinkFormSchema,
  toCreateSupplyLinkRequest,
} from "./supply-links-logic";

import type { LinkOption, SupplyLinkDto } from "./supply-links.types";

const dto = (extra: Partial<SupplyLinkDto>): SupplyLinkDto => ({
  id: "l1",
  source_type: "warehouse",
  origin: "auto",
  priority: 1,
  is_active: true,
  source_warehouse_id: "main",
  source_warehouse_code: "WH-MAIN",
  source_warehouse_name: "Main store",
  source_warehouse_type: "parent",
  source_branch_id: null,
  source_branch_name: null,
  source_supplier_id: null,
  source_supplier_code: null,
  source_supplier_name: null,
  target_warehouse_id: "kh",
  target_warehouse_code: "KH-01",
  target_warehouse_name: "Khalda store",
  target_warehouse_type: "child",
  target_branch_id: "b-kh",
  target_branch_name: "Khalda",
  created_at: "2026-10-20T10:00:00Z",
  updated_at: "2026-10-20T10:00:00Z",
  ...extra,
});

describe("mapSupplyLink", () => {
  it("warehouse → warehouse", () => {
    const link = mapSupplyLink(dto({}));

    expect(link.source).toMatchObject({ kind: "warehouse", id: "main", name: "Main store" });
    expect(link.target).toMatchObject({ id: "kh", branchName: "Khalda" });
  });

  it("supplier null = any supplier", () => {
    expect(
      mapSupplyLink(dto({ source_type: "supplier", source_warehouse_id: null, source_warehouse_type: null })).source
        .kind,
    ).toBe("anySupplier");
    expect(
      mapSupplyLink(dto({ source_type: "supplier", source_supplier_id: "s1", source_supplier_name: "Fresh Co" }))
        .source,
    ).toMatchObject({ kind: "supplier", id: "s1", name: "Fresh Co" });
  });
});

describe("rules shown to people", () => {
  it("branch → main is a return", () => {
    const back = mapSupplyLink(
      dto({
        source_warehouse_id: "kh",
        source_warehouse_type: "child",
        target_warehouse_id: "main",
        target_warehouse_type: "parent",
      }),
    );

    expect(isReturnLink(back)).toBe(true);
    expect(isReturnLink(mapSupplyLink(dto({})))).toBe(false);
  });

  it("deleting an automatic link in automatic mode only switches it off", () => {
    expect(deleteEffect({ origin: "auto" }, "automatic")).toBe("switchOff");
    expect(deleteEffect({ origin: "auto" }, "manual")).toBe("remove");
    expect(deleteEffect({ origin: "manual" }, "automatic")).toBe("remove");
  });
});

describe("groupByWarehouse", () => {
  it("one card per warehouse, main first; supplier links only on the receiver", () => {
    const links = [
      mapSupplyLink(dto({})),
      mapSupplyLink(dto({ id: "l2", source_type: "supplier", source_warehouse_id: null, target_warehouse_id: "main", target_warehouse_name: "Main store", target_warehouse_type: "parent", target_branch_id: null, target_branch_name: null })),
    ];

    const groups = groupByWarehouse(links, "en");

    expect(groups.map((group) => group.warehouseId)).toEqual(["main", "kh"]);
    expect(groups[0].receives.map((link) => link.id)).toEqual(["l2"]);
    expect(groups[0].sends.map((link) => link.id)).toEqual(["l1"]);
    expect(groups[1].receives.map((link) => link.id)).toEqual(["l1"]);
  });

  it("search matches warehouses, branches and suppliers", () => {
    const link = mapSupplyLink(dto({}));

    expect(matchesLink(link, "khalda")).toBe(true);
    expect(matchesLink(link, "abdoun")).toBe(false);
    expect(matchesLink(link, " ")).toBe(true);
  });
});

describe("dropdown options", () => {
  it("priority 1 first, then by name", () => {
    const option = (name: string, priority: number): LinkOption => ({
      linkId: name,
      warehouseId: name,
      name,
      warehouseType: "child",
      branchId: null,
      branchName: null,
      frozen: false,
      priority,
    });

    expect(sortLinkOptions([option("B", 2), option("C", 1), option("A", 1)], "en").map((o) => o.name)).toEqual([
      "A",
      "C",
      "B",
    ]);
  });
});

describe("new link form", () => {
  it("needs a source and refuses a warehouse to itself", () => {
    expect(supplyLinkFormSchema.safeParse({ ...SUPPLY_LINK_FORM_DEFAULTS, targetWarehouseId: "kh" }).success).toBe(
      false,
    );
    expect(
      supplyLinkFormSchema.safeParse({ ...SUPPLY_LINK_FORM_DEFAULTS, sourceWarehouseId: "kh", targetWarehouseId: "kh" })
        .success,
    ).toBe(false);
  });

  it("branch → main is allowed now", () => {
    expect(
      supplyLinkFormSchema.safeParse({ ...SUPPLY_LINK_FORM_DEFAULTS, sourceWarehouseId: "kh", targetWarehouseId: "main" })
        .success,
    ).toBe(true);
  });

  it("any supplier is sent as null", () => {
    expect(
      toCreateSupplyLinkRequest({
        ...SUPPLY_LINK_FORM_DEFAULTS,
        sourceType: "supplier",
        supplierId: ANY_SUPPLIER,
        targetWarehouseId: "main",
      }),
    ).toEqual({ source_type: "supplier", source_supplier_id: null, target_warehouse_id: "main", priority: 1 });
  });
});

describe("supplierAccessOf (who may deliver to a warehouse)", () => {
  const supplierLink = (extra: Partial<SupplyLinkDto>) =>
    mapSupplyLink(dto({ source_type: "supplier", source_warehouse_id: null, source_warehouse_type: null, ...extra }));

  it("no active supplier link → transfers only", () => {
    expect(supplierAccessOf([])).toBe("none");
    expect(supplierAccessOf([mapSupplyLink(dto({}))])).toBe("none");
    expect(supplierAccessOf([supplierLink({ is_active: false })])).toBe("none");
  });

  it("an 'any supplier' link opens it to every supplier", () => {
    expect(supplierAccessOf([supplierLink({}), supplierLink({ source_supplier_id: "s1", source_supplier_name: "Fresh" })])).toBe(
      "any",
    );
  });

  it("otherwise only the linked suppliers", () => {
    expect(supplierAccessOf([supplierLink({ source_supplier_id: "s1", source_supplier_name: "Bakery" })])).toEqual({
      suppliers: [{ id: "s1", name: "Bakery" }],
    });
  });
});
