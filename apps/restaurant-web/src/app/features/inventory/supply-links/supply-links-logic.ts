import {
  z,
} from "zod";

import type {
  LinkOption,
  LinkOptionDto,
  SupplyLink,
  SupplyLinkDto,
  SupplyLinkMode,
} from "./supply-links.types";

export function mapSupplyLink(dto: SupplyLinkDto): SupplyLink {
  const source =
    dto.source_type === "supplier"
      ? {
          kind: dto.source_supplier_id ? ("supplier" as const) : ("anySupplier" as const),
          id: dto.source_supplier_id,
          name: dto.source_supplier_name ?? "",
          warehouseType: null,
          branchId: null,
          branchName: null,
        }
      : {
          kind: "warehouse" as const,
          id: dto.source_warehouse_id,
          name: dto.source_warehouse_name ?? "",
          warehouseType: dto.source_warehouse_type,
          branchId: dto.source_branch_id,
          branchName: dto.source_branch_name,
        };

  return {
    id: dto.id,
    sourceType: dto.source_type,
    origin: dto.origin,
    priority: dto.priority,
    isActive: dto.is_active,
    source,
    target: {
      kind: "warehouse",
      id: dto.target_warehouse_id,
      name: dto.target_warehouse_name,
      warehouseType: dto.target_warehouse_type,
      branchId: dto.target_branch_id,
      branchName: dto.target_branch_name,
    },
    updatedAt: dto.updated_at,
  };
}

export function mapLinkOption(dto: LinkOptionDto): LinkOption {
  return {
    linkId: dto.link_id,
    warehouseId: dto.warehouse_id,
    name: dto.name,
    warehouseType: dto.warehouse_type,
    branchId: dto.branch_id,
    branchName: dto.branch_name,
    frozen: dto.status === "frozen",
    priority: dto.priority,
  };
}

/*
 * Dropdown order: priority 1 first, then by
 * name.
 */
export function sortLinkOptions(options: readonly LinkOption[], locale: string): LinkOption[] {
  return [...options].sort(
    (a, b) => a.priority - b.priority || a.name.localeCompare(b.name, locale),
  );
}

/*
 * A branch warehouse sending back to a main
 * one (the automatic "return" links).
 */
export function isReturnLink(link: Pick<SupplyLink, "source" | "target">): boolean {
  return link.source.warehouseType === "child" && link.target.warehouseType === "parent";
}

/*
 * What DELETE will do (the server decides,
 * this is what we tell people beforehand):
 * - a manual link → removed
 * - an automatic link while the mode is
 *   automatic → switched off for good (the
 *   system won't bring it back)
 */
export function deleteEffect(
  link: Pick<SupplyLink, "origin">,
  mode: SupplyLinkMode | undefined,
): "remove" | "switchOff" {
  return link.origin === "auto" && mode !== "manual" ? "switchOff" : "remove";
}

/*
 * ==========================================
 * BY WAREHOUSE (the page's main view)
 * ==========================================
 *
 * One card per warehouse: what it receives
 * ("from") and what it sends ("to"). Main
 * warehouses first, then branches by name.
 */
export interface WarehouseLinks {
  warehouseId: string;
  name: string;
  warehouseType: SupplyLink["target"]["warehouseType"];
  branchName: string | null;
  receives: SupplyLink[];
  sends: SupplyLink[];
}

export function groupByWarehouse(links: readonly SupplyLink[], locale: string): WarehouseLinks[] {
  const groups = new Map<string, WarehouseLinks>();

  const groupOf = (end: SupplyLink["target"] | SupplyLink["source"]) => {
    const id = end.id as string;
    let group = groups.get(id);

    if (!group) {
      group = {
        warehouseId: id,
        name: end.name,
        warehouseType: end.warehouseType,
        branchName: end.branchName,
        receives: [],
        sends: [],
      };
      groups.set(id, group);
    }

    return group;
  };

  for (const link of links) {
    groupOf(link.target).receives.push(link);

    if (link.source.kind === "warehouse" && link.source.id) {
      groupOf(link.source).sends.push(link);
    }
  }

  const byPriority = (a: SupplyLink, b: SupplyLink) =>
    a.priority - b.priority || a.source.name.localeCompare(b.source.name, locale);

  return [...groups.values()]
    .map((group) => ({
      ...group,
      receives: group.receives.sort(byPriority),
      sends: group.sends.sort(
        (a, b) => a.priority - b.priority || a.target.name.localeCompare(b.target.name, locale),
      ),
    }))
    .sort(
      (a, b) =>
        Number(a.warehouseType === "child") - Number(b.warehouseType === "child") ||
        (a.branchName ?? "").localeCompare(b.branchName ?? "", locale) ||
        a.name.localeCompare(b.name, locale),
    );
}

/*
 * Search: warehouse, branch or supplier name.
 */
export function matchesLink(link: SupplyLink, query: string): boolean {
  const needle = query.trim().toLocaleLowerCase();

  if (!needle) {
    return true;
  }

  return [link.source.name, link.source.branchName, link.target.name, link.target.branchName]
    .filter(Boolean)
    .some((text) => (text as string).toLocaleLowerCase().includes(needle));
}

/*
 * ==========================================
 * NEW LINK FORM
 * ==========================================
 *
 * "From [warehouse | supplier] → to
 * [warehouse]". Branch → main is allowed now;
 * the server still refuses a warehouse to
 * itself, system warehouses and duplicates.
 */
export const ANY_SUPPLIER = "__any__";

export const supplyLinkFormSchema = z
  .object({
    sourceType: z.enum(["warehouse", "supplier"]),
    sourceWarehouseId: z.string(),

    /*
     * A supplier id or ANY_SUPPLIER.
     */
    supplierId: z.string(),
    targetWarehouseId: z.string().min(1, "supplyLinks.form.errors.targetRequired"),
    priority: z
      .number({ message: "supplyLinks.form.errors.priority" })
      .int("supplyLinks.form.errors.priority")
      .min(1, "supplyLinks.form.errors.priority")
      .max(99, "supplyLinks.form.errors.priority"),
  })
  .superRefine((values, ctx) => {
    if (values.sourceType === "warehouse") {
      if (!values.sourceWarehouseId) {
        ctx.addIssue({
          code: "custom",
          path: ["sourceWarehouseId"],
          message: "supplyLinks.form.errors.sourceRequired",
        });
      } else if (values.sourceWarehouseId === values.targetWarehouseId) {
        ctx.addIssue({
          code: "custom",
          path: ["targetWarehouseId"],
          message: "supplyLinks.form.errors.self",
        });
      }
    }

    if (values.sourceType === "supplier" && !values.supplierId) {
      ctx.addIssue({
        code: "custom",
        path: ["supplierId"],
        message: "supplyLinks.form.errors.supplierRequired",
      });
    }
  });

export type SupplyLinkFormValues = z.infer<typeof supplyLinkFormSchema>;

export const SUPPLY_LINK_FORM_DEFAULTS: SupplyLinkFormValues = {
  sourceType: "warehouse",
  sourceWarehouseId: "",
  supplierId: "",
  targetWarehouseId: "",
  priority: 1,
};

export function toCreateSupplyLinkRequest(values: SupplyLinkFormValues) {
  return values.sourceType === "supplier"
    ? {
        source_type: "supplier" as const,
        source_supplier_id: values.supplierId === ANY_SUPPLIER ? null : values.supplierId,
        target_warehouse_id: values.targetWarehouseId,
        priority: values.priority,
      }
    : {
        source_type: "warehouse" as const,
        source_warehouse_id: values.sourceWarehouseId,
        target_warehouse_id: values.targetWarehouseId,
        priority: values.priority,
      };
}

/*
 * ==========================================
 * WHO MAY DELIVER TO THIS WAREHOUSE
 * ==========================================
 *
 * From its active supplier links:
 * - "none"  → no supplier link: it gets its
 *             goods by transfer only
 * - "any"   → any supplier may deliver
 * - { suppliers } → only these
 */
export type SupplierAccess =
  | "none"
  | "any"
  | { suppliers: { id: string; name: string }[] };

export function supplierAccessOf(
  links: readonly Pick<SupplyLink, "sourceType" | "isActive" | "source">[],
): SupplierAccess {
  const active = links.filter((link) => link.sourceType === "supplier" && link.isActive);

  if (active.length === 0) {
    return "none";
  }

  if (active.some((link) => link.source.kind === "anySupplier")) {
    return "any";
  }

  return {
    suppliers: active
      .filter((link) => link.source.id)
      .map((link) => ({ id: link.source.id as string, name: link.source.name })),
  };
}
