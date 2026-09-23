import type {
  ReactNode,
} from "react";

import {
  Badge,
  type BadgeProps,
} from "../../components/badge";

export type StatusBadgeStatus =
  | "active"
  | "inactive"
  | "pending"
  | "success"
  | "warning"
  | "error"
  | "info";

export interface StatusBadgeProps {
  status: StatusBadgeStatus;

  children: ReactNode;
}

const variantMap:
  Record<
    StatusBadgeStatus,
    NonNullable<
      BadgeProps["variant"]
    >
  > = {
    active: "success",
    inactive: "neutral",
    pending: "warning",
    success: "success",
    warning: "warning",
    error: "danger",
    info: "info",
  };

export function StatusBadge({
  status,
  children,
}: StatusBadgeProps) {
  return (
    <Badge
      variant={
        variantMap[status]
      }
    >
      {children}
    </Badge>
  );
}