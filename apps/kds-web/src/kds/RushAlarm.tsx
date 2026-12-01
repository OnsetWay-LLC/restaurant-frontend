import {
  useEffect,
  useRef,
} from "react";

import {
  Check,
  Siren,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
} from "@onsetway/ui";

import type {
  StationLoad,
} from "./kds-tickets";

/*
 * The alarm itself: a red flashing edge round
 * the whole screen and a banner naming the
 * rushed station(s), with "on it".
 */
export function RushAlarmBanner({ alarm, sound, onAcknowledge }: { alarm: readonly StationLoad[]; sound: boolean; onAcknowledge: () => void }) {
  const { t } = useTranslation("kds/kds");
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    button.current?.focus();
  }, []);

  const names = alarm.map((row) => row.name).filter(Boolean).join("، ");

  return (
    <>
      <div aria-hidden="true" className="kds-rush-frame pointer-events-none fixed inset-0 z-40" />
      <div role="alertdialog" aria-modal="false" aria-labelledby="kds-rush-title" aria-describedby="kds-rush-hint" className="fixed inset-x-3 top-3 z-50 mx-auto max-w-2xl rounded-card border-2 border-danger bg-danger p-4 text-white shadow-2xl sm:top-6 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Siren aria-hidden="true" className="size-10 shrink-0 animate-pulse" />
          <div className="min-w-0 flex-1">
            <p id="kds-rush-title" className="text-2xl font-extrabold">
              {t("kds.rushAlarm.title")}
            </p>
            <p className="type-body font-semibold">
              <bdi>{t("kds.rushAlarm.stations", { stations: names })}</bdi>
            </p>
            <p id="kds-rush-hint" className="type-body-sm opacity-90">
              {sound ? t("kds.rushAlarm.hint") : t("kds.rushAlarm.muted")}
            </p>
          </div>
          <Button ref={button} size="lg" variant="outline" className="border-white bg-white text-danger hover:bg-white/90" onClick={onAcknowledge}>
            <Check aria-hidden="true" className="size-5" />
            {t("kds.rushAlarm.ack")}
          </Button>
        </div>
      </div>
    </>
  );
}
