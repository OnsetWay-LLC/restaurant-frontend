import {
  useMemo,
  useState,
} from "react";

import {
  Check,
  Layers,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  defaultSelection,
  formatMenuPrice,
  formatPriceDelta,
  groupsOf,
  mediaUrl,
  selectionProblems,
  toggleOption,
  unitPrice,
  type ComboView,
  type Selection,
} from "@onsetway/menu-renderer";

import {
  Badge,
  Button,
  EmptyState,
  InfoBanner,
  Sheet,
  SheetBody,
  SheetContent,
  SheetFooter,
} from "@onsetway/ui";

import {
  COMBO_SALE_SUPPORTED,
  comboFromPrice,
  comboUnavailableKey,
  matchCombos,
} from "./combo-logic";

/*
 * ==========================================
 * COMBOS TAB — cards + the combo builder
 * ==========================================
 *
 * Same card look as the item grid. The builder
 * picks each slot's item and that item's
 * add-ons (Menu v2.0 §2.12) and shows the
 * price; adding waits for a combo line in the
 * order API (see combo-logic.ts).
 */
export function PosCombos({ combos, currency, search }: { combos: readonly ComboView[]; currency: string; search: string }) {
  const { t } = useTranslation("pos/pos");
  const language = i18n.language;
  const [open, setOpen] = useState<ComboView | null>(null);
  const shown = useMemo(() => matchCombos(combos, search), [combos, search]);

  if (!shown.length) {
    return (
      <div className="rounded-2xl border border-border bg-surface py-10">
        <EmptyState icon={<Layers aria-hidden="true" className="size-6" />} title={t("combos.empty")} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {!COMBO_SALE_SUPPORTED && <InfoBanner tone="info" title={t("combos.notSoldYet")} description={t("combos.notSoldYetHint")} />}
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
        {shown.map((combo) => {
          const reason = comboUnavailableKey(combo);
          const image = mediaUrl(combo.imageUrl);
          const from = comboFromPrice(combo);

          return (
            <li key={combo.id}>
              <button
                type="button"
                disabled={Boolean(reason)}
                onClick={() => setOpen(combo)}
                className={`flex h-full w-full flex-col gap-3 rounded-2xl border-2 border-transparent bg-surface p-3 text-start shadow-sm transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring ${reason ? "opacity-60 grayscale" : ""}`}
              >
                <span className="relative block aspect-square w-full overflow-hidden rounded-xl bg-surface-muted">
                  {image ? <img src={image} alt="" loading="lazy" className="size-full object-cover" /> : <Layers aria-hidden="true" className="absolute inset-0 m-auto size-10 text-fg-muted" />}
                  <span className="absolute start-2 top-2 flex flex-wrap gap-1">
                    {reason ? <Badge variant="danger">{t(reason)}</Badge> : <Badge variant="info">{t("combos.badge")}</Badge>}
                    {combo.badge && !reason && <Badge variant="primary">{combo.badge}</Badge>}
                  </span>
                </span>
                <span className="line-clamp-2 min-h-10 type-body-sm font-semibold text-fg">{combo.name}</span>
                <span className="mt-auto flex items-center justify-between gap-2">
                  <span className="type-body font-bold text-brand-primary" dir="ltr">
                    {from === null ? "—" : formatMenuPrice(from, currency, language)}
                  </span>
                  <span className="type-caption text-fg-secondary">{t("combos.slotCount", { count: combo.slots.length })}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {open && <ComboSheet combo={open} currency={currency} onClose={() => setOpen(null)} />}
    </div>
  );
}

function ComboSheet({ combo, currency, onClose }: { combo: ComboView; currency: string; onClose: () => void }) {
  const { t } = useTranslation("pos/pos");
  const language = i18n.language;
  const [selection, setSelection] = useState<Selection>(() => defaultSelection(combo));
  const groups = useMemo(() => groupsOf(combo, selection), [combo, selection]);
  const problems = selectionProblems(groups, selection);
  const unit = unitPrice(combo, groups, selection);
  const image = mediaUrl(combo.imageUrl);

  return (
    <Sheet open onOpenChange={(next) => !next && onClose()}>
      <SheetContent size="md" title={combo.name} description={combo.description || undefined} closeLabel={t("common.close")}>
        <SheetBody className="space-y-5">
          {image && <img src={image} alt="" className="aspect-video w-full rounded-2xl object-cover" />}

          {combo.allergens.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {combo.allergens.map((allergen) => (
                <Badge key={allergen} variant="warning">
                  {t(`allergen.${allergen}`)}
                </Badge>
              ))}
            </div>
          )}

          {groups.map((group) => {
            const picked = selection[group.id] ?? [];
            const nested = group.id.includes("::");

            return (
              <fieldset key={group.id} className={`space-y-2 ${nested ? "rounded-xl border border-border p-3" : ""}`}>
                <legend className="flex w-full items-center justify-between gap-2 type-label text-fg">
                  <span>{group.name}</span>
                  <span className="type-caption text-fg-secondary">
                    {group.required ? t("item.required") : t("item.optional")}
                    {group.max > 1 && ` · ${t("item.upTo", { count: group.max })}`}
                  </span>
                </legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {group.options.map((option) => {
                    const on = picked.includes(option.id);

                    return (
                      <button
                        key={option.id}
                        type="button"
                        disabled={!option.available}
                        aria-pressed={on}
                        onClick={() => setSelection((current) => toggleOption(groups, current, group.id, option.id))}
                        className={`flex min-h-12 items-center justify-between gap-2 rounded-xl border-2 px-3 text-start type-body-sm transition-colors disabled:opacity-50 ${
                          on ? "border-brand-primary bg-brand-soft text-fg" : "border-border bg-surface text-fg hover:bg-surface-muted"
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          {on && <Check aria-hidden="true" className="size-4 text-brand-primary" />}
                          {option.name}
                        </span>
                        <span className="type-caption text-fg-secondary" dir="ltr">
                          {option.available ? formatPriceDelta(option.delta, currency, language) : t("menu.unavailable")}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            );
          })}

          {!COMBO_SALE_SUPPORTED && <InfoBanner tone="warning" title={t("combos.notSoldYet")} description={t("combos.notSoldYetHint")} />}
        </SheetBody>
        <SheetFooter>
          <Button size="touch" className="w-full rounded-xl" disabled={!COMBO_SALE_SUPPORTED || problems.length > 0}>
            {COMBO_SALE_SUPPORTED ? t("item.add") : t("combos.notSoldYetShort")}
            {unit !== null && (
              <span dir="ltr" className="font-bold">
                {formatMenuPrice(unit, currency, language)}
              </span>
            )}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
