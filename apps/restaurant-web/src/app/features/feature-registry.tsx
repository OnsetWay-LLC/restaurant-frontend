import {
  Armchair,
  Trash2,
  MessageSquareText,
  Hash,
  HandHeart,
  LockKeyhole,
  QrCode,
  ScanLine,
  ChefHat,
  ClipboardCheck,
  CookingPot,
  PieChart,
  CirclePause,
  BellDot,
  Megaphone,
  BookMarked,
  BookOpenText,
  ArrowLeftRight,
  BriefcaseBusiness,
  Network,
  BellRing,
  FileWarning,
  Boxes,
  ClipboardList,
  Building2,
  CalendarClock,
  CalendarRange,
  FolderTree,
  Link2,
  Scale,
  History,
  IdCard,
  KeyRound,
  Layers,
  MapPin,
  Package,
  Ruler,
  ShieldCheck,
  FileCog,
  FileStack,
  SlidersHorizontal,
  Truck,
  Gauge,
  UserRound,
  Users,
  Warehouse,
  CalendarCheck2,
  CalendarDays,
  Clock3,
  FilePenLine,
  Fingerprint,
  HandHelping,
  Timer,
  CalendarHeart,
  CalendarClock as CalendarClockIcon,
  WalletCards,
  CalendarX2,
  CalendarCog,
  AlarmClockMinus,
  FileSpreadsheet,
  Gavel,
  HandCoins,
  Wallet,
  Calculator,
  ShieldPlus,
  TrendingUp,
  ListChecks,
  Palette,
  Signature,
  Landmark,
  Percent,
  GitBranch,
  BadgePercent,
  FileClock,
  ReceiptText,
  Coins,
  Bike,
  MapPinned,
  Store,
  Library,
  Settings2,
  Contact,
  FileBarChart,
  Combine,
  CalendarCheck,
  FileSignature,
  FileSearch,
  ShoppingCart,
  PackageCheck,
  PackageMinus,
  FileMinus2,
  Ship,
  BarChart3,
  ListPlus,
  UtensilsCrossed,
  Undo2,
  Banknote,
  CreditCard,
  MonitorSmartphone,
  MessageSquareLock,
  Flame,
  Tags,
} from "lucide-react";

import {
  CalendarClock as ReservationsIcon,
  ConciergeBell as TableServiceIcon,
  Globe as OnlineOrdersIcon,
  MonitorSmartphone as KioskOrdersIcon,
  Settings2 as OnlineSettingsIcon,
} from "lucide-react";

import {
  KioskOrdersPage,
} from "./dining/KioskOrdersPage";

import {
  KSK,
} from "./dining/kiosk-common";

import {
  ServiceCallsPage,
} from "./dining/ServiceCallsPage";

import {
  DRC,
} from "./direct/direct-common";

import {
  OnlineOrdersPage,
} from "./direct/OnlineOrdersPage";

import {
  OnlineSettingsPage,
} from "./direct/OnlineSettingsPage";

import {
  ReservationsPage as TableBookingsPage,
} from "./direct/ReservationsPage";

import {
  Archive as EinArchiveIcon,
  DatabaseBackup as BackupIcon,
  DatabaseZap as BranchExportIcon,
  EyeOff as FieldAccessIcon,
  FileBadge as CertifiedReportIcon,
  FileWarning as RejectionReasonIcon,
  Grid3x3 as RoleMatrixIcon,
  RefreshCcw as EinPolicyIcon,
  Scale as SodIcon,
  ScrollText as AuditLogIcon,
  ShieldQuestion as RestoreApprovalIcon,
  UserRoundSearch as MyActivityIcon,
} from "lucide-react";

import {
  AuditLogPage,
} from "./security/audit/AuditLogPage";

import {
  MyActivityPage,
} from "./security/audit/MyActivityPage";

import {
  SEC_AUDIT,
} from "./security/audit/audit-logic";

import {
  FieldPermissionsPage,
} from "./security/governance/FieldPermissionsPage";

import {
  RoleMatrixPage,
} from "./security/governance/RoleMatrixPage";

import {
  SodRulesPage,
} from "./security/governance/SodRulesPage";

import {
  GOV,
} from "./security/governance/governance-logic";

import {
  CertifiedReportsPage,
} from "./reports/CertifiedReportsPage";

import {
  RPT,
} from "./reports/reports-logic";

import {
  BackupsPage,
} from "./settings/backup/BackupsPage";

import {
  BranchExportPage,
} from "./settings/branch-export/BranchExportPage";

import {
  BRANCH_EXPORT,
} from "./settings/branch-export/branch-export-logic";

import {
  RestoreRequestsPage,
} from "./settings/backup/RestoreRequestsPage";

import {
  BACKUP,
} from "./settings/backup/backup-logic";

import {
  EinvoiceArchivePage,
} from "./tax/einvoicing/EinvoiceArchivePage";

import {
  EinvoicingPolicyPage,
} from "./tax/einvoicing/EinvoicingPolicyPage";

import {
  RejectionReasonsPage,
} from "./tax/einvoicing/RejectionReasonsPage";

import {
  EIN,
} from "./tax/einvoicing/einvoicing-logic";

import {
  ApprovalInboxPage,
} from "./approvals/ApprovalInboxPage";

import {
  ApprovalSettingsPage,
} from "./approvals/ApprovalSettingsPage";

import {
  APR,
} from "./approvals/approvals-permissions";

import {
  ExchangeRatesPage,
} from "./accounting/fx/ExchangeRatesPage";

import {
  DriversPage,
} from "./delivery/drivers/DriversPage";

import {
  ZonesPage,
} from "./delivery/zones/ZonesPage";

import {
  ProvidersPage,
} from "./delivery/providers/ProvidersPage";

import {
  ProviderDetailPage,
} from "./delivery/providers/ProviderDetailPage";

import {
  PriceListPage,
} from "./delivery/catalog/PriceListPage";

import {
  DLV,
  DLV_OPS,
  DLV_PLAT,
  MAP as MAP_PERMS,
} from "./delivery/delivery-permissions";

import {
  Banknote as DriverCashIcon,
  ClipboardList as DeliveryOrdersIcon,
  GitCompareArrows as DeliverySettlementIcon,
  Map as MapSettingsIcon,
  PlugZap as DeliveryPlatformIcon,
  Radar as LiveDriversIcon,
  ShoppingBag as PlatformOrdersIcon,
} from "lucide-react";

import {
  DeliveryOrdersPage,
} from "./delivery/orders/OrdersPage";

import {
  DriverCashPage,
} from "./delivery/driver-cash/DriverCashPage";

import {
  PlatformOrdersPage,
} from "./delivery/platform-orders/PlatformOrdersPage";

import {
  DeliverySettlementPage,
} from "./delivery/settlement/SettlementPage";

import {
  DeliveryPlatformPage,
} from "./delivery/platform/PlatformHubPage";

import {
  MapSettingsPage,
} from "./delivery/maps/MapSettingsPage";

import {
  LiveDriversPage,
} from "./delivery/maps/LiveDriversPage";

import {
  TaxSetupPage,
} from "./tax/TaxSetupPage";

import {
  BranchRatesPage,
} from "./tax/BranchRatesPage";

import {
  RateOverridesPage,
} from "./tax/RateOverridesPage";

import {
  ExemptionsPage,
} from "./tax/ExemptionsPage";

import {
  TaxPreviewPage,
} from "./tax/TaxPreviewPage";

import {
  TaxAuditPage,
} from "./tax/TaxAuditPage";

import {
  CalculationLogPage,
} from "./tax/CalculationLogPage";

import {
  TAX,
} from "./tax/tax-permissions";

import {
  PayrollRunPage,
} from "./hr/payroll/PayrollRunPage";

import {
  ReviewCriteriaPage,
} from "./hr/performance/ReviewCriteriaPage";

import {
  ReviewPage,
} from "./hr/performance/ReviewPage";

import {
  ReviewsListPage,
} from "./hr/performance/ReviewsListPage";

import {
  PayrollRunsPage,
} from "./hr/payroll/PayrollRunsPage";

import {
  PayrollSettingsPage,
} from "./settings/payroll/PayrollSettingsPage";

import {
  SocialSecurityRatesPage,
} from "./settings/payroll/SocialSecurityRatesPage";

import {
  AdvancePage,
} from "./hr/advances/AdvancePage";

import {
  AdvancesPage,
} from "./hr/advances/AdvancesPage";

import {
  AdvancePolicyPage,
} from "./hr/advances/AdvancePolicyPage";

import {
  AdvancesOverviewPage,
} from "./hr/advances/AdvancesOverviewPage";

import {
  MonthlySheetPage,
} from "./attendance/monthly/MonthlySheetPage";

import {
  MonthlySheetsPage,
} from "./attendance/monthly/MonthlySheetsPage";

import {
  DisciplinaryActionsPage,
} from "./hr/discipline/DisciplinaryActionsPage";

import {
  AbsencesPage,
} from "./attendance/leaves/AbsencesPage";

import {
  LatenessPolicyPage,
} from "./attendance/leaves/LatenessPolicyPage";

import {
  LeaveBalancesPage,
} from "./attendance/leaves/LeaveBalancesPage";

import {
  LeaveRequestsPage,
} from "./attendance/leaves/LeaveRequestsPage";

import {
  LeaveTypesPage,
} from "./attendance/leaves/LeaveTypesPage";

import {
  ADV,
  ATT,
  DISC,
  PAY,
  PERF,
} from "@onsetway/self-service";

import {
  DailyAttendancePage,
} from "./attendance/daily/DailyAttendancePage";

import {
  PunchesPage,
} from "./attendance/daily/PunchesPage";

import {
  CorrectionsPage,
} from "./attendance/decisions/CorrectionsPage";

import {
  OvertimePage,
} from "./attendance/decisions/OvertimePage";


import {
  GoToAccount,
} from "./attendance/me/GoToAccount";

import {
  AttendanceSettingsPage,
} from "./attendance/settings/AttendanceSettingsPage";

import {
  ShiftSchedulePage,
} from "./attendance/shifts/ShiftSchedulePage";

import {
  ShiftTemplatesPage,
} from "./attendance/shifts/ShiftTemplatesPage";

import {
  ShiftSwapsPage,
} from "./attendance/swaps/ShiftSwapsPage";

import {
  StockCountPage,
} from "./inventory/counts/StockCountPage";

import {
  StockCountsListPage,
} from "./inventory/counts/StockCountsListPage";

import {
  ReorderAlertsPage,
} from "./inventory/reorder/ReorderAlertsPage";

import {
  InTransitStockPage,
} from "./inventory/transfers/InTransitStockPage";

import {
  TransferDetailPage,
} from "./inventory/transfers/TransferDetailPage";

import {
  TransferFormPage,
} from "./inventory/transfers/TransferFormPage";

import {
  TransferPerformancePage,
} from "./inventory/transfers/TransferPerformancePage";

import {
  TransfersListPage,
} from "./inventory/transfers/TransfersListPage";

import {
  TransferTemplatesPage,
} from "./inventory/transfers/TransferTemplatesPage";

import {
  IntercompanyPage,
} from "./inventory/transfers/IntercompanyPage";

import {
  PendingVariancesPage,
} from "./inventory/transfers/PendingVariancesPage";

import {
  RecurringTransfersPage,
} from "./inventory/transfers/RecurringTransfersPage";

import {
  TransferPricingPage,
} from "./inventory/transfers/TransferPricingPage";

import {
  TransferSettingsPage,
} from "./inventory/transfers/TransferSettingsPage";

import {
  TransferSuggestionsPage,
} from "./inventory/transfers/TransferSuggestionsPage";

import {
  ReservationsPage,
} from "./inventory/reservations/ReservationsPage";

import {
  VoucherDetailPage,
} from "./inventory/vouchers/VoucherDetailPage";

import {
  VoucherFormPage,
} from "./inventory/vouchers/VoucherFormPage";

import {
  VouchersListPage,
} from "./inventory/vouchers/VouchersListPage";

import {
  VoucherTypesPage,
} from "./settings/vouchers/VoucherTypesPage";

import {
  CategoriesPage,
} from "./menu/categories/CategoriesPage";

import {
  ItemsListPage as MenuItemsListPage,
} from "./menu/items/ItemsListPage";

import {
  ItemDetailPage as MenuItemDetailPage,
} from "./menu/items/ItemDetailPage";

import {
  NewItemPage,
} from "./menu/items/NewItemPage";

import {
  CostReportPage,
} from "./recipes/CostReportPage";

import {
  DIN,
} from "./dining/dining-common";

import {
  PublicQrPage,
} from "./dining/PublicQrPage";

import {
  QrSettingsPage,
} from "./dining/QrSettingsPage";

import {
  TablesPage,
} from "./dining/TablesPage";

import {
  TerminalsPage as PosTerminalsPage,
} from "./pos/TerminalsPage";

import {
  StaffPinsPage as PosStaffPinsPage,
} from "./pos/StaffPinsPage";

import {
  RemoteCodesPage as PosRemoteCodesPage,
} from "./pos/RemoteCodesPage";

import {
  PosSettingsPage,
} from "./pos/PosSettingsPage";

import {
  DiscountPolicyPage as PosDiscountPolicyPage,
} from "./pos/DiscountPolicyPage";

import {
  KitchenStationsPage as PosKitchenStationsPage,
} from "./pos/KitchenStationsPage";

import {
  InvoicesPage as PosInvoicesPage,
} from "./pos/InvoicesPage";

import {
  InvoiceDetailPage as PosInvoiceDetailPage,
} from "./pos/InvoiceDetailPage";

import {
  RefundsPage as PosRefundsPage,
} from "./pos/RefundsPage";

import {
  RefundDetailPage as PosRefundDetailPage,
} from "./pos/RefundDetailPage";

import {
  ChequesPage as PosChequesPage,
} from "./pos/ChequesPage";

import {
  ChequeDetailPage as PosChequeDetailPage,
} from "./pos/ChequeDetailPage";

import {
  CreditLimitsPage as PosCreditLimitsPage,
} from "./pos/CreditLimitsPage";

import {
  ShiftsPage as PosShiftsPage,
} from "./pos/ShiftsPage";

import {
  ShiftDetailPage as PosShiftDetailPage,
} from "./pos/ShiftDetailPage";

import {
  CashSessionsPage as PosCashSessionsPage,
} from "./pos/CashSessionsPage";

import {
  CashSessionDetailPage as PosCashSessionDetailPage,
} from "./pos/CashSessionDetailPage";

import {
  BusinessDaysPage as PosBusinessDaysPage,
} from "./pos/BusinessDaysPage";

import {
  HandoversPage as PosHandoversPage,
} from "./pos/HandoversPage";

import {
  TipsPage as PosTipsPage,
} from "./pos/TipsPage";

import {
  EmployeeRiskPage as PosEmployeeRiskPage,
} from "./pos/EmployeeRiskPage";

import {
  RevenueClassesPage as PosRevenueClassesPage,
} from "./pos/RevenueClassesPage";

import {
  WasteLogPage as PosWasteLogPage,
} from "./pos/WasteLogPage";

import {
  QuickNotesPage as PosQuickNotesPage,
} from "./pos/QuickNotesPage";

import {
  PluCodesPage as PosPluCodesPage,
} from "./pos/PluCodesPage";

import {
  TipDistributionsPage as PosTipDistributionsPage,
} from "./pos/TipDistributionsPage";

import {
  TipDistributionDetailPage as PosTipDistributionDetailPage,
} from "./pos/TipDistributionDetailPage";

import {
  OperatingPeriodsPage as PosOperatingPeriodsPage,
} from "./pos/OperatingPeriodsPage";

import {
  PeriodDetailPage as PosPeriodDetailPage,
} from "./pos/PeriodDetailPage";

import {
  SettlementsPage as PosSettlementsPage,
} from "./pos/SettlementsPage";

import {
  SettlementDetailPage as PosSettlementDetailPage,
} from "./pos/SettlementDetailPage";

import {
  MyPinPage as PosMyPinPage,
} from "./pos/MyPinPage";

import {
  POS,
} from "./pos/pos-common";

import {
  KitchenSettingsPage,
} from "./recipes/KitchenSettingsPage";

import {
  ProductionPage,
} from "./recipes/ProductionPage";

import {
  RecipeApprovalsPage,
} from "./recipes/RecipeApprovalsPage";

import {
  RecipeDetailPage,
} from "./recipes/RecipeDetailPage";

import {
  RecipesListPage,
} from "./recipes/RecipesListPage";

import {
  RCP,
} from "./recipes/recipes-common";

/*
 * PRODUCTION (K2/K3) + QUALITY (K4)
 */
import {
  Ban as HoldIcon,
  Factory as ProductionOrdersIcon,
  GitPullRequestArrow as RecipeChangeIcon,
  LayoutDashboard as ClarityIcon,
  MessageSquareWarning as ComplaintIcon,
  Recycle as ReworkIcon,
  Siren as QualityAlertIcon,
  Soup as StaffMealIcon,
  Thermometer as HaccpIcon,
} from "lucide-react";

import {
  ProductionOrderDetailPage,
} from "./production/ProductionOrderDetailPage";

import {
  ProductionOrdersPage,
} from "./production/ProductionOrdersPage";

import {
  ProductionSettingsPage,
} from "./production/ProductionSettingsPage";

import {
  ReworksPage,
} from "./production/ReworksPage";

import {
  PRD,
} from "./production/prd-common";

import {
  KitchenClarityPage,
} from "./production/planning/KitchenClarityPage";

import {
  PlanDetailPage,
} from "./production/planning/PlanDetailPage";

import {
  PlanningSettingsPage,
} from "./production/planning/PlanningSettingsPage";

import {
  PlansPage,
} from "./production/planning/PlansPage";

import {
  RecipeChangeDetailPage,
} from "./production/planning/RecipeChangeDetailPage";

import {
  RecipeChangesPage,
} from "./production/planning/RecipeChangesPage";

import {
  PPL,
} from "./production/planning/ppl-common";

import {
  BatchHoldsPage,
} from "./quality/BatchHoldsPage";

import {
  ComplaintsPage,
} from "./quality/ComplaintsPage";

import {
  CompliancePage,
} from "./quality/CompliancePage";

import {
  HaccpPage,
} from "./quality/HaccpPage";

import {
  QualityAlertsPage,
} from "./quality/QualityAlertsPage";

import {
  QualitySettingsPage,
} from "./quality/QualitySettingsPage";

import {
  StaffMealsPage,
} from "./quality/StaffMealsPage";

import {
  VariancePage,
} from "./quality/VariancePage";

import {
  WastePage,
} from "./quality/WastePage";

import {
  QLT,
} from "./quality/qlt-common";

import {
  SuspendedItemsPage,
} from "./menu/items/SuspendedItemsPage";

import {
  MNU,
} from "./menu/menu-common";

import {
  ModifierGroupsPage,
} from "./menu/modifiers/ModifierGroupsPage";

import {
  CombosListPage,
} from "./menu/combos/CombosListPage";

import {
  NewComboPage,
} from "./menu/combos/NewComboPage";

import {
  ComboDetailPage,
} from "./menu/combos/ComboDetailPage";

import {
  COMBO,
} from "./menu/combos/combos";

import {
  MissingPricesPage,
} from "./menu/missing-prices/MissingPricesPage";

import {
  PUR,
} from "./purchasing/purchasing-permissions";

import {
  SupplierDetailPage,
} from "./purchasing/suppliers/SupplierDetailPage";

import {
  SuppliersListPage,
} from "./purchasing/suppliers/SuppliersListPage";

import {
  PurchasingSettingsPage,
} from "./purchasing/settings/PurchasingSettingsPage";

import {
  SupplierScoresPage,
} from "./purchasing/scores/SupplierScoresPage";

import {
  PurchaseRequestDetailPage,
  PurchaseRequestsPage,
} from "./purchasing/docs/RequestsPages";

import {
  RfqDetailPage,
  RfqsPage,
} from "./purchasing/docs/RfqsPages";

import {
  InvoiceDetailPage,
  InvoicesPage,
  PaymentsPage,
} from "./purchasing/docs/InvoicesPages";

import {
  DebitNoteDetailPage,
  DebitNotesPage,
  LandedCostDetailPage,
  LandedCostsPage,
  ReturnDetailPage,
  ReturnsPage,
} from "./purchasing/docs/ReturnsPages";

import {
  PurchasingReportsPage,
  StatementDetailPage,
  StatementsPage,
} from "./purchasing/docs/StatementsPages";

import {
  GoodsReceiptDetailPage,
  GoodsReceiptsPage,
} from "./purchasing/docs/ReceiptsPages";

import {
  PurchaseOrderDetailPage,
  PurchaseOrdersPage,
} from "./purchasing/docs/OrdersPages";

import {
  INV,
  TRF,
  UOM,
} from "./inventory/inventory-permissions";

import {
  ACC,
  FX,
} from "./accounting/accounting-permissions";

import {
  ChartOfAccountsPage,
} from "./accounting/accounts/ChartOfAccountsPage";

import {
  BooksPage,
} from "./accounting/books/BooksPage";

import {
  CashVouchersPage,
} from "./accounting/vouchers/CashVouchersPage";

import {
  PartyBalancesPage,
} from "./accounting/parties/PartyBalancesPage";

import {
  PartyStatementPage,
} from "./accounting/parties/PartyStatementPage";

import {
  FinancialStatementsPage,
} from "./accounting/reports/FinancialStatementsPage";

import {
  ConsolidatedPage,
} from "./accounting/reports/ConsolidatedPage";

import {
  YearClosePage,
} from "./accounting/periods/YearClosePage";

import {
  TaxReturnPage,
} from "./accounting/tax-return/TaxReturnPage";

import {
  IncomeTaxPage,
} from "./accounting/income-tax/IncomeTaxPage";

import {
  AccountingSettingsPage,
} from "./accounting/settings/AccountingSettingsPage";

import {
  JournalEntriesPage,
} from "./accounting/entries/JournalEntriesPage";

import {
  JournalEntryDetailPage,
} from "./accounting/entries/JournalEntryDetailPage";

import {
  AccountMappingsPage,
} from "./accounting/mappings/AccountMappingsPage";

import {
  FiscalPeriodsPage,
} from "./accounting/periods/FiscalPeriodsPage";

import {
  GeneralLedgerPage,
} from "./accounting/reports/GeneralLedgerPage";

import {
  TrialBalancePage,
} from "./accounting/reports/TrialBalancePage";

import {
  EmployeeProfilePage,
} from "./hr/employees/EmployeeProfilePage";

import {
  EmployeesListPage,
} from "./hr/employees/EmployeesListPage";

import {
  HR,
} from "./hr/hr-permissions";

import {
  DepartmentsPage,
} from "./hr/departments/DepartmentsPage";

import {
  PositionsPage,
} from "./hr/positions/PositionsPage";

import {
  HrAlertsPage,
} from "./hr/alerts/HrAlertsPage";

import {
  BatchDetailPage,
} from "./inventory/batches/BatchDetailPage";

import {
  BatchesListPage,
} from "./inventory/batches/BatchesListPage";

import {
  ItemDetailPage,
} from "./inventory/items/ItemDetailPage";

import {
  InventorySettingsPage,
} from "./settings/inventory/InventorySettingsPage";

import {
  NotificationSettingsPage,
} from "./settings/notifications/NotificationSettingsPage";

import {
  MenuBrandingPage,
} from "./settings/menu-branding/MenuBrandingPage";

import {
  MNU_BRANDING,
} from "./settings/menu-branding/menu-branding-permissions";

import {
  ANNOUNCEMENT_CREATE,
  AnnouncementsPage,
} from "./organization/announcements/AnnouncementsPage";

import {
  ItemsListPage,
} from "./inventory/items/ItemsListPage";

import {
  UnitCategoriesPage,
} from "./settings/uom/UnitCategoriesPage";

import {
  UnitsSettingsPage,
} from "./settings/uom/UnitsSettingsPage";

import {
  StockBalancesPage,
} from "./inventory/stock/StockBalancesPage";

import {
  StockLedgerPage,
} from "./inventory/stock/StockLedgerPage";

import {
  WarehouseDetailPage,
} from "./inventory/warehouses/WarehouseDetailPage";

import {
  SupplyLinksPage,
} from "./inventory/supply-links/SupplyLinksPage";

import {
  WarehousesListPage,
} from "./inventory/warehouses/WarehousesListPage";

import {
  BranchesListPage,
} from "./organization/branches/BranchesListPage";

import {
  RestaurantProfilePage,
} from "./organization/restaurant/RestaurantProfilePage";

import {
  RoleDetailPage,
} from "./security/roles/RoleDetailPage";

import {
  RolesListPage,
} from "./security/roles/RolesListPage";

import {
  UserProfilePage,
} from "./security/users/UserProfilePage";

import {
  UsersListPage,
} from "./security/users/UsersListPage";

import {
  BANKING_FEATURES,
} from "./banking/banking-features";

import {
  N7_FEATURES,
} from "./accounting/n7-features";

import {
  INTEGRITY_FEATURES,
} from "./accounting/integrity/integrity-features";

import {
  EOS_PROVISION_FEATURES,
} from "./hr/eos/eos-features";

import {
  BRANCH_CLOSE_FEATURES,
} from "./accounting/periods/branch-close-features";

import {
  TAX_ENGINE_FEATURES,
} from "./accounting/tax-engine/tax-engine-features";

import {
  EIN_FEATURES,
} from "./tax/einvoicing/ein-features";

import {
  PUR_GAPS_FEATURES,
} from "./purchasing/pur-gaps-features";

import {
  PAYMENTS_FEATURES,
} from "./payments/payments-features";

import {
  ORG_GOVERNANCE_FEATURES,
} from "./organization/governance/governance-features";

import {
  REPORTS_FEATURES,
} from "./reports/reports-features";

import {
  PLATFORM_SETTINGS_FEATURES,
} from "./settings/platform-settings-features";

import {
  CRM_FEATURES,
} from "./crm/crm-features";

import {
  RATING_FEATURES,
  RETURN_FEATURES,
} from "./ratings/ratings-features";

import {
  SALES_FEATURES,
} from "./sales/sales-features";

import {
  MARKETING_FEATURES,
} from "./marketing/marketing-features";

import {
  LOYALTY_FEATURES,
} from "./loyalty/loyalty-features";

import {
  PROMOTION_FEATURES,
} from "./promotions/promotions-features";

import type {
  FeatureDefinition,
} from "./feature.types";

/*
 * ==========================================
 * RESTAURANT FEATURE REGISTRY
 * ==========================================
 *
 * THE single list of Restaurant screens.
 * Add a screen = add one entry here; the
 * sidebar, route (+ permission guard),
 * breadcrumb and home card follow.
 *
 * Only screens backed by a Backend contract
 * are listed. Permission codes come from
 * docs/contracts — never role names.
 *
 * Home ("/") is not listed: it is always
 * available (see restaurant-router.tsx).
 */
export const RESTAURANT_FEATURES: readonly FeatureDefinition[] = [
  /*
   * MY SERVICES moved to platform «My account»
   * (/account): old links redirect there.
   */
  {
    key: "my-services",
    path: "me",
    labelKey: "navigation.myServices",
    icon: HandHelping,
    element: <GoToAccount />,
    hidden: true,
  },
  {
    key: "my-attendance",
    path: "me/attendance",
    labelKey: "navigation.myAttendance",
    icon: Fingerprint,
    element: <GoToAccount />,
    hidden: true,
  },

  /*
   * ORGANIZATION
   * restaurant-profile-and-branches.md
   */
  {
    key: "restaurant-profile",
    section: "organization",
    path: "organization/restaurant",
    labelKey: "navigation.restaurantProfile",
    descriptionKey: "features.restaurantProfile",
    icon: Building2,
    permission: "org.restaurant.view",
    element: <RestaurantProfilePage />,
  },
  {
    key: "branches",
    section: "organization",
    path: "organization/branches",
    labelKey: "navigation.branches",
    descriptionKey: "features.branches",
    icon: MapPin,
    permission: "org.branch.view",
    element: <BranchesListPage />,
  },
  /*
   * Notifications N-5 §3 — announcements to
   * everyone, branches or roles.
   */
  {
    key: "announcements",
    section: "organization",
    path: "organization/announcements",
    labelKey: "navigation.announcements",
    descriptionKey: "features.announcements",
    icon: Megaphone,
    permission: ANNOUNCEMENT_CREATE,
    element: <AnnouncementsPage />,
  },

  /*
   * SECURITY
   * rbac-contract.md + RBAC_Contract_Addendum_v1.1_Users.md
   */
  {
    key: "users",
    section: "security",
    path: "security/users",
    labelKey: "navigation.users",
    descriptionKey: "features.users",
    icon: Users,
    permission: "sec.user.view",
    element: <UsersListPage />,
  },
  {
    key: "user-profile",
    section: "security",
    path: "security/users/:userId",
    labelKey: "navigation.userProfile",
    icon: UserRound,
    permission: "sec.user.view",
    hidden: true,
    parentKey: "users",
    element: <UserProfilePage />,
  },
  {
    key: "roles",
    section: "security",
    path: "security/roles",
    labelKey: "navigation.rolesPermissions",
    descriptionKey: "features.roles",
    icon: ShieldCheck,
    permission: "sec.permission.view",
    element: <RolesListPage />,
  },
  {
    key: "role-detail",
    section: "security",
    path: "security/roles/:roleId",
    labelKey: "navigation.roleDetail",
    icon: KeyRound,
    permission: "sec.permission.view",
    hidden: true,
    parentKey: "roles",
    element: <RoleDetailPage />,
  },
  /*
   * W5 §1 + §3 — unified audit log (and my own
   * activity, any user), field access,
   * separation of duties, role × permission.
   */
  {
    key: "audit-log",
    section: "security",
    path: "security/audit",
    labelKey: "navigation.auditLog",
    descriptionKey: "features.auditLog",
    icon: AuditLogIcon,
    permission: SEC_AUDIT.view,
    element: <AuditLogPage />,
  },
  {
    key: "my-activity",
    section: "security",
    path: "security/my-activity",
    labelKey: "navigation.myActivity",
    icon: MyActivityIcon,
    element: <MyActivityPage />,
  },
  {
    key: "field-permissions",
    section: "security",
    path: "security/field-permissions",
    labelKey: "navigation.fieldPermissions",
    descriptionKey: "features.fieldPermissions",
    icon: FieldAccessIcon,
    permission: GOV.permissionView,
    element: <FieldPermissionsPage />,
  },
  {
    key: "sod-rules",
    section: "security",
    path: "security/sod",
    labelKey: "navigation.sodRules",
    descriptionKey: "features.sodRules",
    icon: SodIcon,
    permission: GOV.permissionView,
    element: <SodRulesPage />,
  },
  {
    key: "role-matrix",
    section: "security",
    path: "security/role-matrix",
    labelKey: "navigation.roleMatrix",
    descriptionKey: "features.roleMatrix",
    icon: RoleMatrixIcon,
    permission: GOV.permissionView,
    element: <RoleMatrixPage />,
  },

  /*
   * INVENTORY
   * Warehouse-contract.md +
   * Stock Movements & Balances Contract.md
   * (codes: features/inventory/inventory-permissions.ts)
   */
  {
    key: "warehouses",
    section: "inventory",
    path: "inventory/warehouses",
    labelKey: "navigation.warehouses",
    descriptionKey: "features.warehouses",
    icon: Warehouse,
    permission: INV.warehouseView,
    element: <WarehousesListPage />,
  },
  {
    key: "warehouse-detail",
    section: "inventory",
    path: "inventory/warehouses/:warehouseId",
    labelKey: "navigation.warehouseDetail",
    icon: Warehouse,
    permission: INV.warehouseView,
    hidden: true,
    parentKey: "warehouses",
    element: <WarehouseDetailPage />,
  },
  /*
   * After-test contract §D: who may send to
   * whom (automatic / manual, suppliers).
   */
  {
    key: "supply-links",
    section: "inventory",
    path: "inventory/supply-links",
    labelKey: "navigation.supplyLinks",
    descriptionKey: "features.supplyLinks",
    icon: Link2,
    permission: INV.supplyLinkView,
    element: <SupplyLinksPage />,
  },
  /*
   * Inventory — Items.md
   */
  {
    key: "items",
    section: "inventory",
    tenantOnly: true,
    path: "inventory/items",
    labelKey: "navigation.items",
    descriptionKey: "features.items",
    icon: Package,
    permission: INV.itemConfigure,
    element: <ItemsListPage />,
  },
  {
    key: "item-detail",
    section: "inventory",
    tenantOnly: true,
    path: "inventory/items/:itemId",
    labelKey: "navigation.itemDetail",
    icon: Package,
    permission: INV.itemConfigure,
    hidden: true,
    parentKey: "items",
    element: <ItemDetailPage />,
  },
  {
    key: "stock-balances",
    section: "inventory",
    path: "inventory/balances",
    labelKey: "navigation.stockBalances",
    descriptionKey: "features.stockBalances",
    icon: Boxes,
    permission: INV.balanceView,
    element: <StockBalancesPage />,
  },
  {
    key: "stock-ledger",
    section: "inventory",
    path: "inventory/ledger",
    labelKey: "navigation.stockLedger",
    descriptionKey: "features.stockLedger",
    icon: History,
    permission: INV.movementView,
    element: <StockLedgerPage />,
  },
  /*
   * Inventory — Batches, Expiry & FEFO.md §5
   */
  {
    key: "batches",
    section: "inventory",
    path: "inventory/batches",
    labelKey: "navigation.batches",
    descriptionKey: "features.batches",
    icon: CalendarClock,
    permission: INV.batchView,
    element: <BatchesListPage />,
  },
  {
    key: "batch-detail",
    section: "inventory",
    path: "inventory/batches/:batchId",
    labelKey: "navigation.batchDetail",
    icon: CalendarClock,
    permission: INV.batchView,
    hidden: true,
    parentKey: "batches",
    element: <BatchDetailPage />,
  },
  /*
   * Inventory Completion v1.5 §5 (vouchers)
   */
  {
    key: "vouchers",
    section: "inventory",
    path: "inventory/vouchers",
    labelKey: "navigation.vouchers",
    descriptionKey: "features.vouchers",
    icon: FileStack,
    permission: INV.voucherView,
    element: <VouchersListPage />,
  },
  {
    key: "voucher-new",
    section: "inventory",
    path: "inventory/vouchers/new",
    labelKey: "navigation.voucherNew",
    icon: FileStack,
    permission: INV.voucherCreate,
    hidden: true,
    parentKey: "vouchers",
    element: <VoucherFormPage />,
  },
  {
    key: "voucher-detail",
    section: "inventory",
    path: "inventory/vouchers/:voucherId",
    labelKey: "navigation.voucherDetail",
    icon: FileStack,
    permission: INV.voucherView,
    hidden: true,
    parentKey: "vouchers",
    element: <VoucherDetailPage />,
  },
  {
    key: "voucher-edit",
    section: "inventory",
    path: "inventory/vouchers/:voucherId/edit",
    labelKey: "navigation.voucherEdit",
    icon: FileStack,
    permission: INV.voucherCreate,
    hidden: true,
    parentKey: "vouchers",
    element: <VoucherFormPage />,
  },
  /*
   * Inventory Completion v1.5 §2 (stock
   * counts) and §3 (reorder alerts)
   */
  /*
   * APR v1.0 §3 — what waits for my
   * signature (no permission: the policy
   * says who signs).
   */
  {
    key: "approval-inbox",
    section: "inventory",
    path: "approvals",
    labelKey: "navigation.approvalInbox",
    descriptionKey: "features.approvalInbox",
    icon: Signature,
    element: <ApprovalInboxPage />,
  },
  {
    key: "counts",
    section: "inventory",
    path: "inventory/counts",
    labelKey: "navigation.counts",
    descriptionKey: "features.counts",
    icon: ClipboardList,
    permission: INV.countUpdate,
    element: <StockCountsListPage />,
  },
  {
    key: "count-detail",
    section: "inventory",
    path: "inventory/counts/:countId",
    labelKey: "navigation.countDetail",
    icon: ClipboardList,
    permission: INV.countUpdate,
    hidden: true,
    parentKey: "counts",
    element: <StockCountPage />,
  },
  {
    key: "reorder-alerts",
    section: "inventory",
    path: "inventory/reorder-alerts",
    labelKey: "navigation.reorderAlerts",
    descriptionKey: "features.reorderAlerts",
    icon: BellRing,
    permission: INV.reorderAlertView,
    element: <ReorderAlertsPage />,
  },
  /*
   * Inventory Completion v1.5 §4 (transfers)
   */
  {
    key: "transfers",
    section: "inventory",
    path: "inventory/transfers",
    labelKey: "navigation.transfers",
    descriptionKey: "features.transfers",
    icon: ArrowLeftRight,
    permission: TRF.view,
    element: <TransfersListPage />,
  },
  {
    key: "transfer-new",
    section: "inventory",
    path: "inventory/transfers/new",
    labelKey: "navigation.transferNew",
    icon: ArrowLeftRight,
    permission: TRF.create,
    hidden: true,
    parentKey: "transfers",
    element: <TransferFormPage />,
  },
  {
    key: "transfers-in-transit",
    section: "inventory",
    path: "inventory/transfers/in-transit",
    labelKey: "navigation.transfersInTransit",
    icon: ArrowLeftRight,
    permission: TRF.inTransitView,
    hidden: true,
    parentKey: "transfers",
    element: <InTransitStockPage />,
  },
  {
    key: "transfer-templates",
    section: "inventory",
    path: "inventory/transfers/templates",
    labelKey: "navigation.transferTemplates",
    icon: ArrowLeftRight,
    permission: TRF.templateView,
    hidden: true,
    parentKey: "transfers",
    element: <TransferTemplatesPage />,
  },
  {
    key: "transfer-performance",
    section: "inventory",
    path: "inventory/transfers/performance",
    labelKey: "navigation.transferPerformance",
    icon: ArrowLeftRight,
    permission: TRF.performance,
    hidden: true,
    parentKey: "transfers",
    element: <TransferPerformancePage />,
  },
  /*
   * W4 TRF/WHS §2–§6: transfer tools (from
   * the ⋯ menu on the transfers list).
   */
  {
    key: "transfer-settings",
    section: "inventory",
    path: "inventory/transfers/settings",
    labelKey: "navigation.transferSettings",
    icon: ArrowLeftRight,
    permission: TRF.settingsView,
    tenantOnly: true,
    hidden: true,
    parentKey: "transfers",
    element: <TransferSettingsPage />,
  },
  {
    key: "transfer-pending-variances",
    section: "inventory",
    path: "inventory/transfers/pending-variances",
    labelKey: "navigation.transferPendingVariances",
    icon: ArrowLeftRight,
    permission: TRF.pendingVarianceView,
    hidden: true,
    parentKey: "transfers",
    element: <PendingVariancesPage />,
  },
  {
    key: "transfer-pricing",
    section: "inventory",
    path: "inventory/transfers/pricing",
    labelKey: "navigation.transferPricing",
    icon: ArrowLeftRight,
    permission: TRF.pricingView,
    hidden: true,
    parentKey: "transfers",
    element: <TransferPricingPage />,
  },
  {
    key: "transfer-intercompany",
    section: "inventory",
    path: "inventory/transfers/intercompany",
    labelKey: "navigation.transferIntercompany",
    icon: ArrowLeftRight,
    permission: TRF.intercompanyView,
    hidden: true,
    parentKey: "transfers",
    element: <IntercompanyPage />,
  },
  {
    key: "transfer-recurring",
    section: "inventory",
    path: "inventory/transfers/recurring",
    labelKey: "navigation.transferRecurring",
    icon: ArrowLeftRight,
    permission: TRF.recurringView,
    hidden: true,
    parentKey: "transfers",
    element: <RecurringTransfersPage />,
  },
  {
    key: "transfer-suggestions",
    section: "inventory",
    path: "inventory/transfers/suggestions",
    labelKey: "navigation.transferSuggestions",
    icon: ArrowLeftRight,
    permission: TRF.suggestionView,
    hidden: true,
    parentKey: "transfers",
    element: <TransferSuggestionsPage />,
  },
  /*
   * W4 TRF/WHS §7: stock reservations and
   * available to promise.
   */
  {
    key: "reservations",
    section: "inventory",
    path: "inventory/reservations",
    labelKey: "navigation.reservations",
    descriptionKey: "features.reservations",
    icon: LockKeyhole,
    permission: INV.reservationView,
    element: <ReservationsPage />,
  },
  {
    key: "transfer-detail",
    section: "inventory",
    path: "inventory/transfers/:transferId",
    labelKey: "navigation.transferDetail",
    icon: ArrowLeftRight,
    permission: TRF.view,
    hidden: true,
    parentKey: "transfers",
    element: <TransferDetailPage />,
  },
  {
    key: "transfer-edit",
    section: "inventory",
    path: "inventory/transfers/:transferId/edit",
    labelKey: "navigation.transferEdit",
    icon: ArrowLeftRight,
    permission: TRF.update,
    hidden: true,
    parentKey: "transfers",
    element: <TransferFormPage />,
  },

  /*
   * PURCHASING
   * # Accounting — Inventory Postings &
   * Suppliers v1.2 §1 (codes:
   * features/purchasing/purchasing-permissions.ts)
   */
  {
    key: "suppliers",
    section: "purchasing",
    path: "purchasing/suppliers",
    labelKey: "navigation.suppliers",
    descriptionKey: "features.suppliers",
    icon: Truck,
    permission: PUR.supplierView,
    element: <SuppliersListPage />,
  },
  {
    key: "supplier-detail",
    section: "purchasing",
    path: "purchasing/suppliers/:supplierId",
    labelKey: "navigation.supplierDetail",
    icon: Truck,
    permission: PUR.supplierView,
    hidden: true,
    parentKey: "suppliers",
    element: <SupplierDetailPage />,
  },
  {
    key: "purchase-requests",
    section: "purchasing",
    path: "purchasing/requests",
    labelKey: "navigation.purchaseRequests",
    descriptionKey: "features.purchaseRequests",
    icon: ClipboardList,
    permission: PUR.requestView,
    element: <PurchaseRequestsPage />,
  },
  {
    key: "purchase-request-detail",
    section: "purchasing",
    path: "purchasing/requests/:requestId",
    labelKey: "navigation.purchaseRequestDetail",
    icon: ClipboardList,
    permission: PUR.requestView,
    hidden: true,
    parentKey: "purchase-requests",
    element: <PurchaseRequestDetailPage />,
  },
  {
    key: "rfqs",
    section: "purchasing",
    path: "purchasing/rfqs",
    labelKey: "navigation.rfqs",
    descriptionKey: "features.rfqs",
    icon: FileSearch,
    permission: PUR.rfqView,
    element: <RfqsPage />,
  },
  {
    key: "rfq-detail",
    section: "purchasing",
    path: "purchasing/rfqs/:rfqId",
    labelKey: "navigation.rfqDetail",
    icon: FileSearch,
    permission: PUR.rfqView,
    hidden: true,
    parentKey: "rfqs",
    element: <RfqDetailPage />,
  },
  {
    key: "purchase-orders",
    section: "purchasing",
    path: "purchasing/orders",
    labelKey: "navigation.purchaseOrders",
    descriptionKey: "features.purchaseOrders",
    icon: ShoppingCart,
    permission: PUR.orderView,
    element: <PurchaseOrdersPage />,
  },
  {
    key: "purchase-order-detail",
    section: "purchasing",
    path: "purchasing/orders/:orderId",
    labelKey: "navigation.purchaseOrderDetail",
    icon: ShoppingCart,
    permission: PUR.orderView,
    hidden: true,
    parentKey: "purchase-orders",
    element: <PurchaseOrderDetailPage />,
  },
  {
    key: "goods-receipts",
    section: "purchasing",
    path: "purchasing/receipts",
    labelKey: "navigation.goodsReceipts",
    descriptionKey: "features.goodsReceipts",
    icon: PackageCheck,
    permission: PUR.receiptView,
    element: <GoodsReceiptsPage />,
  },
  {
    key: "goods-receipt-detail",
    section: "purchasing",
    path: "purchasing/receipts/:receiptId",
    labelKey: "navigation.goodsReceiptDetail",
    icon: PackageCheck,
    permission: PUR.receiptView,
    hidden: true,
    parentKey: "goods-receipts",
    element: <GoodsReceiptDetailPage />,
  },
  {
    key: "invoices",
    section: "purchasing",
    path: "purchasing/invoices",
    labelKey: "navigation.invoices",
    descriptionKey: "features.invoices",
    icon: ReceiptText,
    permission: PUR.invoiceView,
    element: <InvoicesPage />,
  },
  {
    key: "invoice-detail",
    section: "purchasing",
    path: "purchasing/invoices/:invoiceId",
    labelKey: "navigation.invoiceDetail",
    icon: ReceiptText,
    permission: PUR.invoiceView,
    hidden: true,
    parentKey: "invoices",
    element: <InvoiceDetailPage />,
  },
  {
    key: "supplier-payments",
    section: "purchasing",
    path: "purchasing/payments",
    labelKey: "navigation.supplierPayments",
    descriptionKey: "features.supplierPayments",
    icon: Wallet,
    permission: PUR.invoiceView,
    element: <PaymentsPage />,
  },
  {
    key: "purchase-returns",
    section: "purchasing",
    path: "purchasing/returns",
    labelKey: "navigation.purchaseReturns",
    descriptionKey: "features.purchaseReturns",
    icon: PackageMinus,
    permission: PUR.returnView,
    element: <ReturnsPage />,
  },
  {
    key: "purchase-return-detail",
    section: "purchasing",
    path: "purchasing/returns/:returnId",
    labelKey: "navigation.purchaseReturnDetail",
    icon: PackageMinus,
    permission: PUR.returnView,
    hidden: true,
    parentKey: "purchase-returns",
    element: <ReturnDetailPage />,
  },
  {
    key: "debit-notes",
    section: "purchasing",
    path: "purchasing/debit-notes",
    labelKey: "navigation.debitNotes",
    descriptionKey: "features.debitNotes",
    icon: FileMinus2,
    permission: PUR.debitNoteView,
    element: <DebitNotesPage />,
  },
  {
    key: "debit-note-detail",
    section: "purchasing",
    path: "purchasing/debit-notes/:noteId",
    labelKey: "navigation.debitNoteDetail",
    icon: FileMinus2,
    permission: PUR.debitNoteView,
    hidden: true,
    parentKey: "debit-notes",
    element: <DebitNoteDetailPage />,
  },
  {
    key: "landed-costs",
    section: "purchasing",
    path: "purchasing/landed-costs",
    labelKey: "navigation.landedCosts",
    descriptionKey: "features.landedCosts",
    icon: Ship,
    permission: PUR.landedCostView,
    element: <LandedCostsPage />,
  },
  {
    key: "landed-cost-detail",
    section: "purchasing",
    path: "purchasing/landed-costs/:landedId",
    labelKey: "navigation.landedCostDetail",
    icon: Ship,
    permission: PUR.landedCostView,
    hidden: true,
    parentKey: "landed-costs",
    element: <LandedCostDetailPage />,
  },
  {
    key: "supplier-statements",
    section: "purchasing",
    path: "purchasing/statements",
    labelKey: "navigation.supplierStatements",
    descriptionKey: "features.supplierStatements",
    icon: FileSpreadsheet,
    permission: PUR.statementView,
    element: <StatementsPage />,
  },
  {
    key: "supplier-statement-detail",
    section: "purchasing",
    path: "purchasing/statements/:statementId",
    labelKey: "navigation.supplierStatementDetail",
    icon: FileSpreadsheet,
    permission: PUR.statementView,
    hidden: true,
    parentKey: "supplier-statements",
    element: <StatementDetailPage />,
  },
  {
    key: "purchasing-reports",
    section: "purchasing",
    path: "purchasing/reports",
    labelKey: "navigation.purchasingReports",
    descriptionKey: "features.purchasingReports",
    icon: BarChart3,
    permission: PUR.reportView,
    element: <PurchasingReportsPage />,
  },
  {
    key: "supplier-scores",
    section: "purchasing",
    path: "purchasing/supplier-scores",
    labelKey: "navigation.supplierScores",
    descriptionKey: "features.supplierScores",
    icon: Gauge,
    permission: PUR.reportView,
    element: <SupplierScoresPage />,
  },
  {
    key: "purchasing-settings",
    section: "purchasing",
    tenantOnly: true,
    path: "purchasing/settings",
    labelKey: "navigation.purchasingSettings",
    descriptionKey: "features.purchasingSettings",
    icon: Settings2,
    permission: PUR.settingsView,
    element: <PurchasingSettingsPage />,
  },

  /*
   * MENU
   * MNU v1.1 + Menu v2.0 (codes:
   * features/menu/menu-common.ts)
   */
  {
    key: "menu-items",
    section: "menu",
    path: "menu/items",
    labelKey: "navigation.menuItems",
    descriptionKey: "features.menuItems",
    icon: UtensilsCrossed,
    permission: MNU.view,
    element: <MenuItemsListPage />,
  },
  {
    key: "menu-item-new",
    section: "menu",
    path: "menu/items/new",
    labelKey: "navigation.menuItemNew",
    icon: UtensilsCrossed,
    permission: MNU.itemCreate,
    hidden: true,
    parentKey: "menu-items",
    element: <NewItemPage />,
  },
  {
    key: "menu-item",
    section: "menu",
    path: "menu/items/:id",
    labelKey: "navigation.menuItem",
    icon: UtensilsCrossed,
    permission: MNU.view,
    hidden: true,
    parentKey: "menu-items",
    element: <MenuItemDetailPage />,
  },
  {
    key: "menu-suspended",
    section: "menu",
    path: "menu/86",
    labelKey: "navigation.menuSuspended",
    descriptionKey: "features.menuSuspended",
    icon: CirclePause,
    permission: MNU.view,
    element: <SuspendedItemsPage />,
  },
  {
    key: "menu-categories",
    section: "menu",
    path: "menu/categories",
    labelKey: "navigation.menuCategories",
    descriptionKey: "features.menuCategories",
    icon: FolderTree,
    permission: MNU.view,
    element: <CategoriesPage />,
  },
  {
    key: "menu-modifiers",
    section: "menu",
    path: "menu/modifiers",
    labelKey: "navigation.menuModifiers",
    descriptionKey: "features.menuModifiers",
    icon: ListPlus,
    permission: MNU.view,
    element: <ModifierGroupsPage />,
  },
  {
    key: "menu-combos",
    section: "menu",
    path: "menu/combos",
    labelKey: "navigation.menuCombos",
    descriptionKey: "features.menuCombos",
    icon: Layers,
    permission: MNU.view,
    element: <CombosListPage />,
  },
  {
    key: "menu-combo-new",
    section: "menu",
    path: "menu/combos/new",
    labelKey: "navigation.menuComboNew",
    icon: Layers,
    permission: COMBO.create,
    hidden: true,
    parentKey: "menu-combos",
    element: <NewComboPage />,
  },
  {
    key: "menu-combo",
    section: "menu",
    path: "menu/combos/:id",
    labelKey: "navigation.menuCombo",
    icon: Layers,
    permission: MNU.view,
    hidden: true,
    parentKey: "menu-combos",
    element: <ComboDetailPage />,
  },
  {
    key: "menu-missing-prices",
    section: "menu",
    path: "menu/missing-prices",
    labelKey: "navigation.menuMissingPrices",
    descriptionKey: "features.menuMissingPrices",
    icon: Coins,
    permission: MNU.view,
    element: <MissingPricesPage />,
  },

  /*
   * KITCHEN — recipes
   * RCP v1.4 + v1.5 (codes:
   * features/recipes/recipes-common.ts)
   */
  {
    key: "recipes",
    section: "kitchen",
    path: "recipes",
    labelKey: "navigation.recipes",
    descriptionKey: "features.recipes",
    icon: ChefHat,
    permission: RCP.view,
    element: <RecipesListPage />,
  },
  {
    key: "recipe",
    section: "kitchen",
    path: "recipes/:id",
    labelKey: "navigation.recipe",
    icon: ChefHat,
    permission: RCP.view,
    hidden: true,
    parentKey: "recipes",
    element: <RecipeDetailPage />,
  },
  {
    key: "recipe-approvals",
    section: "kitchen",
    path: "recipes/approvals",
    labelKey: "navigation.recipeApprovals",
    descriptionKey: "features.recipeApprovals",
    icon: ClipboardCheck,
    permission: RCP.view,
    element: <RecipeApprovalsPage />,
  },
  {
    key: "recipe-production",
    section: "kitchen",
    path: "recipes/production",
    labelKey: "navigation.recipeProduction",
    descriptionKey: "features.recipeProduction",
    icon: CookingPot,
    permission: RCP.productionView,
    element: <ProductionPage />,
  },
  {
    key: "recipe-cost-report",
    section: "kitchen",
    path: "recipes/cost-report",
    labelKey: "navigation.recipeCostReport",
    descriptionKey: "features.recipeCostReport",
    icon: PieChart,
    permission: RCP.view,
    element: <CostReportPage />,
  },
  {
    key: "kitchen-settings",
    section: "kitchen",
    path: "recipes/settings",
    labelKey: "navigation.kitchenSettings",
    descriptionKey: "features.kitchenSettings",
    icon: SlidersHorizontal,
    permission: RCP.settingsView,
    element: <KitchenSettingsPage />,
  },

  /*
   * PRODUCTION — orders, reworks, plans, recipe
   * changes, kitchen clarity
   * K2_PRD + Q2 §5–6 + K3_PPL (codes:
   * features/production/prd-common.ts,
   * features/production/planning/ppl-common.ts)
   */
  {
    key: "production-orders",
    section: "production",
    path: "production/orders",
    labelKey: "navigation.productionOrders",
    descriptionKey: "features.productionOrders",
    icon: ProductionOrdersIcon,
    permission: PRD.view,
    element: <ProductionOrdersPage />,
  },
  {
    key: "production-order",
    section: "production",
    path: "production/orders/:id",
    labelKey: "navigation.productionOrder",
    icon: ProductionOrdersIcon,
    permission: PRD.view,
    hidden: true,
    parentKey: "production-orders",
    element: <ProductionOrderDetailPage />,
  },
  {
    key: "production-reworks",
    section: "production",
    path: "production/reworks",
    labelKey: "navigation.productionReworks",
    descriptionKey: "features.productionReworks",
    icon: ReworkIcon,
    permission: PRD.view,
    element: <ReworksPage />,
  },
  {
    key: "production-plans",
    section: "production",
    path: "production/plans",
    labelKey: "navigation.productionPlans",
    descriptionKey: "features.productionPlans",
    icon: CalendarRange,
    permission: PPL.planView,
    element: <PlansPage />,
  },
  {
    key: "production-plan",
    section: "production",
    path: "production/plans/:id",
    labelKey: "navigation.productionPlan",
    icon: CalendarRange,
    permission: PPL.planView,
    hidden: true,
    parentKey: "production-plans",
    element: <PlanDetailPage />,
  },
  {
    key: "recipe-changes",
    section: "production",
    path: "production/recipe-changes",
    labelKey: "navigation.recipeChanges",
    descriptionKey: "features.recipeChanges",
    icon: RecipeChangeIcon,
    permission: PPL.changeView,
    element: <RecipeChangesPage />,
  },
  {
    key: "recipe-change",
    section: "production",
    path: "production/recipe-changes/:id",
    labelKey: "navigation.recipeChange",
    icon: RecipeChangeIcon,
    permission: PPL.changeView,
    hidden: true,
    parentKey: "recipe-changes",
    element: <RecipeChangeDetailPage />,
  },
  {
    key: "kitchen-clarity",
    section: "production",
    path: "production/clarity",
    labelKey: "navigation.kitchenClarity",
    descriptionKey: "features.kitchenClarity",
    icon: ClarityIcon,
    permission: PPL.clarityView,
    element: <KitchenClarityPage />,
  },
  {
    key: "production-settings",
    section: "production",
    path: "production/settings",
    labelKey: "navigation.productionSettings",
    descriptionKey: "features.productionSettings",
    icon: SlidersHorizontal,
    permission: PRD.view,
    element: <ProductionSettingsPage />,
  },
  {
    key: "planning-settings",
    section: "production",
    path: "production/planning-settings",
    labelKey: "navigation.planningSettings",
    descriptionKey: "features.planningSettings",
    icon: Settings2,
    permission: PPL.settingsView,
    element: <PlanningSettingsPage />,
  },

  /*
   * QUALITY — K4_QLT (codes:
   * features/quality/qlt-common.ts)
   */
  {
    key: "quality-alerts",
    section: "quality",
    path: "quality/alerts",
    labelKey: "navigation.qualityAlerts",
    descriptionKey: "features.qualityAlerts",
    icon: QualityAlertIcon,
    permission: QLT.alertView,
    element: <QualityAlertsPage />,
  },
  {
    key: "quality-waste",
    section: "quality",
    path: "quality/waste",
    labelKey: "navigation.qualityWaste",
    descriptionKey: "features.qualityWaste",
    icon: Trash2,
    permission: QLT.wasteView,
    element: <WastePage />,
  },
  {
    key: "quality-haccp",
    section: "quality",
    path: "quality/haccp",
    labelKey: "navigation.qualityHaccp",
    descriptionKey: "features.qualityHaccp",
    icon: HaccpIcon,
    permission: QLT.haccpView,
    element: <HaccpPage />,
  },
  {
    key: "quality-holds",
    section: "quality",
    path: "quality/holds",
    labelKey: "navigation.qualityHolds",
    descriptionKey: "features.qualityHolds",
    icon: HoldIcon,
    permission: QLT.holdView,
    element: <BatchHoldsPage />,
  },
  {
    key: "quality-staff-meals",
    section: "quality",
    path: "quality/staff-meals",
    labelKey: "navigation.qualityStaffMeals",
    descriptionKey: "features.qualityStaffMeals",
    icon: StaffMealIcon,
    permission: QLT.mealView,
    element: <StaffMealsPage />,
  },
  {
    key: "quality-complaints",
    section: "quality",
    path: "quality/complaints",
    labelKey: "navigation.qualityComplaints",
    descriptionKey: "features.qualityComplaints",
    icon: ComplaintIcon,
    permission: QLT.complaintView,
    element: <ComplaintsPage />,
  },
  {
    key: "quality-compliance",
    section: "quality",
    path: "quality/compliance",
    labelKey: "navigation.qualityCompliance",
    descriptionKey: "features.qualityCompliance",
    icon: ClipboardCheck,
    permission: QLT.complianceView,
    element: <CompliancePage />,
  },
  {
    key: "quality-variance",
    section: "quality",
    path: "quality/variance",
    labelKey: "navigation.qualityVariance",
    descriptionKey: "features.qualityVariance",
    icon: Scale,
    permission: QLT.varianceView,
    element: <VariancePage />,
  },
  {
    key: "quality-settings",
    section: "quality",
    path: "quality/settings",
    labelKey: "navigation.qualitySettings",
    descriptionKey: "features.qualitySettings",
    icon: SlidersHorizontal,
    permission: QLT.settingsView,
    element: <QualitySettingsPage />,
  },

  /*
   * DINING — tables, table QR, public QR, kiosk
   * POS §3 + QR v1.0 (codes:
   * features/dining/dining-common.ts)
   */
  {
    key: "dining-tables",
    section: "dining",
    path: "dining/tables",
    labelKey: "navigation.diningTables",
    descriptionKey: "features.diningTables",
    icon: Armchair,
    permission: DIN.tableView,
    element: <TablesPage />,
  },
  {
    key: "dining-public",
    section: "dining",
    path: "dining/public",
    labelKey: "navigation.diningPublic",
    descriptionKey: "features.diningPublic",
    icon: QrCode,
    permission: DIN.qrManage,
    element: <PublicQrPage />,
  },
  {
    key: "dining-qr-settings",
    section: "dining",
    path: "dining/qr-settings",
    labelKey: "navigation.diningQrSettings",
    descriptionKey: "features.diningQrSettings",
    icon: ScanLine,
    permission: DIN.qrManage,
    element: <QrSettingsPage />,
  },

  /*
   * Kiosk orders (Q1 §4.5, X1 §14–§16), table
   * service panel (C1 §8), bookings and the
   * restaurant's own online ordering (C1 §7, §9)
   */
  {
    key: "dining-kiosk-orders",
    section: "dining",
    path: "dining/kiosk-orders",
    labelKey: "navigation.diningKioskOrders",
    descriptionKey: "features.diningKioskOrders",
    icon: KioskOrdersIcon,
    permission: KSK.view,
    element: <KioskOrdersPage />,
  },
  {
    key: "dining-service",
    section: "dining",
    path: "dining/service",
    labelKey: "navigation.diningService",
    descriptionKey: "features.diningService",
    icon: TableServiceIcon,
    permission: DIN.qrManage,
    element: <ServiceCallsPage />,
  },
  {
    key: "dining-reservations",
    section: "dining",
    path: "dining/reservations",
    labelKey: "navigation.diningReservations",
    descriptionKey: "features.diningReservations",
    icon: ReservationsIcon,
    permission: DRC.reservations,
    element: <TableBookingsPage />,
  },
  {
    key: "dining-online-orders",
    section: "dining",
    path: "dining/online-orders",
    labelKey: "navigation.diningOnlineOrders",
    descriptionKey: "features.diningOnlineOrders",
    icon: OnlineOrdersIcon,
    permission: DRC.orderView,
    element: <OnlineOrdersPage />,
  },
  {
    key: "dining-online-settings",
    section: "dining",
    path: "dining/online-settings",
    labelKey: "navigation.diningOnlineSettings",
    descriptionKey: "features.diningOnlineSettings",
    icon: OnlineSettingsIcon,
    permission: DRC.settings,
    element: <OnlineSettingsPage />,
  },

  /*
   * POS — management side: shifts and cash,
   * sales documents, cheques and credit, tips,
   * devices and PINs, kitchen routing, settings.
   * POS parts 1–2 + gaps addendum v1.0, W2 POS
   * (waste, quick notes, PLU), W3 §5/§7/§8 (tip
   * distribution, operating periods, card
   * settlements) (codes: features/pos/pos-common.ts)
   */
  {
    key: "pos-shifts",
    section: "pos",
    path: "pos/shifts",
    labelKey: "navigation.posShifts",
    descriptionKey: "features.posShifts",
    icon: Timer,
    permission: POS.shiftView,
    element: <PosShiftsPage />,
  },
  {
    key: "pos-shift",
    section: "pos",
    path: "pos/shifts/:id",
    labelKey: "navigation.posShift",
    icon: Timer,
    permission: POS.shiftView,
    hidden: true,
    parentKey: "pos-shifts",
    element: <PosShiftDetailPage />,
  },
  {
    key: "pos-cash-sessions",
    section: "pos",
    path: "pos/cash-sessions",
    labelKey: "navigation.posCashSessions",
    descriptionKey: "features.posCashSessions",
    icon: Wallet,
    permission: POS.sessionView,
    element: <PosCashSessionsPage />,
  },
  {
    key: "pos-cash-session",
    section: "pos",
    path: "pos/cash-sessions/:id",
    labelKey: "navigation.posCashSession",
    icon: Wallet,
    permission: POS.sessionView,
    hidden: true,
    parentKey: "pos-cash-sessions",
    element: <PosCashSessionDetailPage />,
  },
  {
    key: "pos-business-days",
    section: "pos",
    path: "pos/business-days",
    labelKey: "navigation.posBusinessDays",
    descriptionKey: "features.posBusinessDays",
    icon: CalendarCheck,
    permission: POS.reportView,
    element: <PosBusinessDaysPage />,
  },
  {
    key: "pos-handovers",
    section: "pos",
    path: "pos/handovers",
    labelKey: "navigation.posHandovers",
    descriptionKey: "features.posHandovers",
    icon: HandCoins,
    permission: POS.handoverView,
    element: <PosHandoversPage />,
  },
  {
    key: "pos-periods",
    section: "pos",
    path: "pos/periods",
    labelKey: "navigation.posPeriods",
    descriptionKey: "features.posPeriods",
    icon: CalendarRange,
    permission: POS.periodView,
    element: <PosOperatingPeriodsPage />,
  },
  {
    key: "pos-period",
    section: "pos",
    path: "pos/periods/:id",
    labelKey: "navigation.posPeriod",
    icon: CalendarRange,
    permission: POS.periodView,
    hidden: true,
    parentKey: "pos-periods",
    element: <PosPeriodDetailPage />,
  },
  {
    key: "pos-settlements",
    section: "pos",
    path: "pos/settlements",
    labelKey: "navigation.posSettlements",
    descriptionKey: "features.posSettlements",
    icon: Landmark,
    permission: POS.settlementView,
    element: <PosSettlementsPage />,
  },
  {
    key: "pos-settlement",
    section: "pos",
    path: "pos/settlements/:id",
    labelKey: "navigation.posSettlement",
    icon: Landmark,
    permission: POS.settlementView,
    hidden: true,
    parentKey: "pos-settlements",
    element: <PosSettlementDetailPage />,
  },
  {
    key: "pos-invoices",
    section: "pos",
    path: "pos/invoices",
    labelKey: "navigation.posInvoices",
    descriptionKey: "features.posInvoices",
    icon: ReceiptText,
    permission: POS.invoiceView,
    element: <PosInvoicesPage />,
  },
  {
    key: "pos-invoice",
    section: "pos",
    path: "pos/invoices/:id",
    labelKey: "navigation.posInvoice",
    icon: ReceiptText,
    permission: POS.invoiceView,
    hidden: true,
    parentKey: "pos-invoices",
    element: <PosInvoiceDetailPage />,
  },
  {
    key: "pos-refunds",
    section: "pos",
    path: "pos/refunds",
    labelKey: "navigation.posRefunds",
    descriptionKey: "features.posRefunds",
    icon: Undo2,
    permission: POS.invoiceView,
    element: <PosRefundsPage />,
  },
  {
    key: "pos-refund",
    section: "pos",
    path: "pos/refunds/:id",
    labelKey: "navigation.posRefund",
    icon: Undo2,
    permission: POS.invoiceView,
    hidden: true,
    parentKey: "pos-refunds",
    element: <PosRefundDetailPage />,
  },

  /*
   * N4 RET — returns report
   * (screens: features/ratings/ratings-features.tsx)
   */
  ...RETURN_FEATURES,
  {
    key: "pos-cheques",
    section: "pos",
    path: "pos/cheques",
    labelKey: "navigation.posCheques",
    descriptionKey: "features.posCheques",
    icon: Banknote,
    permission: POS.chequeView,
    element: <PosChequesPage />,
  },
  {
    key: "pos-cheque",
    section: "pos",
    path: "pos/cheques/:id",
    labelKey: "navigation.posCheque",
    icon: Banknote,
    permission: POS.chequeView,
    hidden: true,
    parentKey: "pos-cheques",
    element: <PosChequeDetailPage />,
  },
  {
    key: "pos-credit-limits",
    section: "pos",
    path: "pos/credit-limits",
    labelKey: "navigation.posCreditLimits",
    descriptionKey: "features.posCreditLimits",
    icon: CreditCard,
    permission: POS.creditLimit,
    element: <PosCreditLimitsPage />,
  },
  {
    key: "pos-tips",
    section: "pos",
    path: "pos/tips",
    labelKey: "navigation.posTips",
    descriptionKey: "features.posTips",
    icon: Coins,
    permission: POS.tipsView,
    element: <PosTipsPage />,
  },
  {
    key: "pos-tip-distributions",
    section: "pos",
    path: "pos/tip-distributions",
    labelKey: "navigation.posTipDistributions",
    descriptionKey: "features.posTipDistributions",
    icon: HandHeart,
    permission: POS.tipView,
    element: <PosTipDistributionsPage />,
  },
  {
    key: "pos-tip-distribution",
    section: "pos",
    path: "pos/tip-distributions/:id",
    labelKey: "navigation.posTipDistribution",
    icon: HandHeart,
    permission: POS.tipView,
    hidden: true,
    parentKey: "pos-tip-distributions",
    element: <PosTipDistributionDetailPage />,
  },
  {
    key: "pos-waste",
    section: "pos",
    path: "pos/waste",
    labelKey: "navigation.posWaste",
    descriptionKey: "features.posWaste",
    icon: Trash2,
    permission: POS.wasteView,
    element: <PosWasteLogPage />,
  },
  {
    key: "pos-risk",
    section: "pos",
    path: "pos/risk",
    labelKey: "navigation.posRisk",
    descriptionKey: "features.posRisk",
    icon: Gauge,
    permission: POS.riskView,
    element: <PosEmployeeRiskPage />,
  },
  {
    key: "pos-terminals",
    section: "pos",
    path: "pos/terminals",
    labelKey: "navigation.posTerminals",
    descriptionKey: "features.posTerminals",
    icon: MonitorSmartphone,
    permission: POS.terminalView,
    element: <PosTerminalsPage />,
  },
  {
    key: "pos-pins",
    section: "pos",
    path: "pos/pins",
    labelKey: "navigation.posPins",
    descriptionKey: "features.posPins",
    icon: KeyRound,
    permission: POS.pinManage,
    element: <PosStaffPinsPage />,
  },
  {
    key: "pos-my-pin",
    section: "pos",
    path: "pos/my-pin",
    labelKey: "navigation.posMyPin",
    descriptionKey: "features.posMyPin",
    icon: LockKeyhole,
    permission: POS.posAccess,
    element: <PosMyPinPage />,
  },
  {
    key: "pos-remote-approval",
    section: "pos",
    path: "pos/remote-approval",
    labelKey: "navigation.posRemoteApproval",
    descriptionKey: "features.posRemoteApproval",
    icon: MessageSquareLock,
    permission: POS.remoteIssue,
    element: <PosRemoteCodesPage />,
  },
  {
    key: "pos-kitchen",
    section: "pos",
    path: "pos/kitchen",
    labelKey: "navigation.posKitchen",
    descriptionKey: "features.posKitchen",
    icon: Flame,
    permission: POS.kitchenView,
    element: <PosKitchenStationsPage />,
  },
  {
    key: "pos-settings",
    section: "pos",
    path: "pos/settings",
    labelKey: "navigation.posSettings",
    descriptionKey: "features.posSettings",
    icon: Settings2,
    permission: POS.settingsManage,
    element: <PosSettingsPage />,
  },
  {
    key: "pos-discount-policy",
    section: "pos",
    path: "pos/discount-policy",
    labelKey: "navigation.posDiscountPolicy",
    descriptionKey: "features.posDiscountPolicy",
    icon: BadgePercent,
    permission: POS.discountPolicy,
    element: <PosDiscountPolicyPage />,
  },
  {
    key: "pos-revenue-classes",
    section: "pos",
    path: "pos/revenue-classes",
    labelKey: "navigation.posRevenueClasses",
    descriptionKey: "features.posRevenueClasses",
    icon: Tags,
    permission: POS.revenueClass,
    element: <PosRevenueClassesPage />,
  },
  {
    key: "pos-quick-notes",
    section: "pos",
    path: "pos/quick-notes",
    labelKey: "navigation.posQuickNotes",
    descriptionKey: "features.posQuickNotes",
    icon: MessageSquareText,
    permission: POS.quickNoteManage,
    element: <PosQuickNotesPage />,
  },
  {
    key: "pos-plu-codes",
    section: "pos",
    path: "pos/plu-codes",
    labelKey: "navigation.posPluCodes",
    descriptionKey: "features.posPluCodes",
    icon: Hash,
    permission: POS.pluManage,
    element: <PosPluCodesPage />,
  },

  /*
   * CRM C2 — customers, segments, VIP tiers,
   * privacy requests, retention and settings
   * (screens: features/crm/crm-features.tsx)
   */
  ...CRM_FEATURES,

  /*
   * N4 RTG — guest ratings, review queue,
   * dashboard and settings
   * (screens: features/ratings/ratings-features.tsx)
   */
  ...RATING_FEATURES,

  /*
   * SAL v1.0 — corporate customers, credit
   * invoices, receipts, payments, credit notes,
   * documents, prices, contracts, statement
   * and reports (screens: features/sales/sales-features.tsx)
   */
  ...SALES_FEATURES,

  /*
   * LOY v1.0 — loyalty points, rewards and gift
   * cards (screens: features/loyalty/loyalty-features.tsx)
   */
  ...LOYALTY_FEATURES,

  /*
   * PRM v1.0 — promotions, coupons, settings,
   * reports and branch exception requests
   * (screens: features/promotions/promotions-features.tsx)
   */
  ...PROMOTION_FEATURES,

  /*
   * MKT v1.0 — campaigns, templates, automations,
   * consent, do-not-contact, budgets, ROI
   * (screens: features/marketing/marketing-features.tsx)
   */
  ...MARKETING_FEATURES,

  /*
   * HR
   * # HR — Employees.md (codes:
   * features/hr/hr-permissions.ts)
   */
  {
    key: "employees",
    section: "hr",
    path: "hr/employees",
    labelKey: "navigation.employees",
    descriptionKey: "features.employees",
    icon: IdCard,
    permission: HR.employeeView,
    element: <EmployeesListPage />,
  },
  {
    key: "employee-profile",
    section: "hr",
    path: "hr/employees/:employeeId",
    labelKey: "navigation.employeeProfile",
    icon: IdCard,
    permission: HR.employeeView,
    hidden: true,
    parentKey: "employees",
    element: <EmployeeProfilePage />,
  },
  /*
   * HR & Attendance v1.0 §2–§3
   */
  {
    key: "departments",
    section: "hr",
    path: "hr/departments",
    labelKey: "navigation.departments",
    descriptionKey: "features.departments",
    icon: Network,
    permission: HR.departmentView,
    element: <DepartmentsPage />,
  },
  {
    key: "positions",
    section: "hr",
    path: "hr/positions",
    labelKey: "navigation.positions",
    descriptionKey: "features.positions",
    icon: BriefcaseBusiness,
    permission: HR.positionView,
    element: <PositionsPage />,
  },
  /*
   * v1.0 §5–§6: documents and contracts that
   * are about to expire
   */
  {
    key: "hr-alerts",
    section: "hr",
    path: "hr/alerts",
    labelKey: "navigation.hrAlerts",
    descriptionKey: "features.hrAlerts",
    icon: FileWarning,
    permission: HR.documentView,
    element: <HrAlertsPage />,
  },
  /*
   * HR v1.1 §8 — penalties & incentives
   */
  {
    key: "hr-disciplinary-actions",
    section: "hr",
    path: "hr/disciplinary-actions",
    labelKey: "navigation.disciplinaryActions",
    descriptionKey: "features.disciplinaryActions",
    icon: Gavel,
    permission: DISC.view,
    element: <DisciplinaryActionsPage />,
  },
  /*
   * HR v1.2 §2 — employee advances
   */
  {
    key: "hr-advances",
    section: "hr",
    path: "hr/advances",
    labelKey: "navigation.advances",
    descriptionKey: "features.advances",
    icon: HandCoins,
    permission: ADV.view,
    element: <AdvancesPage />,
  },
  {
    key: "hr-advance",
    section: "hr",
    path: "hr/advances/:advanceId",
    labelKey: "navigation.advance",
    icon: HandCoins,
    permission: ADV.view,
    hidden: true,
    parentKey: "hr-advances",
    element: <AdvancePage />,
  },
  /*
   * W3 HR §3 — advances follow-up, §1 — advance policy
   */
  {
    key: "hr-advances-overview",
    section: "hr",
    path: "hr/advances-overview",
    labelKey: "navigation.advancesOverview",
    descriptionKey: "features.advancesOverview",
    icon: PieChart,
    permission: ADV.view,
    element: <AdvancesOverviewPage />,
  },
  {
    key: "hr-advance-policy",
    section: "hr",
    path: "hr/advance-policy",
    labelKey: "navigation.advancePolicy",
    descriptionKey: "features.advancePolicy",
    icon: ShieldCheck,
    permission: ADV.view,
    element: <AdvancePolicyPage />,
  },
  /*
   * HR v1.1 §10 + v1.2 §0 — payroll: one run a
   * month for every branch
   */
  {
    key: "hr-payroll",
    section: "hr",
    path: "hr/payroll",
    labelKey: "navigation.payroll",
    descriptionKey: "features.payroll",
    icon: Wallet,
    permission: PAY.view,
    element: <PayrollRunsPage />,
  },
  {
    key: "hr-payroll-run",
    section: "hr",
    path: "hr/payroll/:runId",
    labelKey: "navigation.payrollRun",
    icon: Wallet,
    permission: PAY.view,
    hidden: true,
    parentKey: "hr-payroll",
    element: <PayrollRunPage />,
  },
  /*
   * Contract 2026-11 §H — monthly end-of-service
   * provision
   */
  ...EOS_PROVISION_FEATURES,
  /*
   * HR v1.2 §5 — performance reviews (never
   * touch pay)
   */
  {
    key: "hr-performance-reviews",
    section: "hr",
    path: "hr/performance-reviews",
    labelKey: "navigation.performanceReviews",
    descriptionKey: "features.performanceReviews",
    icon: TrendingUp,
    permission: PERF.view,
    element: <ReviewsListPage />,
  },
  {
    key: "hr-performance-review-new",
    section: "hr",
    path: "hr/performance-reviews/new",
    labelKey: "navigation.performanceReviewNew",
    icon: TrendingUp,
    permission: PERF.review,
    hidden: true,
    parentKey: "hr-performance-reviews",
    element: <ReviewPage />,
  },
  {
    key: "hr-performance-review",
    section: "hr",
    path: "hr/performance-reviews/:reviewId",
    labelKey: "navigation.performanceReview",
    icon: TrendingUp,
    permission: PERF.view,
    hidden: true,
    parentKey: "hr-performance-reviews",
    element: <ReviewPage />,
  },

  /*
   * ATTENDANCE — HR & Attendance v1.0 §7–§11
   * (codes: features/attendance/attendance-permissions.ts)
   */
  {
    key: "attendance-daily",
    section: "attendance",
    path: "attendance/daily",
    labelKey: "navigation.attendanceDaily",
    descriptionKey: "features.attendanceDaily",
    icon: CalendarCheck2,
    permission: ATT.summaryView,
    element: <DailyAttendancePage />,
  },
  {
    key: "attendance-schedule",
    section: "attendance",
    path: "attendance/schedule",
    labelKey: "navigation.attendanceSchedule",
    descriptionKey: "features.attendanceSchedule",
    icon: CalendarDays,
    permission: ATT.shiftView,
    element: <ShiftSchedulePage />,
  },
  {
    key: "attendance-templates",
    section: "attendance",
    path: "attendance/shift-templates",
    labelKey: "navigation.attendanceTemplates",
    descriptionKey: "features.attendanceTemplates",
    icon: Clock3,
    permission: ATT.shiftView,
    element: <ShiftTemplatesPage />,
  },
  {
    key: "attendance-corrections",
    section: "attendance",
    path: "attendance/corrections",
    labelKey: "navigation.attendanceCorrections",
    descriptionKey: "features.attendanceCorrections",
    icon: FilePenLine,
    permission: ATT.correctionApprove,
    element: <CorrectionsPage />,
  },
  {
    key: "attendance-overtime",
    section: "attendance",
    path: "attendance/overtime",
    labelKey: "navigation.attendanceOvertime",
    descriptionKey: "features.attendanceOvertime",
    icon: Timer,
    permission: ATT.overtimeApprove,
    element: <OvertimePage />,
  },
  /*
   * HR v1.2 §4
   */
  {
    key: "attendance-swaps",
    section: "attendance",
    path: "attendance/shift-swaps",
    labelKey: "navigation.attendanceSwaps",
    descriptionKey: "features.attendanceSwaps",
    icon: ArrowLeftRight,
    permission: HR.swapApprove,
    element: <ShiftSwapsPage />,
  },
  /*
   * HR v1.1 §2–§7 — leave, short leave,
   * absence (lateness & leave types: Settings)
   */
  {
    key: "attendance-leave-requests",
    section: "attendance",
    path: "attendance/leave-requests",
    labelKey: "navigation.leaveRequests",
    descriptionKey: "features.leaveRequests",
    icon: CalendarHeart,
    permission: ATT.leaveLedgerView,
    element: <LeaveRequestsPage kind="leave" />,
  },
  {
    key: "attendance-short-leaves",
    section: "attendance",
    path: "attendance/short-leaves",
    labelKey: "navigation.shortLeaves",
    descriptionKey: "features.shortLeaves",
    icon: CalendarClockIcon,
    permission: ATT.leaveLedgerView,
    element: <LeaveRequestsPage kind="short" />,
  },
  {
    key: "attendance-leave-balances",
    section: "attendance",
    path: "attendance/leave-balances",
    labelKey: "navigation.leaveBalances",
    descriptionKey: "features.leaveBalances",
    icon: WalletCards,
    permission: ATT.leaveLedgerView,
    element: <LeaveBalancesPage />,
  },
  {
    key: "attendance-absences",
    section: "attendance",
    path: "attendance/absences",
    labelKey: "navigation.absences",
    descriptionKey: "features.absences",
    icon: CalendarX2,
    permission: ATT.summaryView,
    element: <AbsencesPage />,
  },
  /*
   * HR v1.1 §9 — the month per employee:
   * manager approves, HR locks
   */
  {
    key: "attendance-monthly-sheets",
    section: "attendance",
    path: "attendance/monthly-sheets",
    labelKey: "navigation.monthlySheets",
    descriptionKey: "features.monthlySheets",
    icon: FileSpreadsheet,
    permission: ATT.monthlySheetView,
    element: <MonthlySheetsPage />,
  },
  {
    key: "attendance-monthly-sheet",
    section: "attendance",
    path: "attendance/monthly-sheets/:sheetId",
    labelKey: "navigation.monthlySheet",
    icon: FileSpreadsheet,
    permission: ATT.monthlySheetView,
    hidden: true,
    parentKey: "attendance-monthly-sheets",
    element: <MonthlySheetPage />,
  },
  {
    key: "attendance-punches",
    section: "attendance",
    path: "attendance/punches",
    labelKey: "navigation.attendancePunches",
    descriptionKey: "features.attendancePunches",
    icon: Fingerprint,
    permission: ATT.checkInView,
    element: <PunchesPage />,
  },

  /*
   * ACCOUNTING (head office only)
   * Accounting — Core.md + Reports.md (codes:
   * features/accounting/accounting-permissions.ts)
   */
  {
    key: "journal-entries",
    section: "accounting",
    path: "accounting/journal-entries",
    labelKey: "navigation.journalEntries",
    descriptionKey: "features.journalEntries",
    icon: BookOpenText,
    permission: ACC.entryView,
    element: <JournalEntriesPage />,
  },
  {
    key: "journal-entry",
    section: "accounting",
    path: "accounting/journal-entries/:entryId",
    labelKey: "navigation.journalEntry",
    icon: BookOpenText,
    permission: ACC.entryView,
    hidden: true,
    parentKey: "journal-entries",
    element: <JournalEntryDetailPage />,
  },
  {
    key: "accounting-books",
    section: "accounting",
    path: "accounting/books",
    labelKey: "navigation.accountingBooks",
    descriptionKey: "features.accountingBooks",
    icon: Library,
    permission: ACC.chartView,
    element: <BooksPage />,
  },
  {
    key: "cash-vouchers",
    section: "accounting",
    path: "accounting/cash-vouchers",
    labelKey: "navigation.cashVouchers",
    descriptionKey: "features.cashVouchers",
    icon: ReceiptText,
    permission: ACC.voucherView,
    element: <CashVouchersPage />,
  },
  {
    key: "party-balances",
    section: "accounting",
    path: "accounting/parties",
    labelKey: "navigation.partyBalances",
    descriptionKey: "features.partyBalances",
    icon: Contact,
    permission: ACC.ledgerView,
    element: <PartyBalancesPage />,
  },
  {
    key: "party-statement",
    section: "accounting",
    path: "accounting/parties/:partyType/:partyId",
    labelKey: "navigation.partyStatement",
    icon: Contact,
    permission: ACC.ledgerView,
    hidden: true,
    parentKey: "party-balances",
    element: <PartyStatementPage />,
  },
  {
    key: "chart-of-accounts",
    section: "accounting",
    path: "accounting/accounts",
    labelKey: "navigation.chartOfAccounts",
    descriptionKey: "features.chartOfAccounts",
    icon: FolderTree,
    permission: ACC.chartView,
    element: <ChartOfAccountsPage />,
  },
  {
    key: "general-ledger",
    section: "accounting",
    path: "accounting/general-ledger",
    labelKey: "navigation.generalLedger",
    descriptionKey: "features.generalLedger",
    icon: BookMarked,
    permission: ACC.ledgerView,
    element: <GeneralLedgerPage />,
  },
  {
    key: "financial-statements",
    section: "accounting",
    path: "accounting/statements",
    labelKey: "navigation.financialStatements",
    descriptionKey: "features.financialStatements",
    icon: FileBarChart,
    permission: ACC.trialBalanceView,
    element: <FinancialStatementsPage />,
  },
  {
    key: "consolidated",
    section: "accounting",
    tenantOnly: true,
    path: "accounting/consolidated",
    labelKey: "navigation.consolidated",
    descriptionKey: "features.consolidated",
    icon: Combine,
    permission: ACC.consolidatedView,
    element: <ConsolidatedPage />,
  },
  {
    key: "trial-balance",
    section: "accounting",
    path: "accounting/trial-balance",
    labelKey: "navigation.trialBalance",
    descriptionKey: "features.trialBalance",
    icon: Scale,
    permission: ACC.trialBalanceView,
    element: <TrialBalancePage />,
  },
  /*
   * DLV v1 §2–§3 — drivers and delivery
   * zones (orders and dispatch come with the
   * POS).
   */
  {
    key: "delivery-drivers",
    section: "delivery",
    path: "delivery/drivers",
    labelKey: "navigation.deliveryDrivers",
    descriptionKey: "features.deliveryDrivers",
    icon: Bike,
    permission: DLV.driverView,
    element: <DriversPage />,
  },
  {
    key: "delivery-zones",
    section: "delivery",
    path: "delivery/zones",
    labelKey: "navigation.deliveryZones",
    descriptionKey: "features.deliveryZones",
    icon: MapPinned,
    permission: DLV.zoneView,
    element: <ZonesPage />,
  },
  /*
   * DLV v1 §4–§5 — delivery companies: their
   * branches, terms, keys, commissions, fees
   * and the simulator.
   */
  {
    key: "delivery-providers",
    section: "delivery",
    path: "delivery/providers",
    labelKey: "navigation.deliveryProviders",
    descriptionKey: "features.deliveryProviders",
    icon: Store,
    permission: DLV.providerView,
    element: <ProvidersPage />,
  },
  {
    key: "delivery-provider",
    section: "delivery",
    path: "delivery/providers/:id",
    labelKey: "navigation.deliveryProvider",
    icon: Store,
    permission: DLV.providerView,
    hidden: true,
    parentKey: "delivery-providers",
    element: <ProviderDetailPage />,
  },
  /*
   * DLV v1 §6 — one platform price list.
   */
  {
    key: "delivery-price-list",
    section: "delivery",
    path: "delivery/price-lists/:listId",
    labelKey: "navigation.deliveryPriceList",
    icon: Store,
    permission: DLV.priceListView,
    hidden: true,
    parentKey: "delivery-providers",
    element: <PriceListPage />,
  },
  /*
   * D1_DLV §2–§4 — delivery orders, dispatch,
   * driver cash.
   */
  {
    key: "delivery-orders",
    section: "delivery",
    path: "delivery/orders",
    labelKey: "navigation.deliveryOrders",
    descriptionKey: "features.deliveryOrders",
    icon: DeliveryOrdersIcon,
    permission: DLV_OPS.orderView,
    element: <DeliveryOrdersPage />,
  },
  {
    key: "delivery-driver-cash",
    section: "delivery",
    path: "delivery/driver-cash",
    labelKey: "navigation.deliveryDriverCash",
    descriptionKey: "features.deliveryDriverCash",
    icon: DriverCashIcon,
    permission: DLV_OPS.settlementView,
    element: <DriverCashPage />,
  },
  /*
   * D1_DLV §5–§7 — platform orders and the
   * settlement with the platforms.
   */
  {
    key: "delivery-platform-orders",
    section: "delivery",
    path: "delivery/platform-orders",
    labelKey: "navigation.deliveryPlatformOrders",
    descriptionKey: "features.deliveryPlatformOrders",
    icon: PlatformOrdersIcon,
    permission: DLV_OPS.providerOrderView,
    element: <PlatformOrdersPage />,
  },
  {
    key: "delivery-settlement",
    section: "delivery",
    path: "delivery/settlement",
    labelKey: "navigation.deliverySettlement",
    descriptionKey: "features.deliverySettlement",
    icon: DeliverySettlementIcon,
    permission: DLV_OPS.statementView,
    element: <DeliverySettlementPage />,
  },
  /*
   * N5_DLV_PLAT — platform adapters' queue,
   * menu sync and ratings.
   */
  {
    key: "delivery-platform",
    section: "delivery",
    path: "delivery/platform",
    labelKey: "navigation.deliveryPlatform",
    descriptionKey: "features.deliveryPlatform",
    icon: DeliveryPlatformIcon,
    permission: DLV_PLAT.view,
    element: <DeliveryPlatformPage />,
  },
  /*
   * D2_MAP — live drivers and map settings.
   */
  {
    key: "delivery-live",
    section: "delivery",
    path: "delivery/live",
    labelKey: "navigation.deliveryLive",
    descriptionKey: "features.deliveryLive",
    icon: LiveDriversIcon,
    permission: MAP_PERMS.trackingView,
    element: <LiveDriversPage />,
  },
  {
    key: "delivery-maps",
    section: "delivery",
    path: "delivery/maps",
    labelKey: "navigation.deliveryMaps",
    descriptionKey: "features.deliveryMaps",
    icon: MapSettingsIcon,
    permission: MAP_PERMS.providerView,
    element: <MapSettingsPage />,
  },
  /*
   * ACC-FX §2 — rates for branches in another
   * currency.
   */
  {
    key: "exchange-rates",
    section: "accounting",
    tenantOnly: true,
    path: "accounting/exchange-rates",
    labelKey: "navigation.exchangeRates",
    descriptionKey: "features.exchangeRates",
    icon: Coins,
    permission: FX.view,
    element: <ExchangeRatesPage />,
  },
  /*
   * TAX v2.1 — set-up and rates at the head
   * office; a branch sees and changes its
   * own rate; exemptions, the preview and the
   * two logs.
   */
  {
    key: "tax-setup",
    section: "tax",
    tenantOnly: true,
    path: "tax/setup",
    labelKey: "navigation.taxSetup",
    descriptionKey: "features.taxSetup",
    icon: Landmark,
    permission: TAX.configView,
    element: <TaxSetupPage />,
  },
  {
    key: "tax-branch-rates",
    section: "tax",
    path: "tax/branch-rates",
    labelKey: "navigation.taxBranchRates",
    descriptionKey: "features.taxBranchRates",
    icon: Percent,
    permission: TAX.configView,
    element: <BranchRatesPage />,
  },
  {
    key: "tax-overrides",
    section: "tax",
    tenantOnly: true,
    path: "tax/overrides",
    labelKey: "navigation.taxOverrides",
    descriptionKey: "features.taxOverrides",
    icon: GitBranch,
    permission: TAX.configView,
    element: <RateOverridesPage />,
  },
  {
    key: "tax-exemptions",
    section: "tax",
    path: "tax/exemptions",
    labelKey: "navigation.taxExemptions",
    descriptionKey: "features.taxExemptions",
    icon: BadgePercent,
    permission: TAX.exemptionView,
    element: <ExemptionsPage />,
  },
  {
    key: "tax-preview",
    section: "tax",
    path: "tax/preview",
    labelKey: "navigation.taxPreview",
    descriptionKey: "features.taxPreview",
    icon: Calculator,
    permission: TAX.computePreview,
    element: <TaxPreviewPage />,
  },
  {
    key: "tax-audit",
    section: "tax",
    tenantOnly: true,
    path: "tax/audit",
    labelKey: "navigation.taxAudit",
    descriptionKey: "features.taxAudit",
    icon: FileClock,
    permission: TAX.configView,
    element: <TaxAuditPage />,
  },
  {
    key: "tax-calculation-log",
    section: "tax",
    tenantOnly: true,
    path: "tax/calculation-log",
    labelKey: "navigation.taxCalculationLog",
    descriptionKey: "features.taxCalculationLog",
    icon: ReceiptText,
    permission: TAX.calcLogView,
    element: <CalculationLogPage />,
  },
  /*
   * W6 §1 — e-invoicing: retry / keeping
   * policy, rejection reasons, archive.
   */
  {
    key: "einvoicing-policy",
    section: "tax",
    tenantOnly: true,
    path: "tax/einvoicing/policy",
    labelKey: "navigation.einvoicingPolicy",
    descriptionKey: "features.einvoicingPolicy",
    icon: EinPolicyIcon,
    permission: EIN.settingsView,
    element: <EinvoicingPolicyPage />,
  },
  {
    key: "einvoicing-rejection-reasons",
    section: "tax",
    path: "tax/einvoicing/rejection-reasons",
    labelKey: "navigation.einvoicingRejectionReasons",
    descriptionKey: "features.einvoicingRejectionReasons",
    icon: RejectionReasonIcon,
    permission: EIN.documentView,
    element: <RejectionReasonsPage />,
  },
  {
    key: "einvoicing-archive",
    section: "tax",
    path: "tax/einvoicing/archive",
    labelKey: "navigation.einvoicingArchive",
    descriptionKey: "features.einvoicingArchive",
    icon: EinArchiveIcon,
    permission: EIN.archiveView,
    element: <EinvoiceArchivePage />,
  },
  {
    key: "fiscal-periods",
    section: "accounting",
    path: "accounting/periods",
    labelKey: "navigation.fiscalPeriods",
    descriptionKey: "features.fiscalPeriods",
    icon: CalendarRange,
    permission: ACC.periodView,
    element: <FiscalPeriodsPage />,
  },
  {
    key: "year-close",
    section: "accounting",
    path: "accounting/year-close",
    labelKey: "navigation.yearClose",
    descriptionKey: "features.yearClose",
    icon: CalendarCheck,
    permission: ACC.periodView,
    element: <YearClosePage />,
  },
  {
    key: "tax-return",
    section: "accounting",
    path: "accounting/tax-return",
    labelKey: "navigation.taxReturn",
    descriptionKey: "features.taxReturn",
    icon: FileSignature,
    permission: ACC.trialBalanceView,
    element: <TaxReturnPage />,
  },
  /*
   * 2026-11-23 §2 — internal income tax return
   * (rates, period, saved returns). Same codes
   * as the tax return.
   */
  {
    key: "income-tax",
    section: "accounting",
    path: "accounting/income-tax",
    labelKey: "navigation.incomeTax",
    descriptionKey: "features.incomeTax",
    icon: Calculator,
    permission: ACC.trialBalanceView,
    element: <IncomeTaxPage />,
  },
  {
    key: "accounting-settings",
    section: "accounting",
    tenantOnly: true,
    path: "accounting/settings",
    labelKey: "navigation.accountingSettings",
    descriptionKey: "features.accountingSettings",
    icon: Settings2,
    permission: ACC.periodView,
    element: <AccountingSettingsPage />,
  },
  {
    key: "account-mappings",
    section: "accounting",
    path: "accounting/mappings",
    labelKey: "navigation.accountMappings",
    descriptionKey: "features.accountMappings",
    icon: Link2,
    permission: ACC.chartView,
    element: <AccountMappingsPage />,
  },
  /*
   * W5 §4 — certified reports: issue, log,
   * revoke, letterhead.
   */
  {
    key: "certified-reports",
    section: "accounting",
    path: "reports/certified",
    labelKey: "navigation.certifiedReports",
    descriptionKey: "features.certifiedReports",
    icon: CertifiedReportIcon,
    permission: RPT.view,
    element: <CertifiedReportsPage />,
  },

  /*
   * SETTINGS
   * UOM-contract.md §20 (codes: UOM in
   * features/inventory/inventory-permissions.ts)
   */
  {
    key: "uom-units",
    section: "settings",
    tenantOnly: true,
    path: "settings/uom/units",
    labelKey: "navigation.unitsOfMeasure",
    descriptionKey: "features.unitsOfMeasure",
    icon: Ruler,
    permission: UOM.unitView,
    element: <UnitsSettingsPage />,
  },
  {
    key: "uom-categories",
    section: "settings",
    tenantOnly: true,
    path: "settings/uom/categories",
    labelKey: "navigation.unitCategories",
    descriptionKey: "features.unitCategories",
    icon: Layers,
    permission: UOM.categoryView,
    element: <UnitCategoriesPage />,
  },
  /*
   * Inventory — Batches, Expiry & FEFO.md §6
   */
  {
    key: "inventory-settings",
    section: "settings",
    tenantOnly: true,
    path: "settings/inventory",
    labelKey: "navigation.inventorySettings",
    descriptionKey: "features.inventorySettings",
    icon: SlidersHorizontal,
    permission: INV.settingsConfigure,
    element: <InventorySettingsPage />,
  },
  /*
   * Menu branding (front proposal, mock): the
   * QR + printed menu look, restaurant-wide.
   */
  {
    key: "menu-branding",
    section: "menu",
    tenantOnly: true,
    path: "settings/menu-branding",
    labelKey: "navigation.menuBranding",
    descriptionKey: "features.menuBranding",
    icon: Palette,
    permission: MNU_BRANDING.view,
    element: <MenuBrandingPage />,
  },
  /*
   * Notifications N-5 §2 — reminders, run hour,
   * keeping, the scheduled jobs.
   */
  {
    key: "notification-settings",
    section: "settings",
    tenantOnly: true,
    path: "settings/notifications",
    labelKey: "navigation.notificationSettings",
    descriptionKey: "features.notificationSettings",
    icon: BellDot,
    permission: "ntf.settings.configure",
    element: <NotificationSettingsPage />,
  },
  /*
   * HR & Attendance v1.0 §7
   */
  {
    key: "attendance-settings",
    section: "settings",
    path: "settings/attendance",
    labelKey: "navigation.attendanceSettings",
    descriptionKey: "features.attendanceSettings",
    icon: Fingerprint,
    permission: ATT.settingsConfigure,
    element: <AttendanceSettingsPage />,
  },
  /*
   * HR v1.1 §2, §7
   */
  {
    key: "leave-types",
    section: "settings",
    path: "settings/leave-types",
    labelKey: "navigation.leaveTypes",
    descriptionKey: "features.leaveTypes",
    icon: CalendarCog,
    permission: ATT.leaveTypeConfigure,
    element: <LeaveTypesPage />,
  },
  {
    key: "lateness-policy",
    section: "settings",
    path: "settings/lateness-policy",
    labelKey: "navigation.latenessPolicy",
    descriptionKey: "features.latenessPolicy",
    icon: AlarmClockMinus,
    permission: ATT.latenessEvaluate,
    element: <LatenessPolicyPage />,
  },
  /*
   * HR v1.1 §10.1–10.2 + v1.2 §3
   */
  {
    key: "payroll-settings",
    section: "settings",
    path: "settings/payroll",
    labelKey: "navigation.payrollSettings",
    descriptionKey: "features.payrollSettings",
    icon: Calculator,
    permission: PAY.view,
    element: <PayrollSettingsPage />,
  },
  {
    key: "social-security",
    section: "settings",
    path: "settings/social-security",
    labelKey: "navigation.socialSecurity",
    descriptionKey: "features.socialSecurity",
    icon: ShieldPlus,
    permission: PAY.view,
    element: <SocialSecurityRatesPage />,
  },
  /*
   * HR v1.2 §5 — what every review scores
   */
  {
    key: "review-criteria",
    section: "settings",
    path: "settings/review-criteria",
    labelKey: "navigation.reviewCriteria",
    descriptionKey: "features.reviewCriteria",
    icon: ListChecks,
    permission: PERF.configure,
    element: <ReviewCriteriaPage />,
  },
  /*
   * Inventory Completion v1.5 §5.3
   */
  {
    key: "voucher-types",
    section: "settings",
    tenantOnly: true,
    path: "settings/voucher-types",
    labelKey: "navigation.voucherTypes",
    descriptionKey: "features.voucherTypes",
    icon: FileCog,
    permission: INV.voucherTypeManage,
    element: <VoucherTypesPage />,
  },
  /*
   * APR v1.0 §2 — who signs vouchers,
   * transfers and stock counts.
   */
  {
    key: "approval-settings",
    section: "settings",
    tenantOnly: true,
    path: "settings/approvals",
    labelKey: "navigation.approvalSettings",
    descriptionKey: "features.approvalSettings",
    icon: ShieldCheck,
    permission: APR.policyView,
    element: <ApprovalSettingsPage />,
  },
  /*
   * W5 §5 — backups (encryption) and restore
   * approval by a second person.
   */
  {
    key: "backups",
    section: "settings",
    tenantOnly: true,
    path: "settings/backups",
    labelKey: "navigation.backups",
    descriptionKey: "features.backups",
    icon: BackupIcon,
    permission: BACKUP.manage,
    element: <BackupsPage />,
  },
  /*
   * X1: export everything of one branch
   * (head office only).
   */
  {
    key: "branch-export",
    section: "settings",
    tenantOnly: true,
    path: "settings/branch-export",
    labelKey: "navigation.branchExport",
    descriptionKey: "features.branchExport",
    icon: BranchExportIcon,
    permission: BRANCH_EXPORT.run,
    element: <BranchExportPage />,
  },
  {
    key: "restore-requests",
    section: "settings",
    tenantOnly: true,
    path: "settings/restore-requests",
    labelKey: "navigation.restoreRequests",
    descriptionKey: "features.restoreRequests",
    icon: RestoreApprovalIcon,
    permission: BACKUP.approve,
    element: <RestoreRequestsPage />,
  },
  /*
   * W1 BNK + CHQ — banking and issued cheques
   * (screens: features/banking/banking-features.tsx)
   */
  ...BANKING_FEATURES,
  /*
   * Batch 10 — N7 (fixed assets, posting rules,
   * cost centers), Z2 branch close, T2 tax
   * engine + output tax, EIN, PUR gaps.
   */
  ...N7_FEATURES,
  ...INTEGRITY_FEATURES,
  ...BRANCH_CLOSE_FEATURES,
  ...TAX_ENGINE_FEATURES,
  ...EIN_FEATURES,
  ...PUR_GAPS_FEATURES,
  /*
   * N1 PAY, N6 ORG, R1/R2/T1/N3/SYS reports
   * centre, Z1 glue + document numbering.
   */
  ...PAYMENTS_FEATURES,
  ...ORG_GOVERNANCE_FEATURES,
  ...REPORTS_FEATURES,
  ...PLATFORM_SETTINGS_FEATURES,
];
