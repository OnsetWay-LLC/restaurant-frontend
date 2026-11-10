import {
  useState,
} from "react";

import type {
  ReactNode,
} from "react";

import {
  Archive,
  Building2,
  Calculator,
  CalendarClock,
  HandCoins,
  Info,
  KeyRound,
  Link2,
  ListOrdered,
  Pencil,
  Percent,
  PlugZap,
  RotateCcw,
} from "lucide-react";

import {
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  ConfirmDialog,
  DescriptionItem,
  DescriptionList,
  ErrorState,
  PageHeader,
  Skeleton,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  toast,
} from "@onsetway/ui";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  useHeadOfficeCan,
} from "../../../lib/use-head-office-can";

import {
  usePostableAccounts,
} from "../../accounting/accounting.queries";

import {
  DLV,
} from "../delivery-permissions";

import {
  MatchingTab,
} from "../catalog/MatchingTab";

import {
  PriceListsTab,
} from "../catalog/PriceListsTab";

import {
  ProviderFormSheet,
} from "./ProviderFormSheet";

import {
  useProvider,
  useRemoveProvider,
  useRestoreProvider,
} from "./providers.queries";

import {
  BranchesTab,
} from "./tabs/BranchesTab";

import {
  CommissionsTab,
} from "./tabs/CommissionsTab";

import {
  CredentialsTab,
} from "./tabs/CredentialsTab";

import {
  FeesTab,
} from "./tabs/FeesTab";

import {
  SimulatorTab,
} from "./tabs/SimulatorTab";

import {
  TermsTab,
} from "./tabs/TermsTab";

import {
  DLV_PLAT,
} from "../delivery-permissions";

import {
  IntegrationTab,
} from "../platform/IntegrationTab";

/*
 * ==========================================
 * ONE DELIVERY COMPANY — /delivery/providers/:id
 * ==========================================
 *
 * DLV v1 §4–§5, in tabs: details, branches,
 * terms (timeline), keys (hidden),
 * commissions, who pays which fee, and the
 * simulator. Writing needs the permissions
 * for the whole restaurant.
 */
const TABS = ["details", "branches", "terms", "credentials", "commissions", "fees", "simulator", "priceLists", "matching", "integration"] as const;

type Tab = (typeof TABS)[number];

const TAB_ICON: Record<Tab, ReactNode> = {
  details: <Info />,
  branches: <Building2 />,
  terms: <CalendarClock />,
  credentials: <KeyRound />,
  commissions: <Percent />,
  fees: <HandCoins />,
  simulator: <Calculator />,
  priceLists: <ListOrdered />,
  matching: <Link2 />,
  integration: <PlugZap />,
};

export function ProviderDetailPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/delivery",
    );

  const {
    id = "",
  } =
    useParams();

  const navigate =
    useNavigate();

  const [
    params,
    setParams,
  ] =
    useSearchParams();

  const query =
    useProvider(id);

  const accounts =
    usePostableAccounts();

  const canManage =
    useHeadOfficeCan(DLV.providerManage);

  const canKeys =
    useHeadOfficeCan(DLV.providerCredentials);

  const canCommissionsView =
    useCan(DLV.commissionView);

  const canCommissions =
    useHeadOfficeCan(DLV.commissionManage);

  const canFeesView =
    useCan(DLV.feePolicyView);

  const canFees =
    useHeadOfficeCan(DLV.feePolicyManage);

  const canPriceListsView =
    useCan(DLV.priceListView);

  const canPriceLists =
    useHeadOfficeCan(DLV.priceListManage);

  const canMatchingView =
    useCan(DLV.menuMappingView);

  const canMatching =
    useHeadOfficeCan(DLV.menuMappingManage);

  const canPlatformView =
    useCan(DLV_PLAT.view);

  const remove =
    useRemoveProvider();

  const restore =
    useRestoreProvider();

  const errorToast =
    useErrorToast();

  const [
    editing,
    setEditing,
  ] =
    useState(false);

  const [
    removing,
    setRemoving,
  ] =
    useState(false);

  const visible =
    TABS.filter((tab) =>
      tab === "commissions" || tab === "simulator"
        ? canCommissionsView
        : tab === "fees"
          ? canFeesView
          : tab === "priceLists"
            ? canPriceListsView
            : tab === "matching"
              ? canMatchingView
              : tab === "integration"
                ? canPlatformView
                : true,
    );

  const asked =
    params.get("tab") as Tab | null;

  const tab: Tab =
    asked && visible.includes(asked) ? asked : "details";

  const provider =
    query.data;

  const accountName =
    (accountId: string | null) => {
      const account = (accounts.data ?? []).find((entry) => entry.id === accountId);

      return account ? `${account.code} ${account.name}` : null;
    };

  if (query.isPending) {
    return <Skeleton className="h-96 w-full" />;
  }

  if (query.isError || !provider) {
    return (
      <ErrorState
        title={t("providers.error")}
        onRetry={() => {
          void query.refetch();
        }}
        retryLabel={t("common.retry")}
      />
    );
  }

  const live =
    !provider.archived;

  return (
    <section className="space-y-5">
      <PageHeader
        title={provider.name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <bdi
              dir="ltr"
              className="font-mono"
            >
              {provider.code}
            </bdi>
            <Badge variant="info">{t(`providers.type.${provider.type}`)}</Badge>
            <Badge variant="neutral">{t(`providers.integration.${provider.integration}`)}</Badge>
            {provider.archived && <Badge variant="neutral">{t("drivers.archived")}</Badge>}
          </span>
        }
        actions={
          canManage ? (
            <div className="flex flex-wrap gap-2">
              {live ? (
                <>
                  <Button
                    variant="outline"
                    onClick={() => setEditing(true)}
                  >
                    <Pencil className="size-4" />
                    {t("common.edit")}
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => setRemoving(true)}
                  >
                    <Archive className="size-4" />
                    {t("drivers.archive")}
                  </Button>
                </>
              ) : (
                <Button
                  variant="outline"
                  onClick={() => {
                    restore
                      .mutateAsync(provider.id)
                      .then(() => toast.success(t("providers.restored", { name: provider.name })))
                      .catch(errorToast);
                  }}
                >
                  <RotateCcw className="size-4" />
                  {t("drivers.restore")}
                </Button>
              )}
            </div>
          ) : undefined
        }
      />

      <Tabs
        dir={i18n.dir()}
        value={tab}
        onValueChange={(value) =>
          setParams(
            (current) => {
              const next = new URLSearchParams(current);

              next.set("tab", value);

              return next;
            },
            { replace: true },
          )
        }
      >
        <TabsList aria-label={provider.name}>
          {visible.map((key) => (
            <TabsTrigger
              key={key}
              value={key}
              icon={TAB_ICON[key]}
            >
              {key === "integration" ? t("platform.tab") : t(`providers.tabs.${key}`)}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent
          value="details"
          className="pt-5"
        >
          <DescriptionList columns={2}>
            <DescriptionItem
              label={t("providers.fields.taxNumber")}
              value={provider.taxNumber}
              dir="ltr"
              emptyLabel="—"
            />
            <DescriptionItem
              label={t("providers.fields.contactName")}
              value={provider.contactName}
              emptyLabel="—"
            />
            <DescriptionItem
              label={t("providers.fields.contactPhone")}
              value={provider.contactPhone}
              dir="ltr"
              emptyLabel="—"
            />
            <DescriptionItem
              label={t("providers.fields.contactEmail")}
              value={provider.contactEmail}
              dir="ltr"
              emptyLabel="—"
            />
            <DescriptionItem
              label={t("providers.fields.receivable")}
              value={accountName(provider.receivableAccountId)}
              emptyLabel={t("providers.fields.noAccount")}
            />
            <DescriptionItem
              label={t("providers.fields.commissionAccount")}
              value={accountName(provider.commissionAccountId)}
              emptyLabel={t("providers.fields.noAccount")}
            />
            <DescriptionItem
              label={t("providers.currentTerms")}
              value={
                provider.currentTerms
                  ? t("providers.termsSummary", { cycle: t(`terms.cycle.${provider.currentTerms.cycle}`), collection: t(`terms.collection.${provider.currentTerms.collection}`) })
                  : t("providers.noTerms")
              }
            />
            <DescriptionItem
              label={t("providers.fields.notes")}
              value={provider.notes}
              emptyLabel="—"
            />
          </DescriptionList>
        </TabsContent>
        <TabsContent
          value="branches"
          className="pt-5"
        >
          <BranchesTab
            key={provider.branches.map((branch) => `${branch.branchId}${branch.storeId}${branch.isActive}`).join("|")}
            provider={provider}
            canManage={canManage && live}
          />
        </TabsContent>
        <TabsContent
          value="terms"
          className="pt-5"
        >
          <TermsTab
            providerId={provider.id}
            canManage={canManage && live}
          />
        </TabsContent>
        <TabsContent
          value="credentials"
          className="pt-5"
        >
          <CredentialsTab
            provider={provider}
            canManage={canKeys && live}
          />
        </TabsContent>
        <TabsContent
          value="commissions"
          className="pt-5"
        >
          <CommissionsTab
            provider={provider}
            canManage={canCommissions && live}
          />
        </TabsContent>
        <TabsContent
          value="fees"
          className="pt-5"
        >
          <FeesTab
            providerId={provider.id}
            canManage={canFees && live}
          />
        </TabsContent>
        <TabsContent
          value="simulator"
          className="pt-5"
        >
          <SimulatorTab provider={provider} />
        </TabsContent>
        <TabsContent
          value="priceLists"
          className="pt-5"
        >
          <PriceListsTab
            provider={provider}
            canManage={canPriceLists && live}
          />
        </TabsContent>
        <TabsContent
          value="matching"
          className="pt-5"
        >
          <MatchingTab
            provider={provider}
            canManage={canMatching && live}
          />
        </TabsContent>
        <TabsContent
          value="integration"
          className="pt-5"
        >
          <IntegrationTab
            provider={provider}
            live={live}
          />
        </TabsContent>
      </Tabs>

      {editing && (
        <ProviderFormSheet
          provider={provider}
          onOpenChange={setEditing}
        />
      )}

      {removing && (
        <ConfirmDialog
          open
          onOpenChange={setRemoving}
          title={t("providers.removeTitle", { name: provider.name })}
          description={t("providers.removeDescription")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("drivers.archive")}
          confirmLoadingLabel={t("common.saving")}
          onConfirm={async () => {
            const result = await remove.mutateAsync(provider.id);

            toast.success(result.deleted ? t("providers.deleted", { name: provider.name }) : t("providers.archived", { name: provider.name }));

            if (result.deleted) {
              navigate("/delivery/providers");
            }
          }}
          onConfirmError={errorToast}
        />
      )}
    </section>
  );
}
