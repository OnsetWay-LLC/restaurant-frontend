import {
  useState,
} from "react";

import {
  CalendarHeart,
  Coins,
  Crown,
  Footprints,
  HeartPulse,
  History,
  MapPin,
  Megaphone,
  NotebookPen,
  Pencil,
  UserRound,
  Wallet,
} from "lucide-react";

import {
  Link,
  useParams,
} from "react-router-dom";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useCan,
} from "@onsetway/access-control";

import {
  formatDate,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  InfoBanner,
  RowActionsMenu,
} from "@onsetway/ui";

import {
  DetailPageTemplate,
} from "../../templates/DetailPageTemplate";

import {
  CRM,
  useCustomer,
} from "./crm-common";

import {
  isMaskedPhone,
} from "./crm-logic";

import {
  HealthBadge,
} from "./crm-ui";

import {
  AddressesTab,
  NotesTab,
  OccasionsTab,
  PreferencesTab,
  ProfileTab,
  VisitsTab,
} from "./CustomerInfoTabs";

import {
  BlacklistSheet,
  EditCustomerSheet,
  MergeSheet,
  PhoneSheet,
} from "./CustomerSheets";

import {
  VipTab,
  WalletTab,
} from "./CustomerMoneyTabs";

import {
  CustomerAuditTab,
} from "./CustomerAudit";

import {
  LOY,
} from "../loyalty/loyalty-common";

import {
  CustomerLoyaltyTab,
} from "../loyalty/CustomerLoyaltyTab";

import {
  MKT,
} from "../marketing/marketing-common";

import {
  ConsentPanel,
} from "../marketing/ConsentPanel";

type Sheet = "edit" | "phone" | "blacklist" | "merge" | null;

/*
 * ==========================================
 * CUSTOMER — /crm/customers/:id (C2 §1, §3–§10)
 * ==========================================
 *
 * The full profile, then one tab per part. A
 * tab shows only with its view permission.
 * Anonymized or merged profiles are read-only.
 */
export function CustomerDetailPage() {
  const { t } = useTranslation("restaurant/crm");
  const language = i18n.resolvedLanguage ?? "en";
  const { id = "" } = useParams();
  const query = useCustomer(id);
  const customer = query.data && !query.isPlaceholderData ? query.data : undefined;
  const notFound = query.isError && toApiError(query.error).status === 404;
  const [sheet, setSheet] = useState<Sheet>(null);
  const canUpdate = useCan(CRM.customerUpdate);
  const canPhone = useCan(CRM.changePhone);
  const canMerge = useCan(CRM.merge);
  const canPrefs = useCan(CRM.preferenceView);
  const canAddresses = useCan(CRM.addressView);
  const canNotes = useCan(CRM.noteView);
  const canOccasions = useCan(CRM.occasionView);
  const canVisits = useCan(CRM.visitView);
  const canVip = useCan(CRM.vipView);
  const canWallet = useCan(CRM.walletView);
  const canLoyalty = useCan(LOY.view);
  const canMarketing = useCan(MKT.consentView);
  const canAudit = useCan(CRM.auditView);
  const locked = Boolean(customer?.anonymized_at || customer?.merged_into);
  const severe = (customer?.allergies ?? []).filter((row) => row.severity === "severe" || row.severity === "life_threatening");

  const menu = customer && !locked
    ? [
        ...(canUpdate && canPhone ? [{ id: "phone", label: t("customers.changePhone"), onSelect: () => setSheet("phone") }] : []),
        ...(canUpdate ? [{ id: "blacklist", label: t(customer.is_blacklisted ? "blacklist.unblock" : "blacklist.block"), destructive: !customer.is_blacklisted, onSelect: () => setSheet("blacklist") }] : []),
        ...(canMerge ? [{ id: "merge", label: t("merge.action"), destructive: true, separatorBefore: true, onSelect: () => setSheet("merge") }] : []),
      ]
    : [];

  return (
    <>
      <DetailPageTemplate
        status={notFound ? "notFound" : query.isError ? "error" : !customer ? "loading" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        back={{ to: "/crm/customers", label: t("detail.back") }}
        header={{
          title: customer ? <bdi>{customer.anonymized_at ? t("customers.anonymizedName") : customer.name}</bdi> : "",
          subtitle: customer ? (
            <span className="flex flex-wrap items-center gap-2">
              {!isMaskedPhone(customer.phone) && <bdi dir="ltr" className="tabular-nums">{customer.phone}</bdi>}
              <HealthBadge code={customer.segment_code} />
              <span className="type-caption text-fg-secondary">{t("detail.since", { date: formatDate(customer.created_at, language) })}</span>
            </span>
          ) : undefined,
          status: customer ? (
            <span className="flex flex-wrap gap-1.5">
              {customer.vip && <Badge variant="primary"><Crown aria-hidden="true" className="me-1 size-3.5" />{customer.vip.tier_name}</Badge>}
              {customer.is_blacklisted && <Badge variant="danger">{t("customer.blocked")}</Badge>}
              {customer.anonymized_at && <Badge variant="neutral">{t("customer.anonymized")}</Badge>}
              {customer.merged_into && <Badge variant="neutral">{t("customer.merged")}</Badge>}
            </span>
          ) : undefined,
          actions: customer && !locked && (canUpdate || menu.length) ? (
            <div className="flex flex-wrap items-center gap-2">
              {canUpdate && (
                <Button variant="outline" onClick={() => setSheet("edit")}>
                  <Pencil aria-hidden="true" className="size-4" />
                  {t("customers.edit")}
                </Button>
              )}
              <RowActionsMenu items={menu} label={t("detail.more")} dir={i18n.dir()} />
            </div>
          ) : undefined,
        }}
        notices={
          customer ? (
            <div className="space-y-3">
              {customer.anonymized_at && <InfoBanner tone="neutral" title={t("detail.anonymizedNotice", { date: formatDate(customer.anonymized_at, language) })} />}
              {customer.merged_into && (
                <InfoBanner
                  tone="neutral"
                  title={t("detail.mergedNotice")}
                  action={
                    <Link to={`/crm/customers/${customer.merged_into}`} className="font-medium text-brand-primary underline-offset-4 hover:underline">
                      {t("detail.openSurvivor")}
                    </Link>
                  }
                />
              )}
              {customer.allergy_alert && (
                <InfoBanner tone="danger" icon={<HeartPulse aria-hidden="true" className="size-4" />} title={t("detail.allergyAlert")} description={severe.map((row) => row.value).join("، ")} />
              )}
              {customer.is_blacklisted && <InfoBanner tone="danger" title={t("detail.blockedNotice")} description={customer.blacklist_reason ?? undefined} />}
              {customer.vip?.at_risk_since && <InfoBanner tone="warning" title={t("detail.vipAtRisk", { tier: customer.vip.tier_name, date: formatDate(customer.vip.at_risk_since, language) })} />}
            </div>
          ) : undefined
        }
        tabsLabel={t("detail.tabsLabel")}
        tabs={[
          { value: "profile", label: t("tabs.profile"), icon: <UserRound />, content: customer ? <ProfileTab customer={customer} /> : null },
          { value: "preferences", label: t("tabs.preferences"), icon: <HeartPulse />, hidden: !canPrefs, content: customer ? <PreferencesTab customer={customer} locked={locked} /> : null },
          { value: "addresses", label: t("tabs.addresses"), icon: <MapPin />, hidden: !canAddresses, content: customer ? <AddressesTab customer={customer} locked={locked} /> : null },
          { value: "notes", label: t("tabs.notes"), icon: <NotebookPen />, hidden: !canNotes, content: customer ? <NotesTab customer={customer} locked={locked} /> : null },
          { value: "occasions", label: t("tabs.occasions"), icon: <CalendarHeart />, hidden: !canOccasions, content: customer ? <OccasionsTab customer={customer} locked={locked} /> : null },
          { value: "visits", label: t("tabs.visits"), icon: <Footprints />, hidden: !canVisits, content: customer ? <VisitsTab customer={customer} locked={locked} /> : null },
          { value: "vip", label: t("tabs.vip"), icon: <Crown />, hidden: !canVip, content: customer ? <VipTab customer={customer} locked={locked} /> : null },
          { value: "wallet", label: t("tabs.wallet"), icon: <Wallet />, hidden: !canWallet, content: customer ? <WalletTab customer={customer} locked={locked} /> : null },
          { value: "loyalty", label: t("tabs.loyalty"), icon: <Coins />, hidden: !canLoyalty, content: customer ? <CustomerLoyaltyTab customerId={customer.id} locked={locked} /> : null },
          { value: "marketing", label: t("tabs.marketing"), icon: <Megaphone />, hidden: !canMarketing, content: customer ? <ConsentPanel customerId={customer.id} locked={locked} /> : null },
          { value: "audit", label: t("tabs.audit"), icon: <History />, hidden: !canAudit, content: customer ? <CustomerAuditTab customer={customer} /> : null },
        ]}
      />

      {customer && sheet === "edit" && <EditCustomerSheet customer={customer} onClose={() => setSheet(null)} />}
      {customer && sheet === "phone" && <PhoneSheet customer={customer} onClose={() => setSheet(null)} />}
      {customer && sheet === "blacklist" && <BlacklistSheet customer={customer} onClose={() => setSheet(null)} />}
      {customer && sheet === "merge" && <MergeSheet customer={customer} onClose={() => setSheet(null)} />}
    </>
  );
}
