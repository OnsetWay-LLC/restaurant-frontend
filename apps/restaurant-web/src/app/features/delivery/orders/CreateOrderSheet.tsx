import {
  useState,
} from "react";

import {
  Search,
} from "lucide-react";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  FormField,
  InfoBanner,
  Input,
  SegmentedControl,
  Select,
  toast,
} from "@onsetway/ui";

import {
  FormSheet,
  mapServerError,
  type FormAlert,
} from "@onsetway/app-kit";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  ALL_BRANCHES,
} from "../../../branch/branch.types";

import {
  shouldKeepIdempotencyKey,
  useIdempotencyKey,
} from "../../../lib/idempotency";

import {
  CREATE_FIELD_CODES,
  EMPTY_CREATE,
  createBody,
  createProblems,
  type CreateField,
  type CreateOrderValues,
} from "./orders-logic";

import {
  useCreateOrder,
  useFindCustomer,
} from "./orders.queries";

import {
  PAYMENT_MODES,
} from "./orders.types";

import type {
  CustomerHit,
} from "./orders.api";

import {
  AddressSearch,
} from "./order-ui";

/*
 * ==========================================
 * NEW DELIVERY ORDER (D1 §2 POST orders)
 * ==========================================
 *
 * One Idempotency-Key per open form (kept
 * after a network failure, renewed after a
 * real answer). The address is a customer's
 * saved one, or a searched one with its
 * point: an address that can't be placed on
 * the map is refused (422
 * MAP_ADDRESS_NOT_GEOCODABLE) and shown on
 * the address field.
 */
export function CreateOrderSheet({
  onOpenChange,
  onCreated,
}: {
  onOpenChange: (open: boolean) => void;
  onCreated?: (id: string) => void;
}) {
  const { t } = useTranslation("restaurant/delivery");
  const { t: te } = useTranslation("errors");
  const { branches, selectedBranchId } = useBranchContext();
  const idempotency = useIdempotencyKey();
  const create = useCreateOrder();
  const lookup = useFindCustomer();

  const [values, setValues] = useState<CreateOrderValues>({
    ...EMPTY_CREATE,
    branchId: selectedBranchId && selectedBranchId !== ALL_BRANCHES ? selectedBranchId : branches.length === 1 ? branches[0]!.id : "",
  });
  const [customer, setCustomer] = useState<CustomerHit | null | undefined>(undefined);
  const [mode, setMode] = useState<"saved" | "new">("new");
  const [tried, setTried] = useState(false);
  const [serverField, setServerField] = useState<{ field: CreateField; message: string; code: string } | null>(null);
  const [alert, setAlert] = useState<FormAlert | null>(null);

  const set = (patch: Partial<CreateOrderValues>) => {
    setValues((current) => ({ ...current, ...patch }));
    setServerField(null);
  };

  const problems = createProblems(values);

  const shown = (field: CreateField): string | undefined => {
    if (serverField?.field === field) return serverField.message;

    return tried && problems[field] ? t(`orders.create.errors.${problems[field]}`) : undefined;
  };

  const findCustomer = () => {
    const phone = values.recipientPhone.trim();

    if (!phone) return;

    lookup.mutate(phone, {
      onSuccess: (hit) => {
        setCustomer(hit);

        if (hit) {
          const located = hit.addresses.find((address) => address.located);

          set({ customerId: hit.id, recipientName: values.recipientName || hit.name, addressId: located?.id ?? "" });
          setMode(located ? "saved" : "new");
        } else {
          set({ customerId: "", addressId: "" });
          setMode("new");
        }
      },
      onError: () => setCustomer(null),
    });
  };

  const submit = async () => {
    setTried(true);
    setAlert(null);

    if (Object.keys(problems).length > 0) return;

    try {
      const order = await create.mutateAsync({ body: createBody(values), key: idempotency.key });

      toast.success(t("orders.create.done", { number: order.orderNo }));
      idempotency.renew();
      onOpenChange(false);
      onCreated?.(order.id);
    } catch (error) {
      if (!shouldKeepIdempotencyKey(error)) idempotency.renew();

      const code = toApiError(error).code ?? "";
      const field = CREATE_FIELD_CODES[code];
      const mapped = mapServerError(error);

      if (field) {
        setServerField({ field, code, message: te(mapped.alert?.messageKey ?? `server.${code}`) });

        if (field === "address" && mode === "saved") setMode("new");
      } else {
        setAlert(mapped.alert ?? { messageKey: "server.GENERIC" });
      }
    }
  };

  const savedOptions = (customer?.addresses ?? []).map((address) => ({
    value: address.id,
    label: `${address.label || address.line}${address.located ? "" : ` — ${t("orders.address.notLocated")}`}`,
    disabled: !address.located,
  }));

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      size="md"
      title={t("orders.create.title")}
      description={t("orders.create.description")}
      submitLabel={t("orders.create.submit")}
      isSubmitting={create.isPending}
      isDirty={values.recipientPhone !== "" || values.line1 !== "" || values.subtotal !== ""}
      alert={alert}
      onSubmit={submit}
    >
      {branches.length > 1 && (
        <FormField
          id="dlv-order-branch"
          label={t("orders.fields.branch")}
          required
          error={shown("branchId")}
        >
          <Select
            aria-label={t("orders.fields.branch")}
            dir={i18n.dir()}
            value={values.branchId}
            onValueChange={(branchId) => set({ branchId })}
            placeholder={t("orders.fields.pickBranch")}
            options={branches.map((branch) => ({ value: branch.id, label: branch.name }))}
          />
        </FormField>
      )}

      <FormField
        id="dlv-order-phone"
        label={t("orders.fields.recipientPhone")}
        description={t("orders.create.phoneHint")}
        required
        error={shown("recipientPhone")}
      >
        <Input
            id="dlv-order-phone"
            dir="ltr"
            inputMode="tel"
            autoComplete="off"
            maxLength={20}
            value={values.recipientPhone}
            onChange={(event) => {
              set({ recipientPhone: event.target.value, customerId: "", addressId: "" });
              setCustomer(undefined);
            }}
        />
      </FormField>
      <Button
            type="button"
            variant="secondary"
            onClick={findCustomer}
            disabled={!values.recipientPhone.trim() || lookup.isPending}
          >
            <Search
              aria-hidden="true"
              className="size-4"
            />
            {t("orders.create.findCustomer")}
      </Button>

      {customer === null && <p className="type-caption text-fg-muted">{t("orders.create.noCustomer")}</p>}
      {customer && <p className="type-caption text-success">{t("orders.create.customerFound", { name: customer.name })}</p>}

      <FormField
        id="dlv-order-name"
        label={t("orders.fields.recipientName")}
        required
        error={shown("recipientName")}
      >
        <Input
          id="dlv-order-name"
          autoComplete="off"
          maxLength={120}
          value={values.recipientName}
          onChange={(event) => set({ recipientName: event.target.value })}
        />
      </FormField>

      <fieldset className="space-y-3">
        <legend className="type-label text-fg">{t("orders.fields.address")}</legend>

        {customer && customer.addresses.length > 0 && (
          <SegmentedControl
            aria-label={t("orders.fields.address")}
            dir={i18n.dir()}
            value={mode}
            onValueChange={(value) => {
              setMode(value as "saved" | "new");
              set({ addressId: value === "saved" ? (customer.addresses.find((address) => address.located)?.id ?? "") : "" });
            }}
            options={[
              { value: "saved", label: t("orders.address.saved") },
              { value: "new", label: t("orders.address.other") },
            ]}
          />
        )}

        {mode === "saved" && customer ? (
          <FormField
            id="dlv-order-saved"
            label={t("orders.address.saved")}
            description={t("orders.address.savedHint")}
            required
            error={shown("address")}
          >
            <Select
              aria-label={t("orders.address.saved")}
              dir={i18n.dir()}
              value={values.addressId}
              onValueChange={(addressId) => set({ addressId })}
              placeholder={t("orders.address.pickSaved")}
              options={savedOptions}
            />
          </FormField>
        ) : (
          <>
            <AddressSearch
              id="dlv-order-address"
              picked={values.lat && values.lng ? { line1: values.line1, area: values.area, lat: Number(values.lat), lng: Number(values.lng) } : null}
              onPick={(location) => set({ line1: location.line1, area: location.area, lat: String(location.lat), lng: String(location.lng), addressId: "" })}
              error={shown("address")}
            />
            {values.lat && (
              <FormField
                id="dlv-order-line1"
                label={t("orders.address.line1")}
                description={t("orders.address.line1Hint")}
              >
                <Input
                  id="dlv-order-line1"
                  autoComplete="off"
                  maxLength={200}
                  value={values.line1}
                  onChange={(event) => set({ line1: event.target.value })}
                />
              </FormField>
            )}
          </>
        )}

        {serverField?.code === "MAP_ADDRESS_NOT_GEOCODABLE" && (
          <InfoBanner
            tone="danger"
            title={t("orders.address.notGeocodable")}
            description={t("orders.address.notGeocodableHint")}
          />
        )}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="dlv-order-subtotal"
          label={t("orders.fields.subtotal")}
          required
          error={shown("subtotal")}
        >
          <Input
            id="dlv-order-subtotal"
            dir="ltr"
            inputMode="decimal"
            autoComplete="off"
            value={values.subtotal}
            onChange={(event) => set({ subtotal: event.target.value })}
          />
        </FormField>
        <FormField
          id="dlv-order-discount"
          label={t("orders.fields.discount")}
          error={shown("discount")}
        >
          <Input
            id="dlv-order-discount"
            dir="ltr"
            inputMode="decimal"
            autoComplete="off"
            value={values.discount}
            onChange={(event) => set({ discount: event.target.value })}
          />
        </FormField>
      </div>

      <FormField
        id="dlv-order-payment"
        label={t("orders.fields.paymentMode")}
      >
        <Select
          aria-label={t("orders.fields.paymentMode")}
          dir={i18n.dir()}
          value={values.paymentMode}
          onValueChange={(paymentMode) => set({ paymentMode })}
          options={PAYMENT_MODES.map((value) => ({ value, label: t(`orders.payment.${value}`) }))}
        />
      </FormField>
    </FormSheet>
  );
}
