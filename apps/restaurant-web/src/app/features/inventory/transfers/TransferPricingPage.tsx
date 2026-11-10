import {
  useState,
} from "react";

import {
  BadgePercent,
  Coins,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  IconButton,
  PageHeader,
  Skeleton,
  buttonVariants,
  toast,
} from "@onsetway/ui";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  TRF,
} from "../inventory-permissions";

import {
  useInventoryLookups,
} from "../use-inventory-lookups";

import {
  SettingsCard,
} from "../components/SettingsCard";

import {
  BackToTransfers,
} from "./components/BackToTransfers";

import {
  PricingPolicySheet,
} from "./components/PricingPolicySheet";

import {
  TransferRoute,
} from "./components/transfer-badges";

import {
  useDeletePricingPolicy,
  usePricingPolicies,
} from "./transfer-admin.queries";

import type {
  PricingPolicy,
} from "./transfer-admin.types";

/*
 * ==========================================
 * TRANSFER PRICING — /inventory/transfers/pricing
 * ==========================================
 *
 * GET    /transfers/pricing-policy        trf.pricing_policy.view
 * PUT    /transfers/pricing-policy        trf.pricing_policy.configure
 * DELETE /transfers/pricing-policy/:id    trf.pricing_policy.configure
 *
 * One general policy (none = actual cost)
 * + exceptions per pair of branches. A link
 * to the Due-To / Due-From ledger.
 */
export function TransferPricingPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const {
    t: tCommon,
  } =
    useTranslation(
      "common",
    );

  const showError =
    useErrorToast();

  const lookups =
    useInventoryLookups({
      withItems: false,
      withUnits: false,
    });

  const canConfigure =
    useCan(TRF.pricingConfigure);

  const canLedger =
    useCan(TRF.intercompanyView);

  const query =
    usePricingPolicies();

  const remove =
    useDeletePricingPolicy();

  const [
    editing,
    setEditing,
  ] =
    useState<{ policy: PricingPolicy | null; pair: boolean } | null>(null);

  const [
    deleting,
    setDeleting,
  ] =
    useState<PricingPolicy | null>(null);

  const policies =
    query.data ?? [];

  const general =
    policies.find(
      (policy) =>
        policy.isGeneral,
    ) ?? null;

  const pairs =
    policies.filter(
      (policy) =>
        !policy.isGeneral,
    );

  const describe =
    (policy: PricingPolicy | null) =>
      !policy || policy.method === "actual_cost"
        ? t("transferPricing.methods.actual_cost.title")
        : t("transferPricing.markupValue", {
            percent: Number(policy.markupPercent ?? 0),
          });

  return (
    <div className="space-y-5">
      <BackToTransfers />

      <PageHeader
        title={t("transferPricing.title")}
        description={t(
          "transferPricing.description",
        )}
        actions={
          canLedger ? (
            <Link
              to="/inventory/transfers/intercompany"
              className={buttonVariants({
                variant: "outline",
              })}
            >
              <Coins
                aria-hidden="true"
                className="size-4"
              />
              {t("intercompany.title")}
            </Link>
          ) : undefined
        }
      />

      {query.isPending ? (
        <div className="space-y-3">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : query.isError ? (
        <div className="rounded-card border border-border bg-surface py-10">
          <ErrorState
            title={tCommon("composite.errorTitle")}
            retryLabel={tCommon("composite.retry")}
            onRetry={() => {
              void query.refetch();
            }}
          />
        </div>
      ) : (
        <>
          <SettingsCard
            icon={<BadgePercent />}
            title={t("transferPricing.general")}
            description={
              general
                ? describe(general)
                : t("transferPricing.noGeneral")
            }
            action={
              canConfigure ? (
                <div className="flex shrink-0 gap-1">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setEditing({
                        policy: general,
                        pair: false,
                      })
                    }
                  >
                    <Pencil
                      aria-hidden="true"
                      className="size-4"
                    />
                    {general
                      ? t("transferPricing.edit")
                      : t("transferPricing.set")}
                  </Button>
                  {general && (
                    <IconButton
                      variant="ghost"
                      size="sm"
                      icon={<Trash2 />}
                      aria-label={t(
                        "transferPricing.removeGeneral",
                      )}
                      onClick={() =>
                        setDeleting(general)
                      }
                    />
                  )}
                </div>
              ) : undefined
            }
          />

          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="type-body font-semibold text-fg">
                  {t("transferPricing.pairs")}
                </h2>
                <p className="type-body-sm text-fg-secondary">
                  {t("transferPricing.pairsHint")}
                </p>
              </div>
              {canConfigure && (
                <Button
                  size="sm"
                  onClick={() =>
                    setEditing({
                      policy: null,
                      pair: true,
                    })
                  }
                >
                  <Plus
                    aria-hidden="true"
                    className="size-4"
                  />
                  {t("transferPricing.addPair")}
                </Button>
              )}
            </div>

            {pairs.length === 0 ? (
              <div className="rounded-card border border-border bg-surface py-8">
                <EmptyState
                  icon={
                    <BadgePercent
                      aria-hidden="true"
                      className="size-6"
                    />
                  }
                  title={t("transferPricing.emptyPairs.title")}
                  description={t(
                    "transferPricing.emptyPairs.description",
                  )}
                />
              </div>
            ) : (
              <ul className="grid gap-3 lg:grid-cols-2">
                {pairs.map(
                  (policy) => (
                    <li
                      key={policy.id}
                      className="flex items-start justify-between gap-3 rounded-card border border-border bg-surface p-4 shadow-xs dark:shadow-none"
                    >
                      <div className="min-w-0 space-y-1">
                        <TransferRoute
                          from={lookups.branchName(policy.sourceBranchId)}
                          to={lookups.branchName(policy.destinationBranchId)}
                          className="type-body-sm font-semibold text-fg"
                        />
                        <p className="type-caption text-fg-secondary">
                          {describe(policy)}
                        </p>
                      </div>
                      {canConfigure && (
                        <div className="flex shrink-0 gap-1">
                          <IconButton
                            variant="ghost"
                            size="sm"
                            icon={<Pencil />}
                            aria-label={t("transferPricing.edit")}
                            onClick={() =>
                              setEditing({
                                policy,
                                pair: true,
                              })
                            }
                          />
                          <IconButton
                            variant="ghost"
                            size="sm"
                            icon={<Trash2 />}
                            aria-label={t("transferPricing.removePair")}
                            onClick={() =>
                              setDeleting(policy)
                            }
                          />
                        </div>
                      )}
                    </li>
                  ),
                )}
              </ul>
            )}
          </section>

          <p className="type-caption text-fg-muted">
            {t("transferPricing.ledgerNote")}
          </p>
        </>
      )}

      {editing && (
        <PricingPolicySheet
          policy={editing.policy}
          pair={editing.pair}
          onOpenChange={(open) => {
            if (!open) {
              setEditing(null);
            }
          }}
        />
      )}

      {deleting && (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open) {
              setDeleting(null);
            }
          }}
          title={t("transferPricing.removeTitle")}
          description={t(
            "transferPricing.removeDescription",
          )}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("transferPricing.removeConfirm")}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await remove.mutateAsync(
              deleting.id,
            );

            toast.success(
              t("transferPricing.removed"),
            );
          }}
          onConfirmError={showError}
        />
      )}
    </div>
  );
}
