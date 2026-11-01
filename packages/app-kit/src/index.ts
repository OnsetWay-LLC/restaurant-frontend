/*
 * ==========================================
 * @onsetway/app-kit
 * ==========================================
 *
 * App plumbing shared by every application
 * (not visual components — those live in
 * @onsetway/ui):
 *
 * - Backend errors → i18n keys, forms that
 *   show them on the right field
 * - Form sheet + its alert box
 * - Calendar days and branch-time helpers
 * - One TanStack Query client per app
 * - Notifications (contract N-1): the bell,
 *   its panel, the centre and its settings —
 *   built from @onsetway/ui parts
 */
export * from "./branch-time";
export * from "./calendar-day";
export * from "./field-error";
export * from "./FormAlertBox";
export * from "./FormSheet";
export * from "./query-client";
export * from "./server-errors";
export * from "./use-error-toast";
export * from "./use-server-form";
export * from "./notifications";
export * from "./delete-action";
export * from "./DeleteEntityDialog";
export * from "./QueryErrorState";
