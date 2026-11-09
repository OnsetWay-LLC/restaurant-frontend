import {
  useState,
} from "react";

import {
  useQuery,
} from "@tanstack/react-query";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  InfoBanner,
  SegmentedControl,
  Select,
  Stepper,
  toast,
} from "@onsetway/ui";

import {
  formatMoney,
  formatQuantity,
} from "./money";

import type {
  OrderControls,
} from "./order-types";

import {
  createShares,
  listShares,
  previewSplitEqual,
  splitByItems,
} from "./pos-api";

import {
  usePos,
} from "./pos-context";

import {
  activeLines,
  isFrozen,
  splitParts,
} from "./pos-logic";

import type {
  OrderDetail,
} from "./pos-types";

import {
  SheetFrame,
} from "./SheetFrame";

/*
 * ==========================================
 * SPLIT THE BILL (§8, addendum §3)
 * ==========================================
 *
 * By items: each part becomes its own order
 * with its own invoice (before any payment,
 * no discounts). Equal: N shares of the same
 * order; each share is paid with its share_id
 * and the last payment issues the invoice.
 */
export function SplitSheet({ order, ctl, onClose }: { order: OrderDetail; ctl: OrderControls; onClose: () => void }) {
  const { t } = useTranslation("pos/pos");
  const [mode, setMode] = useState<"items" | "equal">(isFrozen(order) ? "equal" : "items");

  return (
    <SheetFrame title={t("split.title")} onClose={onClose} size="lg">
      <SegmentedControl aria-label={t("split.title")}
        dir={i18n.dir()}
        value={mode}
        onValueChange={(value) => setMode(value as "items" | "equal")}
        options={[
          { value: "items", label: t("split.byItems"), disabled: isFrozen(order) },
          { value: "equal", label: t("split.equal") },
        ]}
      />
      {mode === "items" ? <ByItems order={order} ctl={ctl} onClose={onClose} /> : <Equal order={order} ctl={ctl} />}
    </SheetFrame>
  );
}

function ByItems({ order, ctl, onClose }: { order: OrderDetail; ctl: OrderControls; onClose: () => void }) {
  const { t } = useTranslation("pos/pos");
  const pos = usePos();
  const [parts, setParts] = useState(2);
  const [assignment, setAssignment] = useState<Record<string, number>>({});
  const [result, setResult] = useState<OrderDetail[] | null>(null);
  const lines = activeLines(order);
  const hasDiscount = order.discounts.some((row) => row.status === "active");
  const request = splitParts(assignment, parts, (part) => t("split.partLabel", { no: part }));

  if (result) {
    return (
      <div className="space-y-3">
        <InfoBanner tone="success" title={t("split.done", { count: result.length })} />
        <ul className="space-y-2">
          {result.map((part) => (
            <li key={part.id} className="flex items-center justify-between gap-2 rounded-xl border border-border p-3">
              <span className="type-body-sm font-semibold text-fg">
                {part.split_label} · #{part.daily_no}
              </span>
              <Button
                size="sm"
                onClick={() => {
                  onClose();
                  pos.openOrder(part.id);
                }}
              >
                {t("split.openPart")}
              </Button>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {hasDiscount && <InfoBanner tone="warning" title={t("split.noDiscounts")} />}
      <div className="flex items-center justify-between gap-3">
        <span className="type-label text-fg">{t("split.parts")}</span>
        <Stepper aria-label={t("split.parts")} value={parts} onValueChange={setParts} min={2} max={20} decreaseLabel={t("common.decrease")} increaseLabel={t("common.increase")} />
      </div>
      <p className="type-caption text-fg-secondary">{t("split.itemsHint")}</p>
      <ul className="space-y-2">
        {lines.map((line) => (
          <li key={line.id} className="flex items-center justify-between gap-3 rounded-xl border border-border p-3">
            <span className="type-body-sm text-fg">
              {formatQuantity(line.quantity)} × {line.name}
            </span>
            <div className="w-36">
              <Select aria-label={t("split.partFor", { name: line.name })}
                dir={i18n.dir()}
                value={String(assignment[line.id] ?? 0)}
                onValueChange={(value) => setAssignment((current) => ({ ...current, [line.id]: Number(value) }))}
                options={[{ value: "0", label: t("split.stays") }, ...Array.from({ length: parts }, (_, index) => ({ value: String(index + 1), label: t("split.partLabel", { no: index + 1 }) }))]}
              />
            </div>
          </li>
        ))}
      </ul>
      <Button
        className="w-full rounded-xl"
        size="lg"
        disabled={!request.length || hasDiscount}
        isLoading={ctl.busy === "split"}
        onClick={() =>
          void ctl.run("split", () => splitByItems(order.id, request), {
            onResult: (reply) => {
              ctl.apply(reply.parent);
              setResult(reply.parts);
            },
          })
        }
      >
        {t("split.confirm")}
      </Button>
    </div>
  );
}

function Equal({ order, ctl }: { order: OrderDetail; ctl: OrderControls }) {
  const { t } = useTranslation("pos/pos");
  const language = i18n.language;
  const [parts, setParts] = useState(2);
  const preview = useQuery({ queryKey: ["pos", "split-preview", order.id, parts], queryFn: () => previewSplitEqual(order.id, parts) });
  const shares = useQuery({ queryKey: ["pos", "shares", order.id], queryFn: () => listShares(order.id), initialData: order.split_shares });
  const anyPaid = (shares.data ?? []).some((row) => row.status !== "open");

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <span className="type-label text-fg">{t("split.people")}</span>
        <Stepper aria-label={t("split.people")} value={parts} onValueChange={setParts} min={2} max={50} decreaseLabel={t("common.decrease")} increaseLabel={t("common.increase")} />
      </div>
      {preview.data && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {preview.data.parts.map((part) => (
            <div key={part.part_no} className="rounded-xl bg-surface-muted p-3 text-center">
              <p className="type-caption text-fg-secondary">{t("split.person", { no: part.part_no })}</p>
              <p className="type-body font-bold text-fg" dir="ltr">
                {formatMoney(part.amount, order.currency_code, language)}
              </p>
            </div>
          ))}
        </div>
      )}
      <Button
        variant="outline"
        className="w-full rounded-xl"
        disabled={anyPaid}
        isLoading={ctl.busy === "shares"}
        onClick={() =>
          void ctl.run("shares", () => createShares(order.id, parts), {
            onResult: () => {
              toast.success(t("split.sharesMade"));
              void shares.refetch();
            },
          })
        }
      >
        {(shares.data ?? []).length ? t("split.remakeShares") : t("split.makeShares")}
      </Button>
      {anyPaid && <p className="type-caption text-fg-secondary">{t("split.sharesLocked")}</p>}

      {(shares.data ?? []).length > 0 && (
        <ul className="space-y-2">
          {(shares.data ?? []).map((share) => (
            <li key={share.id} className="flex items-center justify-between gap-3 rounded-xl border border-border p-3">
              <span className="type-body-sm text-fg">{t("split.seat", { no: share.seat_no })}</span>
              <span className="type-body-sm font-semibold text-fg" dir="ltr">
                {formatMoney(share.amount, order.currency_code, language)}
              </span>
              {share.status === "open" ? (
                <Button size="sm" onClick={() => ctl.open({ kind: "pay", method: "cash", shareId: share.id, shareAmount: share.amount })}>
                  {t("split.payShare")}
                </Button>
              ) : (
                <Badge variant="success">{t("split.sharePaid")}</Badge>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
