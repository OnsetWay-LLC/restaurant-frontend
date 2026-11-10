/*
 * DLV v1 §0. "(tenant)" codes must be
 * granted for the whole restaurant.
 */
export const DLV = {
  zoneView: "delivery.zone.view",
  zoneManage: "delivery.zone.manage",
  zoneOverride: "delivery.zone.override",
  driverView: "delivery.driver.view",
  driverManage: "delivery.driver.manage",
  driverShiftManage: "delivery.driver.shift.manage",
  providerView: "delivery.provider.view",
  providerManage: "delivery.provider.manage",
  providerCredentials: "delivery.provider.credentials.manage",
  commissionView: "delivery.commission.view",
  commissionManage: "delivery.commission.manage",
  feePolicyView: "delivery.fee_policy.view",
  feePolicyManage: "delivery.fee_policy.manage",
  priceListView: "delivery.price_list.view",
  priceListManage: "delivery.price_list.manage",
  priceListPublish: "delivery.price_list.publish",
  menuMappingView: "delivery.menu_mapping.view",
  menuMappingManage: "delivery.menu_mapping.manage",
} as const;

/*
 * D1_DLV §1 (seed 080) — delivery orders,
 * dispatch, driver cash, platform orders and
 * settlement with the platforms.
 */
export const DLV_OPS = {
  orderView: "delivery.order.view",
  orderCreate: "delivery.order.create",
  orderManage: "delivery.order.manage",
  addressChangeLate: "delivery.address.change_late",
  promiseAdjust: "delivery.promise.adjust",
  statusForce: "delivery.status.force",
  retryOverride: "delivery.retry.override",
  dispatchView: "delivery.dispatch.view",
  dispatchAssign: "delivery.dispatch.assign",
  floatIssue: "delivery.float.issue",
  settlementView: "delivery.settlement.view",
  settlementManage: "delivery.settlement.manage",
  settlementApproveVariance: "delivery.settlement.approve_variance",
  providerOrderView: "delivery.provider_order.view",
  providerOrderManage: "delivery.provider_order.manage",
  providerOrderPriceOverride: "delivery.provider_order.price_override",
  statementView: "delivery.statement.view",
  statementImport: "delivery.statement.import",
  reconView: "delivery.recon.view",
  reconManage: "delivery.recon.manage",
  disputeManage: "delivery.dispute.manage",
  disputeApprove: "delivery.dispute.approve",
  cycleView: "delivery.cycle.view",
  cyclePost: "delivery.cycle.post",
  cycleClose: "delivery.cycle.close",
  taxInvoiceManage: "delivery.tax_invoice.manage",
  reportView: "delivery.report.view",
  opsConfigure: "delivery.ops.configure",
} as const;

/*
 * N5_DLV_PLAT §1 (seed 088) — platform
 * adapters, outbound queue, menu sync,
 * ratings.
 */
export const DLV_PLAT = {
  view: "delivery.platform.view",
  configure: "delivery.platform.configure",
  manage: "delivery.platform.manage",
  ratingView: "delivery.platform.rating.view",
} as const;

/*
 * D2_MAP — maps, tracking, proof of delivery.
 */
export const MAP = {
  providerView: "map.provider.view",
  providerManage: "map.provider.manage",
  retentionManage: "map.retention.manage",
  geocodeUse: "map.geocode.use",
  addressGeocode: "map.address.geocode",
  trackingReport: "map.tracking.report",
  trackingView: "map.tracking.view",
  consentManage: "map.consent.manage",
  trackingLinkManage: "map.tracking_link.manage",
  podView: "map.pod.view",
  podManage: "map.pod.manage",
  podCapture: "map.pod.capture",
} as const;
