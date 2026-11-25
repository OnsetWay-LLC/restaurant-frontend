import {
  useState,
} from "react";

import {
  BellRing,
  ChefHat,
  CircleCheck,
  HandPlatter,
} from "lucide-react";

import {
  guestChimeUnlocked,
} from "./guest-chime";

import {
  armGuestAlert,
} from "./guest-alert";

import {
  useGuestText,
} from "./guest-text";

import {
  PROGRESS_STAGES,
  type ProgressStage,
} from "./order-progress-logic";

const STAGE_ICONS: Record<ProgressStage, typeof BellRing> = {
  received: HandPlatter,
  kitchen: ChefHat,
  ready: BellRing,
  done: CircleCheck,
};

/*
 * The four steps (with the waiter → kitchen →
 * ready → served), the current one lit; none
 * when the order was stopped. Shared by the
 * order page and the table's batches.
 */
export function StageBar({
  current,
  stopped,
  labelOf,
  compact = false,
}: {
  current: number;
  stopped: boolean;
  labelOf: (stage: ProgressStage) => string;
  compact?: boolean;
}) {
  const { t } = useGuestText();

  return (
    <ol className="flex w-full items-start" aria-label={t("tracker.stagesLabel")}>
      {PROGRESS_STAGES.map((stage, index) => {
        const Icon = STAGE_ICONS[stage];
        const done = !stopped && index < current;
        const now = !stopped && index === current;
        const readyNow = now && stage === "ready";
        const circle = readyNow
          ? "bg-success text-(--mr-bg) ring-4 ring-success/30"
          : now
            ? "bg-(--mr-primary) text-(--mr-on-primary) ring-4 ring-(--mr-primary-soft)"
            : done
              ? "bg-(--mr-primary-soft) text-(--mr-primary-text)"
              : "bg-(--mr-surface) text-(--mr-muted) ring-1 ring-(--mr-border)";

        return (
          <li key={stage} aria-current={now ? "step" : undefined} className="relative flex flex-1 flex-col items-center gap-2">
            {index > 0 && <span aria-hidden="true" className={`absolute end-1/2 ${compact ? "top-[0.875rem]" : "top-[1.125rem]"} h-1 w-full ${done || now ? "bg-(--mr-primary)" : "bg-(--mr-border)"}`} />}
            <span className={`relative z-10 flex ${compact ? "size-8" : "size-10"} items-center justify-center rounded-full ${circle} ${readyNow ? "animate-bounce" : ""}`}>
              <Icon aria-hidden="true" className={compact ? "size-4" : "size-5"} />
            </span>
            <span className={`text-xs leading-tight sm:text-sm ${now ? "font-bold" : "text-(--mr-muted)"}`}>{labelOf(stage)}</span>
          </li>
        );
      })}
    </ol>
  );
}

/*
 * The big green "your order is ready" panel.
 */
export function ReadyPanel({
  line,
}: {
  line: string;
}) {
  const { t } = useGuestText();

  return (
    <div role="alert" className="flex w-full flex-col items-center gap-2 rounded-3xl bg-success/15 p-6 text-center ring-2 ring-success">
      <BellRing aria-hidden="true" className="size-14 animate-bounce text-success" />
      <p className="text-3xl font-bold text-success" style={{ fontFamily: "var(--mr-font-heading)" }}>{t("tracker.readyTitle")}</p>
      <p className="text-lg font-semibold">{line}</p>
    </div>
  );
}

/*
 * «🔔 Alert me when it's ready»: a tap unlocks
 * the sound (phones play only after a tap);
 * then it says it'll alert here.
 */
export function AlertMe() {
  const { t } = useGuestText();
  const [armed, setArmed] = useState(guestChimeUnlocked);

  const arm = () => {
    armGuestAlert();
    setArmed(true);
  };

  return armed ? (
    <div className="w-full rounded-2xl bg-(--mr-surface) p-4 text-center ring-1 ring-(--mr-border)" role="status">
      <p className="font-bold">{t("tracker.armed")}</p>
      <p className="text-sm text-(--mr-muted)">{t("tracker.keepOpen")}</p>
    </div>
  ) : (
    <button type="button" onClick={arm} className="flex h-14 w-full items-center justify-center gap-2 rounded-full bg-(--mr-primary) text-lg font-bold text-(--mr-on-primary) shadow-md active:scale-[0.98]">
      <BellRing aria-hidden="true" className="size-6" />
      {t("tracker.notifyMe")}
    </button>
  );
}
