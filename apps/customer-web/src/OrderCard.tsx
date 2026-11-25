import {
  CircleCheck,
  CircleX,
} from "lucide-react";

import {
  useGuestText,
} from "./guest-text";

import {
  ReadyPanel,
  StageBar,
} from "./OrderProgress";

import type {
  ProgressStage,
} from "./order-progress-logic";

import type {
  ItemStatus,
} from "./table-pager-logic";

export type OrderCardTone = "active" | "done" | "stopped";

export interface OrderCardItem {
  name: string;
  quantity: number;
  status: ItemStatus;
  notes: string | null;
}

const ITEM_CHIP: Record<ItemStatus, string> = {
  waiting: "bg-(--mr-surface) text-(--mr-muted) ring-1 ring-(--mr-border)",
  cooking: "bg-(--mr-primary-soft) text-(--mr-primary-text)",
  ready: "bg-success/15 text-success",
  served: "bg-(--mr-surface) text-(--mr-muted)",
  cancelled: "bg-danger/10 text-danger",
};

/*
 * ==========================================
 * ONE ORDER'S CARD — THE PAGER'S LOOK
 * ==========================================
 *
 * Its number and time, the four steps, a line
 * saying where it is (the big green panel once
 * it's ready), and its items with a status chip
 * each. Shared by the table's orders and the
 * kiosk / takeaway tracker (/o/:token), so both
 * look the same.
 */
export function OrderCard({
  title,
  at,
  current,
  stopped,
  labelOf,
  ready,
  readyLine,
  line,
  tone,
  items,
}: {
  title: string;
  at: string | null | undefined;
  current: number;
  stopped: boolean;
  labelOf: (stage: ProgressStage) => string;
  ready: boolean;
  readyLine: string;
  line: string;
  tone: OrderCardTone;
  items: readonly OrderCardItem[];
}) {
  const { t, language } = useGuestText();
  const when = at ? new Date(at) : null;
  const time = when && !Number.isNaN(when.getTime()) ? when.toLocaleTimeString(language, { hour: "2-digit", minute: "2-digit" }) : null;

  return (
    <article className={`flex w-full flex-col gap-4 rounded-3xl bg-(--mr-surface) p-4 ring-1 ${ready ? "ring-2 ring-success" : "ring-(--mr-border)"}`}>
      <header className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-bold" style={{ fontFamily: "var(--mr-font-heading)" }}>{title}</h2>
        {time && <span className="text-sm text-(--mr-muted)">{t("tracker.sentAt", { time })}</span>}
      </header>

      <StageBar compact current={current} stopped={stopped} labelOf={labelOf} />

      {ready ? (
        <ReadyPanel line={readyLine} />
      ) : (
        <p
          aria-live="polite"
          className={`flex items-center justify-center gap-2 rounded-full px-4 py-2 text-center font-bold ${
            tone === "stopped" ? "bg-danger/10 text-danger" : tone === "done" ? "bg-success/15 text-success" : "bg-(--mr-primary-soft) text-(--mr-primary-text)"
          }`}
        >
          {tone === "stopped" && <CircleX aria-hidden="true" className="size-5 shrink-0" />}
          {tone === "done" && <CircleCheck aria-hidden="true" className="size-5 shrink-0" />}
          {line}
        </p>
      )}

      {items.length > 0 && (
        <ul className="flex flex-col divide-y divide-(--mr-border)" aria-label={t("tracker.itemsLabel")}>
          {items.map((item, index) => (
            <li key={`${item.name}-${index}`} className="flex items-center justify-between gap-3 py-2">
              <span className={`min-w-0 text-start ${item.status === "cancelled" ? "text-(--mr-muted) line-through" : ""}`}>
                <span className="font-semibold">
                  {item.quantity > 1 && <bdi className="tabular-nums">{item.quantity} × </bdi>}
                  {item.name}
                </span>
                {item.notes && <span className="block text-xs text-(--mr-muted)">{item.notes}</span>}
              </span>
              <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${ITEM_CHIP[item.status]}`}>{t(`tracker.item.${item.status}`)}</span>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
