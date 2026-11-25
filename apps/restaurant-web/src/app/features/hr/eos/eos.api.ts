import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  menuGet,
  menuSend,
} from "../../menu/menu-common";

import {
  listEmployees,
} from "../employees/employees.api";

import {
  namesById,
  normalizeEosRows,
  normalizeRunResult,
} from "./eos-logic";

/*
 * ==========================================
 * END-OF-SERVICE PROVISION — REQUESTS
 * ==========================================
 *
 *   GET  /hr/eos-provisions?period=YYYY-MM   hr.payroll.view
 *   POST /hr/eos-provisions/run {period}     hr.payroll.approve
 */
const KEY = ["hr", "eos-provisions"] as const;

export function useEosProvisions(period: string, enabled = true) {
  return useQuery({
    queryKey: [...KEY, period],
    queryFn: async () => normalizeEosRows(await menuGet<unknown>("/hr/eos-provisions", { period })),
    enabled,
  });
}

/*
 * A run posts entries: the provision list and
 * the accounting screens refresh.
 */
export function useRunEosProvision() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async ({ period, key }: { period: string; key: string }) =>
      normalizeRunResult(await menuSend<unknown>("post", "/hr/eos-provisions/run", { period }, key), period),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: KEY }),
        client.invalidateQueries({ queryKey: ["accounting"] }),
      ]);
    },
  });
}

/*
 * Employee names for the rows (the rows carry
 * the employee's ID only). Every page of the
 * employee list (100 a page, at most 20).
 */
const PAGE = 100;
const MAX_PAGES = 20;

export function useEmployeeNames(enabled: boolean) {
  return useQuery({
    queryKey: ["hr", "employees", "names"],
    queryFn: async () => {
      const first = await listEmployees({ page: 1, limit: PAGE });
      const items = [...first.items];
      const pages = Math.min(MAX_PAGES, Math.ceil(first.total / PAGE));

      for (let page = 2; page <= pages; page += 1) {
        items.push(...(await listEmployees({ page, limit: PAGE })).items);
      }

      return namesById(items);
    },
    enabled,
    staleTime: 5 * 60_000,
  });
}
