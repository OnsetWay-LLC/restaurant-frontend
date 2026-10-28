import {
  z,
} from "zod";

import {
  toApiError,
} from "@onsetway/api-client";

import type {
  CreatePositionRequestDto,
  OrgChartNodeDto,
  OrgChartRow,
  Position,
  PositionDto,
  UpdatePositionRequestDto,
} from "./positions.types";

/*
 * ==========================================
 * POSITION LOGIC (v1.0 §3)
 * ==========================================
 */
export function mapPosition(dto: PositionDto): Position {
  return {
    id: dto.id,
    title: dto.title,
    departmentId: dto.department_id,
    reportsToId: dto.reports_to_position_id,
    gradeLevel: dto.grade_level,
    active: dto.active,
    archivedAt: dto.archived_at ?? null,
    createdAt: dto.created_at,
  };
}

export const GRADE_MAX = 99;

export const positionFormSchema = z.object({
  title: z.string().trim().min(1, "positions.form.titleRequired").max(100, "employees.form.errors.tooLong"),
  departmentId: z.string(),
  reportsToId: z.string(),
  gradeLevel: z
    .string()
    .trim()
    .refine(
      (value) => value === "" || (/^\d+$/.test(value) && Number(value) <= GRADE_MAX),
      "positions.form.gradeInvalid",
    ),
});

export type PositionFormValues = z.infer<typeof positionFormSchema>;

export function positionToForm(position: Position | null, defaults: Partial<PositionFormValues> = {}): PositionFormValues {
  return {
    title: position?.title ?? "",
    departmentId: position?.departmentId ?? "",
    reportsToId: position?.reportsToId ?? "",
    gradeLevel: position?.gradeLevel !== null && position?.gradeLevel !== undefined ? String(position.gradeLevel) : "",
    ...defaults,
  };
}

export function toCreatePositionRequest(values: PositionFormValues): CreatePositionRequestDto {
  const body: CreatePositionRequestDto = {
    title: values.title.trim(),
  };

  if (values.departmentId) body.department_id = values.departmentId;
  if (values.reportsToId) body.reports_to_position_id = values.reportsToId;
  if (values.gradeLevel.trim()) body.grade_level = Number(values.gradeLevel);

  return body;
}

export function buildPositionPatch(position: Position, values: PositionFormValues): UpdatePositionRequestDto {
  const patch: UpdatePositionRequestDto = {};
  const grade = values.gradeLevel.trim() ? Number(values.gradeLevel) : null;

  if (values.title.trim() !== position.title) patch.title = values.title.trim();
  if (values.departmentId !== (position.departmentId ?? "")) patch.department_id = values.departmentId || null;
  if (values.reportsToId !== (position.reportsToId ?? "")) patch.reports_to_position_id = values.reportsToId || null;
  if (grade !== position.gradeLevel) patch.grade_level = grade;

  return patch;
}

/*
 * Positions that may be "reports to": active,
 * not itself and not one below it
 * (CIRCULAR_HIERARCHY).
 */
export function reportsToOptions(positions: readonly Position[], selfId: string | null): Position[] {
  const below = new Set<string>();

  if (selfId) {
    const queue = [selfId];

    while (queue.length > 0) {
      const current = queue.shift();

      for (const position of positions) {
        if (position.reportsToId === current && !below.has(position.id)) {
          below.add(position.id);
          queue.push(position.id);
        }
      }
    }
  }

  return positions.filter((position) => position.active && position.id !== selfId && !below.has(position.id));
}

/*
 * POSITION_IN_USE → how many people / child
 * positions block the stop.
 */
export function positionInUse(error: unknown): { employees: number; children: number } | null {
  const apiError = toApiError(error);

  if (apiError.code !== "POSITION_IN_USE") {
    return null;
  }

  return {
    employees: Number(apiError.data?.active_employees ?? 0) || 0,
    children: Number(apiError.data?.active_children ?? 0) || 0,
  };
}

/*
 * The org chart as flat rows with parent ids
 * (for the tree list).
 */
export function flattenOrgChart(roots: readonly OrgChartNodeDto[]): OrgChartRow[] {
  const rows: OrgChartRow[] = [];

  const walk = (node: OrgChartNodeDto, parentId: string | null) => {
    rows.push({
      id: node.id,
      parentId,
      title: node.title,
      departmentId: node.department_id,
      gradeLevel: node.grade_level,
      employees: (node.employees ?? []).map((employee) => ({
        id: employee.id,
        code: employee.employee_code ?? null,
        name: employee.full_name ?? employee.employee_code ?? "—",
      })),
      directReports: node.direct_reports_count ?? 0,
    });

    for (const child of node.children ?? []) {
      walk(child, node.id);
    }
  };

  for (const root of roots) {
    walk(root, null);
  }

  return rows;
}

export function sortPositions(positions: readonly Position[], locale: string): Position[] {
  return [...positions].sort(
    (a, b) =>
      Number(b.active) - Number(a.active) ||
      (a.gradeLevel ?? 999) - (b.gradeLevel ?? 999) ||
      a.title.localeCompare(b.title, locale),
  );
}
