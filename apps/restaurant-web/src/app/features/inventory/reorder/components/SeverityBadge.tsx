import {
  CircleAlert,
  OctagonX,
  TriangleAlert,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  isKnown,
  styleOf,
} from "../../../../lib/style-of";

import {
  UNKNOWN_STYLE,
} from "../../components/inventory-style";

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

  // A level the screen doesn't know yet: calm grey, never a crash.
  const Icon =
    ICON[severity] ?? UNKNOWN_STYLE.icon;

  return (
    <StatusBadge
      status={styleOf(SEVERITY_TONE, severity, UNKNOWN_STYLE.status)}
      icon={<Icon />}
    >
      {isKnown(ICON, severity) ? t(`reorder.severity.${severity}`) : t("unknown.status")}
    </StatusBadge>
  );
}
