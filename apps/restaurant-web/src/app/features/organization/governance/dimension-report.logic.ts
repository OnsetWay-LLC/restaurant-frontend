/*
 * ==========================================
 * DIMENSION REPORT — built in the browser
 * ==========================================
 *
 * No report endpoint exists for dimensions
 * yet (asked from the backend, findings §11).
 * Until then the page joins what exists:
 *   - each dimension's values (N6 §4)
 *   - the tags on each branch / cost center
 *     (GET /dimension-tags)
 *   - revenue / expense / net per branch and
 *     per cost center (N7 cost-center report)
 *
 * A value's figures = the records tagged with
 * it or with a value under it, each record
 * counted once. A cost center whose branch is
 * already counted in the same set is skipped,
 * so nothing is added twice.
 */

export interface Figures {
  revenue: number;
  expense: number;
  net: number;
}

export const ZERO: Figures = { revenue: 0, expense: 0, net: 0 };

export interface ReportEntity {
  kind: "branch" | "cost_center";
  id: string;
  name: string;

  /*
   * The cost center's branch (for the
   * double-count check); the branch's own id
   * for a branch.
   */
  branchId: string;
  valueIds: readonly string[];
  figures: Figures | null;
}

export interface ReportValue {
  id: string;
  parentId: string | null;
  name: string;
}

export interface ReportRow {
  valueId: string;
  name: string;
  depth: number;
  branches: string[];
  centers: string[];
  figures: Figures;
}

export interface DimensionReport {
  rows: ReportRow[];
  untaggedBranches: string[];
  untaggedFigures: Figures;
  unusedValues: string[];

  /*
   * Records carrying more than one value of
   * this dimension (their figures show under
   * each, the total counts them once).
   */
  multiTagged: string[];
  total: Figures;
  tagged: number;
}

export const toNumber = (value: unknown): number => {
  const number = typeof value === "number" ? value : Number(value ?? 0);

  return Number.isFinite(number) ? number : 0;
};

export const figuresOf = (box: { revenue?: unknown; expense?: unknown; net?: unknown } | null | undefined): Figures | null =>
  box ? { revenue: toNumber(box.revenue), expense: toNumber(box.expense), net: toNumber(box.net) } : null;

const add = (a: Figures, b: Figures | null): Figures =>
  b ? { revenue: a.revenue + b.revenue, expense: a.expense + b.expense, net: a.net + b.net } : a;

/*
 * Sum a set of records once each; a cost
 * center is left out when its branch is in
 * the set.
 */
export function sumOnce(entities: readonly ReportEntity[]): Figures {
  const branches = new Set(entities.filter((row) => row.kind === "branch").map((row) => row.branchId));
  const seen = new Set<string>();
  let out = ZERO;

  for (const row of entities) {
    const key = `${row.kind}:${row.id}`;

    if (seen.has(key)) continue;
    seen.add(key);
    if (row.kind === "cost_center" && branches.has(row.branchId)) continue;
    out = add(out, row.figures);
  }

  return out;
}

/*
 * Values in tree order (parents first) with
 * their depth.
 */
export function orderValues(values: readonly ReportValue[]): { value: ReportValue; depth: number }[] {
  const ids = new Set(values.map((row) => row.id));
  const kids = new Map<string | null, ReportValue[]>();

  for (const row of values) {
    const parent = row.parentId && ids.has(row.parentId) ? row.parentId : null;

    kids.set(parent, [...(kids.get(parent) ?? []), row]);
  }

  const out: { value: ReportValue; depth: number }[] = [];
  const walk = (parent: string | null, depth: number) => {
    for (const row of kids.get(parent) ?? []) {
      out.push({ value: row, depth });
      walk(row.id, depth + 1);
    }
  };

  walk(null, 0);

  return out;
}

export function buildDimensionReport(values: readonly ReportValue[], entities: readonly ReportEntity[]): DimensionReport {
  const ordered = orderValues(values);
  const valueIds = new Set(values.map((row) => row.id));
  const parentOf = new Map(values.map((row) => [row.id, row.parentId && valueIds.has(row.parentId) ? row.parentId : null]));

  /*
   * Each record's own values in this
   * dimension.
   */
  const own = entities.map((entity) => ({ entity, ids: entity.valueIds.filter((id) => valueIds.has(id)) }));

  /*
   * Records under each value: tagged with it
   * or with a value below it.
   */
  const under = new Map<string, ReportEntity[]>();

  for (const { entity, ids } of own) {
    const reached = new Set<string>();

    for (const id of ids) {
      for (let at: string | null = id; at && !reached.has(at); at = parentOf.get(at) ?? null) reached.add(at);
    }

    for (const id of reached) under.set(id, [...(under.get(id) ?? []), entity]);
  }

  const rows: ReportRow[] = ordered.map(({ value, depth }) => {
    const list = under.get(value.id) ?? [];

    return {
      valueId: value.id,
      name: value.name,
      depth,
      branches: list.filter((row) => row.kind === "branch").map((row) => row.name),
      centers: list.filter((row) => row.kind === "cost_center").map((row) => row.name),
      figures: sumOnce(list),
    };
  });

  const taggedEntities = own.filter((row) => row.ids.length > 0).map((row) => row.entity);
  const untagged = own.filter((row) => row.ids.length === 0 && row.entity.kind === "branch").map((row) => row.entity);

  /*
   * Two values of the same dimension where
   * neither is under the other = really two
   * picks (a parent + its child is fine).
   */
  const multiTagged = own
    .filter(({ ids }) => {
      const leaves = ids.filter((id) => !ids.some((other) => other !== id && isUnder(other, id, parentOf)));

      return leaves.length > 1;
    })
    .map((row) => row.entity.name);

  return {
    rows,
    untaggedBranches: untagged.map((row) => row.name),
    untaggedFigures: sumOnce(untagged),
    unusedValues: rows.filter((row) => row.branches.length === 0 && row.centers.length === 0).map((row) => row.name),
    multiTagged,
    total: sumOnce(taggedEntities),
    tagged: taggedEntities.length,
  };
}

function isUnder(child: string, ancestor: string, parentOf: Map<string, string | null>): boolean {
  for (let at = parentOf.get(child) ?? null; at; at = parentOf.get(at) ?? null) {
    if (at === ancestor) return true;
  }

  return false;
}

/*
 * CSV for Excel: BOM + quoted cells.
 */
const cell = (value: unknown) => {
  const text = String(value ?? "");

  return /[",\n\r;]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

const BOM = String.fromCharCode(0xfeff);

export function toCsv(header: readonly string[], lines: readonly (readonly unknown[])[]): string {
  return `${BOM}${[header, ...lines].map((line) => line.map(cell).join(",")).join("\r\n")}\r\n`;
}

export const money = (value: number) => value.toFixed(2);
