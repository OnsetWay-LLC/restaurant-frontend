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
