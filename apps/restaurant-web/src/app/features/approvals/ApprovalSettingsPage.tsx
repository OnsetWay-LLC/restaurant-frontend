import {
  useState,
} from "react";

import type {
  ReactNode,
} from "react";

import {
  ArrowLeftRight,
  ClipboardList,
  FileStack,
  Pencil,
  Plus,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";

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
  ErrorState,
  PageHeader,
  Select,
  Skeleton,
  toast,
} from "@onsetway/ui";

import {
  mapServerError,
} from "../../lib/server-errors";

import {
  useVoucherTypeLabel,
} from "../inventory/vouchers/use-voucher-type-label";

import {
  useVoucherTypes,
} from "../inventory/vouchers/vouchers.queries";

import {
  APR,
} from "./approvals-permissions";

import {
  useDeletePolicy,
  usePolicies,
} from "./approvals.queries";

import type {
  ApprovalDocumentType,
  ApprovalPolicy,
} from "./approvals.types";

import {
  PolicySheet,
} from "./components/PolicySheet";

import {
  useRoleName,
} from "./components/use-role-name";

/*
 * ==========================================
 * APPROVAL SETTINGS — /settings/approvals
 * ==========================================
 *
 * APR v1.0 §2. For each kind of document —
 * stock-in / stock-out vouchers (with an own
 * setting per voucher type if wanted),
 * transfers, stock counts — what must happen
 * before it takes effect:
 *
 *   no setting     the old way (the module's
 *                  permission decides)
 *   no approval    takes effect at once
 *   levels         1–5 levels, in order
 *
 * Read: apr.policy.view (owner, general
 * manager, auditor). Change / remove:
 * apr.policy.configure (owner).
 */
const DOCUMENT_ICON: Record<ApprovalDocumentType, ReactNode> = {
  inv_voucher: <FileStack />,
  trf_transfer: <ArrowLeftRight />,
  inv_stock_count: <ClipboardList />,
  pur_request: <ClipboardList />,
  pur_order: <FileStack />,
  pur_invoice: <FileStack />,
};

type Editing = {
  documentType: ApprovalDocumentType;
  voucherTypeId: string | null;
  title: string;
  policy: ApprovalPolicy | null;
};

function Summary({
  policy,
}: {
  policy: ApprovalPolicy | null;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/approvals",
    );

  const roleName =
    useRoleName();

  if (!policy) {
    return (
      <div className="space-y-1">
        <Badge variant="neutral">{t("settings.state.permission")}</Badge>
        <p className="type-caption text-fg-muted">{t("settings.state.permissionHint")}</p>
      </div>
    );
  }

  if (!policy.requiresApproval) {
    return (
      <div className="space-y-1">
        <Badge variant="info">{t("settings.state.none")}</Badge>
        <p className="type-caption text-fg-muted">{t("settings.state.noneHint")}</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <Badge variant="success">{t("settings.state.levels", { count: policy.levels.length })}</Badge>
      <ol className="flex flex-wrap items-center gap-1.5 type-caption">
        {policy.levels.map((level, index) => {
          const who = [...level.roleCodes.map(roleName), ...level.users.map((user) => user.name)];

          return (
            <li
              key={`${index}-${level.name}`}
              className="flex items-center gap-1.5"
            >
              {index > 0 && (
                <span
                  aria-hidden="true"
                  className="text-fg-muted"
                >
                  {i18n.dir() === "rtl" ? "←" : "→"}
                </span>
              )}
              <span className="rounded-full border border-border bg-surface px-2.5 py-1">
                <span className="font-semibold text-fg">
                  {index + 1}. {level.name}
                </span>
                {(level.minAmount || level.maxAmount) && (
                  <span className="text-fg-muted">
                    {" · "}
                    {level.minAmount && level.maxAmount
                      ? t("settings.rangeBetween", { from: level.minAmount, to: level.maxAmount })
                      : level.minAmount
                        ? t("settings.rangeFrom", { from: level.minAmount })
                        : t("settings.rangeBelow", { to: level.maxAmount })}
                  </span>
                )}
                {who.length > 0 && <span className="text-fg-muted"> · {who.join("، ")}</span>}
              </span>
            </li>
          );
        })}
      </ol>
      {policy.notes && <p className="type-caption text-fg-secondary">{policy.notes}</p>}
    </div>
  );
}

function PolicyRow({
  title,
  hint,
  icon,
  policy,
  canConfigure,
  onEdit,
  onRemove,
}: {
  title: string;
  hint?: string;
  icon: ReactNode;
  policy: ApprovalPolicy | null;
  canConfigure: boolean;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/approvals",
    );

  return (
    <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start">
      <span
        aria-hidden="true"
        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-primary [&>svg]:size-5"
      >
        {icon}
      </span>
      <div className="min-w-0 flex-1 space-y-2">
        <div>
          <h3 className="type-label font-semibold text-fg">{title}</h3>
          {hint && <p className="type-caption text-fg-muted">{hint}</p>}
        </div>
        <Summary policy={policy} />
      </div>
      {canConfigure && (
        <div className="flex shrink-0 flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={onEdit}
          >
            <Pencil
              aria-hidden="true"
              className="size-4"
            />
            {policy ? t("settings.edit") : t("settings.set")}
          </Button>
          {policy && (
            <Button
              size="sm"
              variant="ghost"
              onClick={onRemove}
            >
              <RotateCcw
                aria-hidden="true"
                className="size-4"
              />
              {t("settings.remove")}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

export function ApprovalSettingsPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/approvals",
    );

  const {
    t: tErrors,
  } =
    useTranslation(
      "errors",
    );

  const canConfigure =
    useCan(APR.policyConfigure);

  const policies =
    usePolicies();

  const types =
    useVoucherTypes();

  const typeLabel =
    useVoucherTypeLabel();

  const remove =
    useDeletePolicy();

  const [
    editing,
    setEditing,
  ] =
    useState<Editing | null>(null);

  const [
    removing,
    setRemoving,
  ] =
    useState<{ policy: ApprovalPolicy; title: string } | null>(null);

  const [
    newType,
    setNewType,
  ] =
    useState("");

  const all =
    policies.data ?? [];

  const general =
    (documentType: ApprovalDocumentType) =>
      all.find((policy) => policy.documentType === documentType && policy.voucherTypeId === null) ?? null;

  const typeOverrides =
    all.filter((policy) => policy.documentType === "inv_voucher" && policy.voucherTypeId);

  const typeName =
    (id: string) => {
      const type = (types.data ?? []).find((entry) => entry.id === id);

      return type ? typeLabel(type) : "—";
    };

  const freeTypes =
    (types.data ?? []).filter((type) => !typeOverrides.some((policy) => policy.voucherTypeId === type.id));

  const edit =
    (documentType: ApprovalDocumentType, voucherTypeId: string | null, title: string, policy: ApprovalPolicy | null) =>
      setEditing({ documentType, voucherTypeId, title, policy });

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("settings.title")}
        description={t("settings.description")}
      />

      {policies.isPending ? (
        <Skeleton className="h-72 w-full" />
      ) : policies.isError ? (
        <ErrorState
          title={t("settings.error")}
          onRetry={() => {
            void policies.refetch();
          }}
          retryLabel={t("settings.retry")}
        />
      ) : (
        <div className="space-y-4">
          <div className="divide-y divide-border rounded-card border border-border bg-surface">
            <PolicyRow
              title={t("documents.inv_voucher")}
              hint={t("settings.voucherHint")}
              icon={DOCUMENT_ICON.inv_voucher}
              policy={general("inv_voucher")}
              canConfigure={canConfigure}
              onEdit={() => edit("inv_voucher", null, t("documents.inv_voucher"), general("inv_voucher"))}
              onRemove={() => setRemoving({ policy: general("inv_voucher")!, title: t("documents.inv_voucher") })}
            />

            {typeOverrides.map((policy) => {
              const title = t("settings.forType", { type: typeName(policy.voucherTypeId!) });

              return (
                <div
                  key={policy.id}
                  className="bg-surface-muted/30 ps-6"
                >
                  <PolicyRow
                    title={title}
                    icon={<FileStack />}
                    policy={policy}
                    canConfigure={canConfigure}
                    onEdit={() => edit("inv_voucher", policy.voucherTypeId, title, policy)}
                    onRemove={() => setRemoving({ policy, title })}
                  />
                </div>
              );
            })}

            {canConfigure && freeTypes.length > 0 && (
              <div className="flex flex-col gap-2 bg-surface-muted/30 p-4 ps-6 sm:flex-row sm:items-end">
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="type-label font-medium text-fg">{t("settings.addTypeTitle")}</p>
                  <p className="type-caption text-fg-muted">{t("settings.addTypeHint")}</p>
                  <Select
                    aria-label={t("settings.addTypeTitle")}
                    dir={i18n.dir()}
                    value={newType}
                    onValueChange={setNewType}
                    placeholder={t("settings.pickType")}
                    options={freeTypes.map((type) => ({ value: type.id, label: `${typeLabel(type)} · ${t(`direction.${type.direction}`)}` }))}
                  />
                </div>
                <Button
                  variant="outline"
                  disabled={!newType}
                  onClick={() => {
                    edit("inv_voucher", newType, t("settings.forType", { type: typeName(newType) }), null);
                    setNewType("");
                  }}
                >
                  <Plus
                    aria-hidden="true"
                    className="size-4"
                  />
                  {t("settings.addType")}
                </Button>
              </div>
            )}
          </div>

          {(["trf_transfer", "inv_stock_count", "pur_request", "pur_order", "pur_invoice"] as const).map((documentType) => (
            <div
              key={documentType}
              className="rounded-card border border-border bg-surface"
            >
              <PolicyRow
                title={t(`documents.${documentType}`)}
                hint={t(`settings.hint.${documentType}`)}
                icon={DOCUMENT_ICON[documentType]}
                policy={general(documentType)}
                canConfigure={canConfigure}
                onEdit={() => edit(documentType, null, t(`documents.${documentType}`), general(documentType))}
                onRemove={() => setRemoving({ policy: general(documentType)!, title: t(`documents.${documentType}`) })}
              />
            </div>
          ))}

          <p className="flex items-start gap-1.5 type-caption text-fg-muted">
            <ShieldCheck
              aria-hidden="true"
              className="mt-0.5 size-3.5 shrink-0"
            />
            {t("settings.signingNote")}
          </p>
        </div>
      )}

      <PolicySheet
        open={editing !== null}
        onOpenChange={(open) => {
          if (!open) {
            setEditing(null);
          }
        }}
        documentType={editing?.documentType ?? "inv_voucher"}
        voucherTypeId={editing?.voucherTypeId ?? null}
        title={editing?.title ?? ""}
        policy={editing?.policy ?? null}
      />

      {removing && (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open) {
              setRemoving(null);
            }
          }}
          title={t("settings.removeTitle", { name: removing.title })}
          description={t("settings.removeDescription")}
          cancelLabel={t("decide.cancel")}
          confirmLabel={t("settings.remove")}
          confirmLoadingLabel={t("decide.saving")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await remove.mutateAsync(removing.policy.id);
            toast.success(t("settings.removed", { name: removing.title }));
          }}
          onConfirmError={(error) => {
            const mapped = mapServerError(error);

            toast.error(tErrors(mapped.alert?.messageKey ?? "server.GENERIC", mapped.alert?.values));
          }}
        />
      )}
    </section>
  );
}
