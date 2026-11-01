import {
  useState,
} from "react";

import {
  ArrowDownToLine,
  ArrowUpRight,
  Ban,
  BookOpen,
  CalendarClock,
  CirclePause,
  Gauge,
  Hash,
  Info,
  Mail,
  Package,
  Pencil,
  Phone,
  ReceiptText,
  Tag,
  Timer,
  Trash2,
  Users,
} from "lucide-react";

import {
  Link,
  useNavigate,
  useParams,
} from "react-router-dom";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useCan,
} from "@onsetway/access-control";

import {
  formatDateTime,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  buttonVariants,
  DescriptionItem,
  DescriptionList,
  InfoBanner,
  StatTile,
} from "@onsetway/ui";

import {
  DetailPageTemplate,
} from "../../../templates/DetailPageTemplate";

import {
  ACC,
} from "../../accounting/accounting-permissions";

import {
  INV,
} from "../../inventory/inventory-permissions";

import {
  isolate,
} from "../../inventory/inventory-format";

import {
  MovementSheet,
} from "../../inventory/stock/components/MovementSheet";

import {
  SupplierStatusBadge,
} from "./components/SupplierStatusBadge";

import {
  supplierStatusActions,
} from "./supplier-logic";

import {
  useSupplier,
} from "./suppliers.queries";

import type {
  Supplier,
} from "./suppliers.types";

import {
  useSupplierActions,
} from "./use-supplier-actions";

import {
  useHeadOfficeCan,
} from "../../../lib/use-head-office-can";

import {
  PUR,
} from "../purchasing-permissions";

import {
  SupplierContactsTab,
} from "./extras/SupplierContactsTab";

import {
  SupplierItemsTab,
} from "./extras/SupplierItemsTab";

import {
  SupplierScoreTab,
} from "./extras/SupplierScoreTab";

/*
 * ==========================================
 * SUPPLIER — /purchasing/suppliers/:id
 * ==========================================
 *
 * GET /purchasing/suppliers/:id
 * (pur.supplier.view, v1.2 §1.3)
 *
 * Header: name, SUP number, status; Edit and
 * the status actions (head office);
 * "Record a receipt" (inv.movement.create,
 * active suppliers) opens the movement form
 * with this supplier picked.
 *
 * Blacklisted: a red banner with the reason.
 * Stopped: a grey one (can't be picked on new
 * receipts).
 *
 * Overview: contact, tax number, payment
 * terms, category, and the payables account
 * → its general ledger = the supplier's
 * statement (acc.general-ledger.view).
 */
export function SupplierDetailPage() {
  const {
    supplierId = "",
  } =
    useParams();

  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const query =
    useSupplier(
      supplierId,
    );

  const supplier =
    query.data;

  const navigate =
    useNavigate();

  const actions =
    useSupplierActions({
      includeOpen: false,
      onDeleted: () =>
        navigate(
          "/purchasing/suppliers",
        ),
    });

  const canReceive =
    useCan(INV.movementCreate);

  const canSeeScore =
    useCan(PUR.reportView);

  const [
    receiving,
    setReceiving,
  ] =
    useState(false);

  const notFound =
    query.isError &&
    (toApiError(query.error)
      .code ===
      "SUPPLIER_NOT_FOUND" ||
      toApiError(query.error)
        .status === 404);

  return (
    <>
      <DetailPageTemplate
        status={
          query.isPending
            ? "loading"
            : notFound
              ? "notFound"
              : query.isError || !supplier
                ? "error"
                : "ready"
        }
        onRetry={() => {
          void query.refetch();
        }}
        back={{
          to: "/purchasing/suppliers",
          label: t("detail.back"),
        }}
        tabsLabel={t("detail.tabsLabel")}
        header={{
          title: (
            <bdi>
              {supplier?.name ?? ""}
            </bdi>
          ),
          subtitle: supplier ? (
            <span dir="ltr">
              {supplier.code}
            </span>
          ) : undefined,
          badges: supplier ? (
            <SupplierStatusBadge
              status={supplier.status}
            />
          ) : undefined,
          actions: supplier ? (
            <div className="flex flex-wrap gap-2">
              {canReceive &&
                supplier.status ===
                  "active" && (
                  <Button
                    onClick={() =>
                      setReceiving(true)
                    }
                  >
                    <ArrowDownToLine
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("detail.receive")}
                  </Button>
                )}
              {actions.canUpdate && (
                <>
                  <Button
                    variant="outline"
                    onClick={() =>
                      actions.edit(supplier)
                    }
                  >
                    <Pencil
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("suppliers.actions.edit")}
                  </Button>
                  {supplierStatusActions(
                    supplier.status,
                  ).map(
                    (action) => (
                      <Button
                        key={action}
                        variant={
                          action === "activate"
                            ? "outline"
                            : "ghost"
                        }
                        onClick={() =>
                          actions.changeStatus(
                            supplier,
                            action,
                          )
                        }
                      >
                        {t(
                          `suppliers.statusActions.${action}.menu`,
                        )}
                      </Button>
                    ),
                  )}
                  <Button
                    variant="destructive-outline"
                    onClick={() =>
                      actions.remove(supplier)
                    }
                  >
                    <Trash2
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("suppliers.remove.button")}
                  </Button>
                </>
              )}
            </div>
          ) : undefined,
        }}
        notices={
          supplier?.status ===
          "blacklisted" ? (
            <InfoBanner
              tone="danger"
              icon={<Ban />}
              title={t(
                "detail.blacklisted.title",
              )}
              description={t(
                "detail.blacklisted.description",
                {
                  reason:
                    supplier.blacklistReason ??
                    "—",
                },
              )}
            />
          ) : supplier?.status ===
            "inactive" ? (
            <InfoBanner
              tone="neutral"
              icon={<CirclePause />}
              title={t(
                "detail.inactive.title",
              )}
              description={t(
                "detail.inactive.description",
              )}
            />
          ) : undefined
        }
        tabs={
          supplier
            ? [
                {
                  value: "overview",
                  label: t(
                    "detail.tabs.overview",
                  ),
                  icon: (
                    <Info
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  content: (
                    <Overview
                      supplier={supplier}
                    />
                  ),
                },
                {
                  value: "items",
                  label: t("detail.tabs.items"),
                  icon: (
                    <Package
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  content: (
                    <SupplierItemsTab
                      supplierId={supplier.id}
                      canUpdate={actions.canUpdate}
                    />
                  ),
                },
                {
                  value: "contacts",
                  label: t("detail.tabs.contacts"),
                  icon: (
                    <Users
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  content: (
                    <SupplierContactsTab
                      supplierId={supplier.id}
                      canUpdate={actions.canUpdate}
                    />
                  ),
                },
                {
                  value: "score",
                  label: t("detail.tabs.score"),
                  hidden: !canSeeScore,
                  icon: (
                    <Gauge
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  content: (
                    <SupplierScoreTab
                      supplierId={supplier.id}
                    />
                  ),
                },
              ]
            : []
        }
      />

      {actions.dialogs}

      {receiving &&
        supplier && (
          <MovementSheet
            onOpenChange={
              setReceiving
            }
            defaults={{
              type: "receive",
              supplierId:
                supplier.id,
            }}
          />
        )}
    </>
  );
}

function Overview({
  supplier,
}: {
  supplier: Supplier;
}) {
  const {
    t,
    i18n,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const canViewLedger =
    useHeadOfficeCan(ACC.ledgerView);

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <StatTile
          icon={<Timer />}
          label={t(
            "suppliers.fields.paymentTerms",
          )}
          value={t("suppliers.terms", {
            count:
              supplier.paymentTermsDays,
          })}
        />
        <StatTile
          icon={<BookOpen />}
          label={t(
            "suppliers.columns.account",
          )}
          value={
            supplier.payableAccountCode ? (
              <span dir="ltr">
                {supplier.payableAccountCode}
              </span>
            ) : (
              t("suppliers.accountPending")
            )
          }
        />
        <StatTile
          icon={<CalendarClock />}
          label={t("detail.since")}
          value={formatDateTime(
            supplier.createdAt,
            locale,
          )}
        />
      </div>

      {/* Statement */}
      <section className="flex flex-col gap-3 rounded-card border border-brand-primary/25 bg-brand-soft p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <ReceiptText
            aria-hidden="true"
            className="mt-0.5 size-5 shrink-0 text-brand-primary"
          />
          <div>
            <h2 className="type-body font-semibold text-fg">
              {t("detail.statement.title")}
            </h2>
            <p className="type-body-sm text-fg-secondary">
              {supplier.payableAccountId
                ? t(
                    "detail.statement.description",
                    {
                      account: isolate(
                        supplier.payableAccountName ??
                          supplier.name,
                      ),
                    },
                  )
                : t(
                    "detail.statement.pending",
                  )}
            </p>
          </div>
        </div>
        {supplier.payableAccountId &&
          canViewLedger && (
            <Link
              to={`/accounting/general-ledger?account=${supplier.payableAccountId}`}
              className={buttonVariants({
                variant: "outline",
                size: "sm",
              })}
            >
              {t("detail.statement.open")}
              <ArrowUpRight
                aria-hidden="true"
                className="size-4 rtl:-scale-x-100"
              />
            </Link>
          )}
      </section>

      <DescriptionList
        layout="rows"
        icon={<Info />}
        title={t("detail.info.title")}
        description={t(
          "detail.info.description",
        )}
      >
        <DescriptionItem
          icon={<Hash />}
          label={t("suppliers.fields.code")}
          value={
            <span dir="ltr">
              {supplier.code}
            </span>
          }
        />
        <DescriptionItem
          icon={<Phone />}
          label={t("suppliers.fields.phone")}
          value={
            supplier.phone ? (
              <span dir="ltr">
                {supplier.phone}
              </span>
            ) : (
              "—"
            )
          }
        />
        <DescriptionItem
          icon={<Mail />}
          label={t("suppliers.fields.email")}
          value={
            supplier.email ? (
              <span dir="ltr">
                {supplier.email}
              </span>
            ) : (
              "—"
            )
          }
        />
        <DescriptionItem
          icon={<ReceiptText />}
          label={t("suppliers.fields.taxNo")}
          value={
            supplier.taxNo ? (
              <span dir="ltr">
                {supplier.taxNo}
              </span>
            ) : (
              "—"
            )
          }
        />
        <DescriptionItem
          icon={<Tag />}
          label={t("suppliers.fields.category")}
          value={
            supplier.category ??
            "—"
          }
        />
      </DescriptionList>
    </div>
  );
}
