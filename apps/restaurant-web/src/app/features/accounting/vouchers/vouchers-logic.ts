import {
  z,
} from "zod";

import {
  isCalendarDay,
} from "../../../lib/calendar-day";

import {
  fromUnits,
  toUnits,
} from "../../../lib/money";

import {
  amountInRange,
} from "../../../lib/amount-range";

import type {
  CashVoucher,
  CashVoucherDto,
  CreateVoucherRequestDto,
  EmployeePurpose,
  PaymentMethod,
  VoucherKind,
  VoucherPartyType,
} from "./vouchers.types";

export function mapVoucher(dto: CashVoucherDto): CashVoucher {
  return {
    id: dto.id,
    number: dto.voucher_number,
    kind: dto.kind,
    date: dto.voucher_date,
    bookId: dto.book_branch_id,
    bookName: dto.book_branch_name ?? null,
    cashAccount: dto.cash_account ?? null,
    counterAccount: dto.counter_account ?? null,
    partyType: dto.party_type,
    partyId: dto.party_id ?? null,
    partyName: dto.party_name ?? null,
    employeePurpose: dto.employee_purpose ?? null,
    amount: dto.amount,
    method: dto.payment_method,
    reference: dto.reference ?? null,
    description: dto.description ?? null,
    entryId: dto.journal_entry_id ?? null,
    entryNumber: dto.journal_entry_number ?? null,
    status: dto.status,
    voidReason: dto.void_reason ?? null,
    voidedAt: dto.voided_at ?? null,
    createdAt: dto.created_at,
    sourceReturnId: dto.source_return_id ?? null,
    debitNoteId: dto.debit_note_id ?? null,
  };
}

const AMOUNT = /^\d+([.,]\d{1,4})?$/;

export const voucherFormSchema = z
  .object({
    kind: z.enum(["receipt", "payment"]),
    date: z.string().min(1, "vouchers.errors.dateRequired"),
    cashAccountId: z.string().min(1, "vouchers.errors.cashRequired"),
    partyType: z.enum(["supplier", "delivery_provider", "employee", "account"]),
    partyId: z.string(),
    employeePurpose: z.enum(["advance", "salary"]),
    counterAccountId: z.string(),
    amount: z.string().trim(),
    method: z.enum(["cash", "bank_transfer", "cheque", "card", "wallet"]),
    reference: z.string().trim().max(100, "vouchers.errors.tooLong"),
    description: z.string().trim().max(500, "vouchers.errors.tooLong"),
  })
  .superRefine((values, context) => {
    if (values.date && !isCalendarDay(values.date)) {
      context.addIssue({ code: "custom", path: ["date"], message: "vouchers.errors.dateInvalid" });
    }

    if (!AMOUNT.test(values.amount) || (toUnits(values.amount.replace(",", ".")) ?? 0n) <= 0n) {
      context.addIssue({ code: "custom", path: ["amount"], message: "vouchers.errors.amount" });
    } else if (!amountInRange(values.amount)) {
      context.addIssue({ code: "custom", path: ["amount"], message: "vouchers.errors.amountTooBig" });
    }

    if (values.partyType === "account") {
      if (!values.counterAccountId) {
        context.addIssue({ code: "custom", path: ["counterAccountId"], message: "vouchers.errors.counterRequired" });
      } else if (values.counterAccountId === values.cashAccountId) {
        context.addIssue({ code: "custom", path: ["counterAccountId"], message: "vouchers.errors.sameAccount" });
      }
    } else if (!values.partyId) {
      context.addIssue({ code: "custom", path: ["partyId"], message: "vouchers.errors.partyRequired" });
    }
  });

export type VoucherFormValues = z.infer<typeof voucherFormSchema>;

export function voucherFormValues(kind: VoucherKind, today: string): VoucherFormValues {
  return {
    kind,
    date: today,
    cashAccountId: "",
    partyType: kind === "receipt" ? "delivery_provider" : "supplier",
    partyId: "",
    employeePurpose: "advance",
    counterAccountId: "",
    amount: "",
    method: "cash",
    reference: "",
    description: "",
  };
}

/*
 * Only the fields of the chosen party type
 * (§8: party_id for a supplier / delivery
 * company / employee, counter_account_id for
 * "account", employee_purpose for an
 * employee). Amounts go as strings.
 */
export function toVoucherBody(values: VoucherFormValues, bookId: string): CreateVoucherRequestDto {
  const amount = fromUnits(toUnits(values.amount.replace(",", ".")) ?? 0n);

  return {
    kind: values.kind,
    book_branch_id: bookId,
    voucher_date: values.date,
    cash_account_id: values.cashAccountId,
    party_type: values.partyType as VoucherPartyType,
    ...(values.partyType === "account" ? { counter_account_id: values.counterAccountId } : { party_id: values.partyId }),
    ...(values.partyType === "employee" ? { employee_purpose: values.employeePurpose as EmployeePurpose } : {}),
    amount,
    payment_method: values.method as PaymentMethod,
    ...(values.reference ? { reference: values.reference } : {}),
    ...(values.description ? { description: values.description } : {}),
  };
}

/*
 * A voucher is voided once; a supplier
 * payment already set against invoices is
 * voided from the supplier's payments
 * (VOUCHER_HAS_INVOICE_ALLOCATIONS).
 */
export function canVoidVoucher(voucher: Pick<CashVoucher, "status">, canVoid: boolean): boolean {
  return canVoid && voucher.status === "posted";
}

export const voidReasonSchema = z.object({
  reason: z.string().trim().min(3, "vouchers.errors.reasonShort").max(500, "vouchers.errors.tooLong"),
});
