import {
  useState,
} from "react";

import {
  Plus,
  Trash2,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  Combobox,
  FormField,
  IconButton,
  Input,
  SegmentedControl,
  Select,
  Sheet,
  SheetBody,
  SheetContent,
  SheetFooter,
  toast,
} from "@onsetway/ui";

import {
  FormAlertBox,
  mapServerError,
  type FormAlert,
} from "@onsetway/app-kit";

import {
  useDebouncedValue,
} from "../../../lib/use-debounced-value";

import {
  useMenuItemSearch,
} from "../../tax/tax.queries";

import {
  useCreateMapping,
} from "./catalog.queries";

import type {
  CatalogEntry,
} from "./catalog.types";

/*
 * ==========================================
 * MATCH A PLATFORM ITEM BY HAND (DLV §7)
 * ==========================================
 *
 * One of the platform's codes → one of our
 * items (one-to-one), or a meal made of
 * several items / quantities (composite:
 * "Family meal" = 4 burgers + 2 colas). A
 * match isn't edited: it's cancelled and made
 * again.
 */
type Component = { key: string; id: string; name: string; quantity: string };

let seq = 0;

const newComponent = (): Component => ({ key: `c${(seq += 1)}`, id: "", name: "", quantity: "1" });

function ComponentRow({
  component,
  index,
  composite,
  onChange,
  onRemove,
}: {
  component: Component;
  index: number;
  composite: boolean;
  onChange: (component: Component) => void;
  onRemove: (() => void) | null;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/delivery",
    );

  const [
    query,
    setQuery,
  ] =
    useState("");

  const items =
    useMenuItemSearch(useDebouncedValue(query, 300));

  return (
    <li className="flex flex-wrap items-end gap-2">
      <div className="min-w-56 flex-1">
        <Combobox
          id={`${component.key}-item`}
          value={component.id}
          selectedLabel={component.name || undefined}
          onValueChange={(id) => onChange({ ...component, id, name: (items.data ?? []).find((item) => item.id === id)?.name ?? "" })}
          onQueryChange={setQuery}
          isLoading={items.isFetching}
          loadingLabel={t("rules.searching")}
          placeholder={t("matching.sheet.pickItem", { n: index + 1 })}
          emptyLabel={t("rules.noItems")}
          options={(items.data ?? []).map((item) => ({ value: item.id, label: item.name, description: item.category_name ?? undefined }))}
        />
      </div>
      {composite && (
        <Input
          aria-label={t("matching.sheet.quantity", { n: index + 1 })}
          dir="ltr"
          inputMode="decimal"
          className="w-20"
          value={component.quantity}
          onChange={(event) => onChange({ ...component, quantity: event.target.value })}
        />
      )}
      {onRemove && (
        <IconButton
          aria-label={t("matching.sheet.removeComponent", { n: index + 1 })}
          variant="ghost"
          icon={<Trash2 />}
          onClick={onRemove}
        />
      )}
    </li>
  );
}

export function MappingSheet({
  providerId,
  branchId,
  unmapped,
  preset,
  onOpenChange,
}: {
  providerId: string;
  branchId: string;
  unmapped: CatalogEntry[];
  preset: CatalogEntry | null;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/delivery",
    );

  const create =
    useCreateMapping(providerId);

  const [
    code,
    setCode,
  ] =
    useState(preset?.code ?? "");

  const [
    type,
    setType,
  ] =
    useState<"one_to_one" | "composite">("one_to_one");

  const [
    components,
    setComponents,
  ] =
    useState<Component[]>(() => [newComponent()]);

  const [
    alert,
    setAlert,
  ] =
    useState<FormAlert | null>(null);

  const entry =
    unmapped.find((item) => item.code === code) ?? preset;

  const usable =
    components.filter((component) => component.id && Number(component.quantity.replace(",", ".")) > 0);

  const valid =
    Boolean(code) && (type === "one_to_one" ? usable.length === 1 : usable.length >= 1 && (usable.length > 1 || Number(usable[0]!.quantity) > 1));

  return (
    <Sheet
      open
      onOpenChange={onOpenChange}
    >
      <SheetContent
        size="md"
        title={t("matching.sheet.title")}
        description={t("matching.sheet.description")}
        closeLabel={t("common.close")}
      >
        <SheetBody className="space-y-4">
          {alert && <FormAlertBox alert={alert} />}
          <FormField
            id="mapping-code"
            label={t("matching.sheet.code")}
            required
          >
            <Select
              aria-label={t("matching.sheet.code")}
              dir={i18n.dir()}
              value={code}
              onValueChange={setCode}
              placeholder={t("matching.sheet.pickCode")}
              options={unmapped.map((item) => ({ value: item.code, label: `${item.code} · ${item.name}` }))}
            />
          </FormField>
          <FormField
            id="mapping-type"
            label={t("matching.sheet.type")}
            description={t(`matching.sheet.typeHint.${type}`)}
          >
            <SegmentedControl
              aria-label={t("matching.sheet.type")}
              dir={i18n.dir()}
              value={type}
              onValueChange={(value) => {
                setType(value as typeof type);

                if (value === "one_to_one") {
                  setComponents(components.slice(0, 1).map((component) => ({ ...component, quantity: "1" })));
                }
              }}
              options={[
                { value: "one_to_one", label: t("matching.type.one_to_one") },
                { value: "composite", label: t("matching.type.composite") },
              ]}
            />
          </FormField>
          <ol className="space-y-2">
            {components.map((component, index) => (
              <ComponentRow
                key={component.key}
                component={component}
                index={index}
                composite={type === "composite"}
                onChange={(next) => setComponents(components.map((entry_) => (entry_.key === component.key ? next : entry_)))}
                onRemove={components.length > 1 ? () => setComponents(components.filter((entry_) => entry_.key !== component.key)) : null}
              />
            ))}
          </ol>
          {type === "composite" && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setComponents([...components, newComponent()])}
            >
              <Plus className="size-4" />
              {t("matching.sheet.addComponent")}
            </Button>
          )}
        </SheetBody>
        <SheetFooter>
          <Button
            variant="ghost"
            onClick={() => onOpenChange(false)}
          >
            {t("common.cancel")}
          </Button>
          <Button
            disabled={!valid || create.isPending}
            onClick={() => {
              setAlert(null);
              create
                .mutateAsync({
                  ...(branchId ? { branch_id: branchId } : {}),
                  kind: "item",
                  provider_code: code,
                  provider_name: entry?.name ?? null,
                  mapping_type: type,
                  components: usable.map((component) => ({ menu_item_id: component.id, quantity: Number(component.quantity.replace(",", ".")) })),
                })
                .then(() => {
                  toast.success(t("matching.created", { code }));
                  onOpenChange(false);
                })
                .catch((error: unknown) => setAlert(mapServerError(error).alert ?? { messageKey: "server.GENERIC" }));
            }}
          >
            {create.isPending ? t("common.saving") : t("matching.sheet.save")}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
