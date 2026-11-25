import type {
  ReactNode,
} from "react";

import {
  BellRing,
  FlaskConical,
  Info,
} from "lucide-react";

import {
  MenuThemeRoot,
  type MenuBranding,
} from "@onsetway/menu-renderer";

import {
  useGuestText,
} from "./guest-text";

import {
  AlertMe,
} from "./OrderProgress";

import {
  OrderCard,
} from "./OrderCard";

import {
  stageLabelKey,
} from "./order-progress-logic";

import {
  batchItems,
  batchStage,
  batchStageIndex,
  isStopped,
  stageBadgeKey,
  stageLineKey,
  type BatchStage,
  type TableBatch,
} from "./table-pager-logic";

/*
 * ==========================================
 * THE TABLE PAGER — WHERE EACH ORDER IS
 * ==========================================
 *
 * A card per order this table sent (newest
 * first): its number and time, the four steps,
 * a line saying where it is, and its items with
 * a small status chip each. The ring itself
 * (buzz + sound + overlay) lives in the table
 * page, so it works on any screen.
 */
export function TableOrders({
  batches,
  tracksKitchen,
  demo,
  children,
}: {
  batches: readonly TableBatch[];
  tracksKitchen: boolean;
  demo: boolean;
  children?: ReactNode;
}) {
  const { t } = useGuestText();
  const waiting = batches.some((batch) => {
    const stage = batchStage(batch);

    return stage !== "served" && !isStopped(stage);
  });

  return (
    <section className="flex w-full flex-col items-center gap-4" aria-label={t("tracker.batchesLabel")}>
      {demo && <DemoBadge />}

      {waiting && <AlertMe />}

      {!tracksKitchen && (
        <p className="flex items-start gap-2 text-start text-xs text-(--mr-muted)">
          <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {t("tracker.notConnected")}
        </p>
      )}

      <ul className="flex w-full flex-col gap-3">
        {batches.map((batch) => (
          <li key={batch.id}>
            <BatchCard batch={batch} />
          </li>
        ))}
      </ul>

      {children}
    </section>
  );
}

function BatchCard({
  batch,
}: {
  batch: TableBatch;
}) {
  const { t } = useGuestText();
  const stage = batchStage(batch);
  const stopped = isStopped(stage);

  return (
    <OrderCard
      title={batch.order_no ? t("tracker.batchTitle", { number: batch.order_no }) : t("tracker.yourOrder")}
      at={batch.submitted_at}
      current={batchStageIndex(stage)}
      stopped={stopped}
      labelOf={(step) => t(stageLabelKey(step, "sent"))}
      ready={stage === "ready"}
      readyLine={t("tracker.line.ready")}
      line={t(stageLineKey(stage, batch.reject_reason), { reason: batch.reject_reason?.trim() ?? "" })}
      tone={stopped ? "stopped" : stage === "served" ? "done" : "active"}
      items={batchItems(batch)}
    />
  );
}

/*
 * The latest order's stage on «follow my
 * order» (e.g. "In the kitchen", "Ready ✓").
 */
export function StageBadge({
  stage,
}: {
  stage: BatchStage;
}) {
  const { t } = useGuestText();
  const tone = stage === "ready" || stage === "served" ? "bg-success/15 text-success" : isStopped(stage) ? "bg-danger/10 text-danger" : "bg-(--mr-primary-soft) text-(--mr-primary-text)";

  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${tone}`}>{t(stageBadgeKey(stage))}</span>;
}

export function DemoBadge() {
  const { t } = useGuestText();

  return (
    <p role="note" className="flex w-full items-start gap-2 rounded-2xl bg-(--mr-primary-soft) p-3 text-start text-sm text-(--mr-primary-text)">
      <FlaskConical aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
      <span>
        <span className="block font-bold">{t("tracker.demo.badge")}</span>
        {t("tracker.demo.hint")}
      </span>
    </p>
  );
}

/*
 * "Your order is ready" over the page (home or
 * menu screen): show the order, or close.
 */
export function ReadyToast({
  branding,
  orderNo,
  onView,
  onDismiss,
}: {
  branding: MenuBranding;
  orderNo: string | null;
  onView: () => void;
  onDismiss: () => void;
}) {
  const { t, language, dir } = useGuestText();

  return (
    <MenuThemeRoot
      branding={branding}
      medium="digital"
      language={language}
      dir={dir}
      className="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-md flex-col items-center gap-3 rounded-3xl p-5 text-center shadow-2xl ring-2 ring-success"
    >
      <div role="alert" className="flex flex-col items-center gap-1">
        <BellRing aria-hidden="true" className="size-12 animate-bounce text-success" />
        <p className="text-2xl font-bold text-success" style={{ fontFamily: "var(--mr-font-heading)" }}>
          {orderNo ? t("tracker.batchReady", { number: orderNo }) : t("tracker.readyTitle")}
        </p>
        <p className="font-semibold">{t("tracker.line.ready")}</p>
      </div>
      <div className="flex w-full gap-2">
        <button type="button" onClick={onView} className="h-12 flex-1 rounded-full bg-success font-bold text-(--mr-bg) shadow-md active:scale-[0.98]">
          {t("tracker.viewOrder")}
        </button>
        <button type="button" onClick={onDismiss} className="h-12 rounded-full px-5 font-bold ring-1 ring-(--mr-border)">
          {t("tracker.dismiss")}
        </button>
      </div>
    </MenuThemeRoot>
  );
}
