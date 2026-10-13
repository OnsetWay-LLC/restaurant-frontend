import {
  getApiClient,
} from "@onsetway/api-client";

import type {
  PageDto,
} from "../attendance/attendance.types";

import {
  mapBankSummary,
  mapCalculate,
  mapEndOfService,
  mapLine,
  mapRates,
  mapRun,
  mapSettings,
} from "./payroll-logic";

import type {
  BankSummary,
  BankSummaryDto,
  CalculateResult,
  CalculateResultDto,
  CreateSsRateDto,
  EndOfService,
  EndOfServiceDto,
  PayrollLine,
  PayrollLineDto,
  PayrollRun,
  PayrollRunDto,
  PayrollSettings,
  PayrollSettingsDto,
  RunStatus,
  SsRateDto,
  SsRates,
  SsRatesDto,
  UpdatePayrollSettingsDto,
} from "./payroll.types";

/*
 * ==========================================
 * PAYROLL API (HR v1.1 §10 + v1.2 §3)
 * ==========================================
 *
 * GET/PUT  /hr/payroll-settings                        hr.payroll.view / hr.payroll_settings.configure
 * GET/POST /hr/social-security-rates                   hr.payroll.view / hr.statutory_config.configure
 * POST/GET /hr/payroll-runs (?year&status)             hr.payroll.create / hr.payroll.view
 * GET      /hr/payroll-runs/:id                        hr.payroll.view
 * GET      /hr/payroll-runs/:id/lines?branch_id&search&page&limit   hr.payroll.view
 * POST     /hr/payroll-runs/:id/actions/calculate|submit            hr.payroll.calculate
 * POST     /hr/payroll-runs/:id/actions/approve|reject {reason}     hr.payroll.approve
 * POST     /hr/payroll-runs/:id/actions/cancel                      hr.payroll.create
 * GET      /hr/payroll-runs/:id/bank-file (+ /summary)              hr.bank_transfer.create
 * GET      /hr/me/payslips?year=                                    any linked employee
 * GET      /hr/employees/:id/end-of-service?as_of=                  hr.payroll.view
 */
const client = () => getApiClient();

// ---------- settings ----------
export async function getPayrollSettings(): Promise<PayrollSettings> {
  const { data } = await client().get<PayrollSettingsDto>("/hr/payroll-settings");

  return mapSettings(data);
}

export async function updatePayrollSettings(body: UpdatePayrollSettingsDto): Promise<PayrollSettings> {
  const { data } = await client().put<PayrollSettingsDto>("/hr/payroll-settings", body);

  return mapSettings(data);
}

// ---------- social security ----------
export async function getSsRates(): Promise<SsRates> {
  const { data } = await client().get<SsRatesDto>("/hr/social-security-rates");

  return mapRates(data);
}

export async function addSsRate(body: CreateSsRateDto): Promise<void> {
  await client().post<SsRateDto>("/hr/social-security-rates", body);
}

// ---------- runs ----------
export interface RunListParams {
  year?: number;
  status?: RunStatus;
}

/*
 * A plain list (one run a month): newest
 * month first.
 */
export async function listRuns(p: RunListParams): Promise<PayrollRun[]> {
  const { data } = await client().get<PayrollRunDto[]>("/hr/payroll-runs", { params: { year: p.year, status: p.status } });

  return data.map(mapRun).sort((a, b) => b.period.localeCompare(a.period) || b.createdAt.localeCompare(a.createdAt));
}

export async function createRun(period: string): Promise<PayrollRun> {
  const { data } = await client().post<PayrollRunDto>("/hr/payroll-runs", { period });

  return mapRun(data);
}

export async function getRun(id: string): Promise<PayrollRun> {
  const { data } = await client().get<PayrollRunDto>(`/hr/payroll-runs/${id}`);

  return mapRun(data);
}

export interface LineParams {
  branchId?: string;
  search?: string;
  page: number;
  limit: number;
}

export async function listLines(id: string, p: LineParams): Promise<{ items: PayrollLine[]; total: number }> {
  const { data } = await client().get<PageDto<PayrollLineDto>>(`/hr/payroll-runs/${id}/lines`, {
    params: { branch_id: p.branchId, search: p.search || undefined, page: p.page, limit: p.limit },
  });

  return { items: data.items.map(mapLine), total: data.total };
}

export async function calculateRun(id: string): Promise<CalculateResult> {
  const { data } = await client().post<CalculateResultDto>(`/hr/payroll-runs/${id}/actions/calculate`);

  return mapCalculate(data);
}

export type RunAction = "submit" | "approve" | "reject" | "cancel";

export async function runAction(id: string, action: RunAction, reason?: string): Promise<PayrollRun> {
  const { data } = await client().post<PayrollRunDto>(`/hr/payroll-runs/${id}/actions/${action}`, action === "reject" ? { reason } : undefined);

  return mapRun(data);
}

// ---------- bank file ----------
export async function getBankSummary(id: string): Promise<BankSummary> {
  const { data } = await client().get<BankSummaryDto>(`/hr/payroll-runs/${id}/bank-file/summary`);

  return mapBankSummary(data);
}

/*
 * The CSV comes through the client (it needs
 * the token) as a Blob; its name from
 * Content-Disposition.
 */
export async function downloadBankFile(id: string, fallbackName: string): Promise<{ blob: Blob; filename: string }> {
  const response = await client().get<Blob>(`/hr/payroll-runs/${id}/bank-file`, { responseType: "blob" });
  const headers = (response.headers ?? {}) as Record<string, unknown>;
  const match = /filename="?([^";]+)"?/i.exec(String(headers["content-disposition"] ?? ""));

  return { blob: response.data, filename: match?.[1] ?? fallbackName };
}

// ---------- my payslips ----------
export async function listMyPayslips(year: number): Promise<PayrollLine[]> {
  const { data } = await client().get<PayrollLineDto[]>("/hr/me/payslips", { params: { year } });

  return data.map(mapLine).sort((a, b) => (b.period ?? "").localeCompare(a.period ?? ""));
}

// ---------- end of service ----------
export async function getEndOfService(employeeId: string, asOf?: string): Promise<EndOfService> {
  const { data } = await client().get<EndOfServiceDto>(`/hr/employees/${employeeId}/end-of-service`, {
    params: { as_of: asOf || undefined },
  });

  return mapEndOfService(data);
}
