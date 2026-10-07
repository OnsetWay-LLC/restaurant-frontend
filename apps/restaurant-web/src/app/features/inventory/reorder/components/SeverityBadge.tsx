import {
  CircleAlert,
  OctagonX,
  TriangleAlert,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  StatusBadge,
} from "@onsetway/ui";

import {
  SEVERITY_TONE,
} from "../reorder-logic";

import type {
  AlertSeverity,
} from "../reorder.types";

const ICON = {
  critical: OctagonX,
  high: TriangleAlert,
  normal: CircleAlert,
} as const;

/*
 * critical 🔴 (ran out) · high 🟠 (half the
 * level or less) · normal 🟡 (§3.3).
 */
export function SeverityBadge({
  severity,
}: {
  severity: AlertSeverity;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const Icon =
    ICON[severity];

  return (
    <StatusBadge
      status={SEVERITY_TONE[severity]}
      icon={<Icon />}
    >
      {t(`reorder.severity.${severity}`)}
    </StatusBadge>
  );
}
