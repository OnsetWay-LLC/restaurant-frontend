import {
  useMemo,
  useState,
} from "react";

import {
  Check,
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
  type ItemView,
  type Selection,
} from "@onsetway/menu-renderer";

import {
  Badge,
  Button,
  FormField,
  InfoBanner,
  Input,
  SegmentedControl,
  Select,
  Sheet,
  SheetBody,
  SheetContent,
  SheetFooter,
  Stepper,
  Textarea,
} from "@onsetway/ui";

import {
  parseAmount,
} from "./money";

import {
  appendNote,
  type Disposition,
} from "./pos-logic";

import {
  QuickNoteChips,
} from "./QuickNotes";

/*
 * ==========================================
 * ITEM — add-ons, quantity, notes
 * ==========================================
 *
 * The groups' min/max decide when "Add" is
 * ready (same rules as the guest menu). The
 * server re-checks the menu and the price
 * (§4.5: no price sent except open price).
 */
export interface ItemExtra {
  notes?: string;
  course?: number;
  reason?: string;
  disposition?: Disposition;

  /*
   * Open price, in thousandths.
   */
  openPrice?: bigint | null;
}

/*
 * "edit": change the options of a line already
 * on the order (W2 §1). "swap": put this item
 * in place of a line (W2 §2). Both may ask for
 * a reason (sent line); a swap of a sent line
 * also asks where the old food goes.
 */
export interface ItemSheetMode {
  kind: "add" | "edit" | "swap";
  initial?: Selection;
  quantity?: number;
  needsReason?: boolean;
  dispositions?: Disposition[];
  defaultDisposition?: Disposition;
  busy?: boolean;
  notice?: string;
}

export function ItemSheet({
  item,
  currency,
  onClose,
  onAdd,
  mode = { kind: "add" },
}: {
  item: ItemView;
  currency: string;
  onClose: () => void;
  onAdd: (selection: Selection, quantity: number, extra: ItemExtra) => void;
  mode?: ItemSheetMode;
}) {
  const { t } = useTranslation("pos/pos");
  const language = i18n.language;
  const [selection, setSelection] = useState<Selection>(() => mode.initial ?? defaultSelection(item));
  const [quantity, setQuantity] = useState(mode.quantity ?? 1);
  const [notes, setNotes] = useState("");
  const [course, setCourse] = useState("1");
  const [openPrice, setOpenPrice] = useState("");
  const [reason, setReason] = useState("");
  const [disposition, setDisposition] = useState<Disposition>(mode.defaultDisposition ?? mode.dispositions?.[0] ?? "returned");
  const adding = mode.kind === "add";
  const reasonOk = !mode.needsReason || reason.trim().length >= 3;

  const groups = useMemo(() => groupsOf(item, selection), [item, selection]);
  const problems = selectionProblems(groups, selection);
  const priceMilli = item.isOpenPrice ? parseAmount(openPrice) : null;
  const tooLow = priceMilli !== null && item.minAmount !== null && priceMilli * 10n < item.minAmount;
  const tooHigh = priceMilli !== null && item.maxAmount !== null && priceMilli * 10n > item.maxAmount;
  const priceOk = !item.isOpenPrice || mode.kind === "edit" || (priceMilli !== null && priceMilli >= 0n && !tooLow && !tooHigh);
  const unit = item.isOpenPrice ? (priceMilli === null ? null : priceMilli * 10n) : unitPrice(item, groups, selection);
  const image = mediaUrl(item.imageUrl);

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent size="md" title={item.name} description={item.description || undefined} closeLabel={t("common.close")}>
        <SheetBody className="space-y-5">
          {mode.notice && <InfoBanner tone="info" title={mode.notice} />}
          {image && <img src={image} alt="" className="aspect-video w-full rounded-2xl object-cover" />}

          {item.allergens.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {item.allergens.map((allergen) => (
                <Badge key={allergen} variant="warning">
                  {t(`allergen.${allergen}`)}
                </Badge>
              ))}
            </div>
          )}

          {item.isOpenPrice && mode.kind !== "edit" && (
            <FormField
              id="open-price"
              label={t("item.openPrice")}
              required
              error={tooLow || tooHigh ? t("item.openPriceRange", { min: formatMenuPrice(item.minAmount, currency, language), max: formatMenuPrice(item.maxAmount, currency, language) }) : undefined}
            >
              <Input inputMode="decimal" dir="ltr" value={openPrice} onChange={(event) => setOpenPrice(event.target.value)} className="h-12 text-lg" />
            </FormField>
          )}

          {groups.map((group) => {
            const picked = selection[group.id] ?? [];

            return (
              <fieldset key={group.id} className="space-y-2">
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
                          {formatPriceDelta(option.delta, currency, language)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            );
          })}

          {mode.kind !== "edit" && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <p className="type-label text-fg">{t("item.quantity")}</p>
                <Stepper aria-label={t("item.quantity")} value={quantity} onValueChange={setQuantity} min={1} max={99} decreaseLabel={t("common.decrease")} increaseLabel={t("common.increase")} />
              </div>
              {adding && (
                <FormField id="item-course" label={t("item.course")}>
                  <Select aria-label={t("item.course")} dir={i18n.dir()} value={course} onValueChange={setCourse} options={Array.from({ length: 9 }, (_, index) => ({ value: String(index + 1), label: t("item.courseNo", { no: index + 1 }) }))} />
                </FormField>
              )}
            </div>
          )}

          {adding && (
            <div className="space-y-2">
              <FormField id="item-notes" label={t("item.notes")}>
                <Input maxLength={300} value={notes} placeholder={t("item.notesHint")} onChange={(event) => setNotes(event.target.value)} />
              </FormField>
              <QuickNoteChips value={notes} onPick={(note) => setNotes((current) => appendNote(current, note))} />
            </div>
          )}

          {mode.dispositions && mode.dispositions.length > 0 && (
            <div className="space-y-2">
              <p className="type-label text-fg">{t("disposition.label")}</p>
              <SegmentedControl
                aria-label={t("disposition.label")}
                dir={i18n.dir()}
                value={disposition}
                onValueChange={(next) => setDisposition(next as Disposition)}
                options={mode.dispositions.map((value) => ({ value, label: t(`disposition.${value}`) }))}
              />
              <p className="type-caption text-fg-secondary">{t(`disposition.${disposition}Hint`)}</p>
            </div>
          )}

          {mode.needsReason && (
            <FormField id="item-reason" label={t("change.reason")} description={t("change.reasonHint")} required>
              <Textarea maxLength={300} rows={2} value={reason} onChange={(event) => setReason(event.target.value)} />
            </FormField>
          )}
        </SheetBody>
        <SheetFooter>
          <Button
            size="touch"
            className="w-full rounded-xl"
            isLoading={mode.busy}
            disabled={problems.length > 0 || !priceOk || !reasonOk}
            onClick={() =>
              onAdd(selection, quantity, {
                notes: adding ? notes.trim() || undefined : undefined,
                course: adding ? Number(course) : undefined,
                openPrice: priceMilli,
                reason: mode.needsReason ? reason.trim() : undefined,
                disposition: mode.dispositions?.length ? disposition : undefined,
              })
            }
          >
            {mode.kind === "edit" ? t("change.saveOptions") : mode.kind === "swap" ? t("swap.confirm") : t("item.add")}
            {unit !== null && mode.kind !== "edit" && (
              <span dir="ltr" className="font-bold">
                {formatMenuPrice(unit * BigInt(quantity), currency, language)}
              </span>
            )}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
