import { describe, expect, it } from "vitest";

import en from "./locales/en/restaurant/permissions.json";

/*
 * ==========================================
 * EVERY PERMISSION HAS A CLEAR NAME
 * ==========================================
 *
 * The role editor and a user's permissions
 * show each code as: section (module) → thing
 * (resource) → action. Without a text here the
 * screen falls back to the raw code ("ATT",
 * "Absence", "Override window").
 *
 * Every code the Backend's catalog returns
 * (GET /security/permissions, with its
 * owner_module — e.g. hr.* comes as "HRM") and
 * every code from docs/contracts is listed;
 * the 9-language parity test makes sure the
 * other languages have the same keys.
 */
const CODES: [code: string, ownerModule: string][] = [
  ["acc.account-mapping.configure", "ACC"],
  ["acc.chart-of-accounts.deactivate", "ACC"],
  ["acc.coa-mode.choose", "ACC"],
  ["acc.coa-consolidated.view", "ACC"],
  ["acc.accountants.manage", "ACC"],
  ["acc.branch-books.manage", "ACC"],
  ["acc.cash-voucher.view", "ACC"],
  ["acc.cash-voucher.create", "ACC"],
  ["acc.cash-voucher.void", "ACC"],
  ["acc.chart-of-accounts.configure", "ACC"],
  ["acc.chart-of-accounts.view", "ACC"],
  ["acc.general-ledger.view", "ACC"],
  ["acc.journal-entry.approve", "ACC"],
  ["acc.journal-entry.create", "ACC"],
  ["acc.journal-entry.view", "ACC"],
  ["acc.journal-entry.void", "ACC"],
  ["acc.period.approve", "ACC"],
  ["acc.period.update", "ACC"],
  ["acc.period.view", "ACC"],
  ["acc.settings.configure", "ACC"],
  ["acc.trial-balance.view", "ACC"],
  ["att.absence.run", "ATT"],
  ["att.absence.void", "ATT"],
  ["att.check_in.create", "ATT"],
  ["att.check_in.view", "ATT"],
  ["att.correction.approve", "ATT"],
  ["att.correction.create", "ATT"],
  ["att.correction.override_window", "ATT"],
  ["att.lateness.evaluate", "ATT"],
  ["att.lateness_policy.configure", "ATT"],
  ["att.leave_entitlement.configure", "ATT"],
  ["att.leave_ledger.view", "ATT"],
  ["att.leave_request.approve", "ATT"],
  ["att.leave_request.approve_excess", "ATT"],
  ["att.leave_request.create", "ATT"],
  ["att.leave_request.hr_approve", "ATT"],
  ["att.leave_type.configure", "ATT"],
  ["att.monthly_sheet.approve", "ATT"],
  ["att.monthly_sheet.generate", "ATT"],
  ["att.monthly_sheet.hr_approve", "ATT"],
  ["att.monthly_sheet.view", "ATT"],
  ["att.overtime.approve", "ATT"],
  ["att.settings.configure", "ATT"],
  ["att.shift.assign", "ATT"],
  ["att.shift.view", "ATT"],
  ["att.shift_template.configure", "ATT"],
  ["att.short_leave.approve", "ATT"],
  ["att.short_leave.create", "ATT"],
  ["att.short_leave.hr_approve", "ATT"],
  ["att.short_leave.retroactive", "ATT"],
  ["att.short_leave_conversion.run", "ATT"],
  ["att.summary.recompute", "ATT"],
  ["att.summary.view", "ATT"],
  ["delivery.commission.manage", "DLV"],
  ["delivery.commission.view", "DLV"],
  ["delivery.driver.manage", "DLV"],
  ["delivery.driver.shift.manage", "DLV"],
  ["delivery.driver.view", "DLV"],
  ["delivery.fee_policy.manage", "DLV"],
  ["delivery.fee_policy.view", "DLV"],
  ["delivery.menu_mapping.manage", "DLV"],
  ["delivery.menu_mapping.view", "DLV"],
  ["delivery.price_list.manage", "DLV"],
  ["delivery.price_list.publish", "DLV"],
  ["delivery.price_list.view", "DLV"],
  ["delivery.provider.credentials.manage", "DLV"],
  ["delivery.provider.manage", "DLV"],
  ["delivery.provider.view", "DLV"],
  ["delivery.zone.manage", "DLV"],
  ["delivery.zone.override", "DLV"],
  ["delivery.zone.view", "DLV"],
  ["hr.advance.create", "HRM"],
  ["hr.advance.disburse", "HRM"],
  ["hr.advance.hr_approve", "HRM"],
  ["hr.advance.manager_approve", "HRM"],
  ["hr.advance.repayment.record", "HRM"],
  ["hr.advance.view", "HRM"],
  ["hr.bank_transfer.create", "HRM"],
  ["hr.contract.create", "HRM"],
  ["hr.contract.update", "HRM"],
  ["hr.contract.view", "HRM"],
  ["hr.disciplinary_action.approve", "HRM"],
  ["hr.disciplinary_action.create", "HRM"],
  ["hr.disciplinary_action.view", "HRM"],
  ["hr.employee.create", "HRM"],
  ["hr.employee.update", "HRM"],
  ["hr.employee.view", "HRM"],
  ["hr.employee_document.create", "HRM"],
  ["hr.employee_document.update", "HRM"],
  ["hr.employee_document.view", "HRM"],
  ["hr.payroll.approve", "HRM"],
  ["hr.payroll.calculate", "HRM"],
  ["hr.payroll.create", "HRM"],
  ["hr.payroll.view", "HRM"],
  ["hr.payroll_settings.configure", "HRM"],
  ["hr.performance.configure", "HRM"],
  ["hr.performance.review", "HRM"],
  ["hr.performance.view", "HRM"],
  ["hr.position.create", "HRM"],
  ["hr.position.update", "HRM"],
  ["hr.position.view", "HRM"],
  ["hr.salary.view", "HRM"],
  ["hr.shift_swap.approve", "HRM"],
  ["hr.shift_swap.create", "HRM"],
  ["hr.statutory_config.configure", "HRM"],
  ["inv.balance.view", "INV"],
  ["inv.batch.block", "INV"],
  ["inv.batch.view", "INV"],
  ["inv.count.approve", "INV"],
  ["inv.count.create", "INV"],
  ["inv.count.update", "INV"],
  ["inv.item.configure", "INV"],
  ["inv.movement.create", "INV"],
  ["inv.movement.override_fefo", "INV"],
  ["inv.movement.view", "INV"],
  ["inv.reorder_alert.view", "INV"],
  ["inv.reorder_policy.configure", "INV"],
  ["inv.settings.configure", "INV"],
  ["inv.valuation.view", "INV"],
  ["inv.voucher.create", "INV"],
  ["inv.voucher.post", "INV"],
  ["inv.voucher.reverse", "INV"],
  ["inv.voucher.view", "INV"],
  ["inv.voucher_type.manage", "INV"],
  ["inv.warehouse.create", "INV"],
  ["inv.warehouse.freeze", "INV"],
  ["inv.warehouse.update", "INV"],
  ["inv.warehouse.view", "INV"],
  ["inv.warehouse_supply_link.create", "INV"],
  ["inv.warehouse_supply_link.view", "INV"],
  ["mnu.branding.configure", "MNU"],
  ["mnu.branding.view", "MNU"],
  ["mnu.category.create", "MNU"],
  ["mnu.category.update", "MNU"],
  ["mnu.combo.create", "MNU"],
  ["mnu.combo.update", "MNU"],
  ["mnu.item.configure_availability", "MNU"],
  ["mnu.item.configure_tax", "MNU"],
  ["mnu.item.create", "MNU"],
  ["mnu.item.suspend", "MNU"],
  ["mnu.item.update", "MNU"],
  ["mnu.item.view", "MNU"],
  ["mnu.item_modifier.configure", "MNU"],
  ["mnu.item_modifier.override_branch", "MNU"],
  ["mnu.modifier.create", "MNU"],
  ["mnu.modifier.update", "MNU"],
  ["mnu.price.configure", "MNU"],
  ["org.branch.create", "ORG"],
  ["org.branch.update", "ORG"],
  ["org.branch.view", "ORG"],
  ["org.department.manage", "ORG"],
  ["org.department.view", "ORG"],
  ["org.fx_rate.manage", "ORG"],
  ["org.fx_rate.view", "ORG"],
  ["org.restaurant.update", "ORG"],
  ["org.restaurant.view", "ORG"],
  ["pos.payment.create", "POS"],
  ["pos.refund.approve", "POS"],
  ["pos.sale.create", "POS"],
  ["pur.supplier.create", "PUR"],
  ["pur.supplier.update", "PUR"],
  ["pur.supplier.view", "PUR"],
  ["sec.audit.view", "SEC"],
  ["sec.field_permission.configure", "SEC"],
  ["sec.permission.view", "SEC"],
  ["sec.record_rule.configure", "SEC"],
  ["sec.role.create", "SEC"],
  ["sec.role.update", "SEC"],
  ["sec.scope.manage", "SEC"],
  ["sec.scope.view", "SEC"],
  ["sec.session.revoke", "SEC"],
  ["sec.session.view", "SEC"],
  ["sec.sod_rule.configure", "SEC"],
  ["sec.temporary_grant.approve", "SEC"],
  ["sec.user.create", "SEC"],
  ["sec.user.update", "SEC"],
  ["sec.user.view", "SEC"],
  ["tax.branch_rate.configure", "TAX"],
  ["tax.calculation_log.view", "TAX"],
  ["tax.compute.preview", "TAX"],
  ["tax.config.configure", "TAX"],
  ["frn.view", "FRN"],
  ["frn.settings.manage", "FRN"],
  ["frn.run.manage", "FRN"],
  ["frn.run.post", "FRN"],
  ["tax.config.view", "TAX"],
  ["tax.exemption.approve", "TAX"],
  ["tax.exemption.request", "TAX"],
  ["tax.exemption.view", "TAX"],
  ["test.read", "test"],
  ["trf.batch_trace.view", "TRF"],
  ["trf.control_tower.view", "TRF"],
  ["trf.goods_issue.create", "TRF"],
  ["trf.goods_receipt.create", "TRF"],
  ["trf.goods_receipt.finalize", "TRF"],
  ["trf.in_transit_stock.view", "TRF"],
  ["trf.performance_report.view", "TRF"],
  ["trf.return_in_transit.create", "TRF"],
  ["trf.shipment.recall", "TRF"],
  ["trf.shipment.update", "TRF"],
  ["trf.transfer.reverse", "TRF"],
  ["trf.transfer_request.approve", "TRF"],
  ["trf.transfer_request.cancel", "TRF"],
  ["trf.transfer_request.create", "TRF"],
  ["trf.transfer_request.reject", "TRF"],
  ["trf.transfer_request.submit", "TRF"],
  ["trf.transfer_request.update", "TRF"],
  ["trf.transfer_request.view", "TRF"],
  ["trf.transfer_template.create", "TRF"],
  ["trf.transfer_template.delete_soft", "TRF"],
  ["trf.transfer_template.view", "TRF"],
  ["trf.variance.classify", "TRF"],
  ["uom.category.configure", "UOM"],
  ["uom.category.create", "UOM"],
  ["uom.category.view", "UOM"],
  ["uom.convert.view", "UOM"],
  ["uom.item-unit.configure", "UOM"],
  ["uom.item-unit.view", "UOM"],
  ["uom.item_unit.configure", "UOM"],
  ["uom.item_unit.view", "UOM"],
  ["uom.unit.configure", "UOM"],
  ["uom.unit.create", "UOM"],
  ["uom.unit.view", "UOM"],
];

/*
 * Same split as the matrix (permission-model
 * parsePermissionCode): "test.read" has no
 * middle part, so the thing is "test".
 */
function parse(code: string) {
  const parts = code.split(".");

  if (parts.length < 3) {
    return { resource: parts[0], action: parts[1] };
  }

  return {
    resource: parts.slice(0, -1).join("."),
    action: parts[parts.length - 1],
  };
}

const labels = en as {
  modules: Record<string, string>;
  resources: Record<string, string>;
  actions: Record<string, string>;
};

describe("permission labels", () => {
  it.each(CODES)("%s has a section, a thing and an action name", (code, ownerModule) => {
    const { resource, action } = parse(code);
    const module = ownerModule.toUpperCase();

    expect(labels.modules[module], `section ${module}`).toBeTruthy();
    expect(labels.resources[resource], `thing ${resource}`).toBeTruthy();
    expect(labels.actions[action], `action ${action}`).toBeTruthy();
  });
});
