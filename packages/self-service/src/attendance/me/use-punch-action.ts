import {
  useRef,
  useState,
} from "react";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  toast,
} from "@onsetway/ui";

import {
  formatBranchTime,
  mapServerError,
} from "@onsetway/app-kit";

import {
  isLostReply,
  outsideGeofence,
  punchAttempt,
  usesGps,
} from "../attendance-logic";

import {
  usePunch,
} from "../attendance.queries";

import type {
  MeToday,
  PunchDirection,
} from "../attendance.types";

import {
  useBranchZone,
} from "../../zone-context";

interface Position {
  lat: number;
  lng: number;
  accuracy: number;
}

function locate(): Promise<Position> {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) {
      reject(new Error("unsupported"));

      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) =>
        resolve({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          accuracy: position.coords.accuracy,
        }),
      reject,
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 },
    );
  });
}

export interface PunchProblem {
  title: string;
  description?: string;
}

/*
 * ==========================================
 * PUNCH ACTION
 * ==========================================
 *
 * POST /attendance/check-ins (att.check_in.
 * create, v1.0 §9) — the one place that sends
 * a punch, for the full card («My account»)
 * and the strip on the apps page:
 *
 * - When the branch checks location, the phone
 *   is asked for it first (and we say so if
 *   it's refused)
 * - Each tap keeps its own id until it gets an
 *   answer: a retry after a lost reply never
 *   makes a second punch (server time counts)
 * - Clear messages: not on the branch network,
 *   "you're 340 m away, 120 m allowed", turn on
 *   location, branch not set up yet
 */
export function usePunchAction(today: MeToday) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/attendance",
    );

  const {
    t: tErrors,
  } =
    useTranslation(
      "errors",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const zone =
    useBranchZone(
      today.employee.branchId,
    );

  const punch =
    usePunch();

  const pending =
    useRef<{ direction: PunchDirection; id: string } | null>(null);

  const [
    busy,
    setBusy,
  ] =
    useState<"locating" | "sending" | null>(null);

  const [
    active,
    setActive,
  ] =
    useState<PunchDirection | null>(null);

  const [
    problem,
    setProblem,
  ] =
    useState<PunchProblem | null>(null);

  const send = async (direction: PunchDirection) => {
    setProblem(null);

    const attempt =
      punchAttempt(
        pending.current,
        direction,
      );

    pending.current = attempt;
    setActive(direction);

    let position: Position | null = null;

    if (usesGps(today.mode)) {
      setBusy("locating");

      try {
        position = await locate();
      } catch {
        /*
         * GPS only: the server needs it. Either
         * way: send without it and let the
         * server decide (the network may pass).
         */
        if (today.mode === "gps" || today.mode === "ip_and_gps") {
          setBusy(null);
          setProblem({
            title: t("today.errors.locationTitle"),
            description: t("today.errors.locationDescription"),
          });

          return;
        }
      }
    }

    setBusy("sending");

    try {
      await punch.mutateAsync({
        direction,
        client_generated_id: attempt.id,
        client_occurred_at: new Date().toISOString(),
        ...(position
          ? {
              geo_lat: Number(position.lat.toFixed(6)),
              geo_lng: Number(position.lng.toFixed(6)),
              geo_accuracy_meters: Math.round(position.accuracy),
            }
          : {}),
      });

      pending.current = null;
      toast.success(
        t(`today.done.${direction}`, {
          time: formatBranchTime(new Date().toISOString(), zone, locale),
        }),
      );
    } catch (error) {
      if (!isLostReply(error)) {
        pending.current = null;
      }

      const far =
        outsideGeofence(error);

      if (far) {
        setProblem({
          title: t("today.errors.farTitle"),
          description: t("today.errors.farDescription", {
            distance: far.distance,
            allowed: far.allowed,
          }),
        });
      } else {
        const code =
          toApiError(error).code;

        const mapped =
          mapServerError(error);

        const fallback =
          tErrors(
            mapped.alert?.messageKey ??
              "server.GENERIC",
            mapped.alert?.values,
          );

        setProblem({
          title: code
            ? t(`today.errors.codes.${code}`, {
                defaultValue: fallback,
              })
            : fallback,
          description: isLostReply(error)
            ? t("today.errors.retrySafe")
            : undefined,
        });
      }
    } finally {
      setBusy(null);
    }
  };

  return {
    send,
    busy,
    active,
    problem,
    zone,
  };
}
