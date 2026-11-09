import type {
  ReactNode,
} from "react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetFooter,
} from "@onsetway/ui";

/*
 * One side sheet: title, body, footer.
 */
export function SheetFrame({
  title,
  description,
  onClose,
  footer,
  children,
  size = "md",
}: {
  title: ReactNode;
  description?: ReactNode;
  onClose: () => void;
  footer?: ReactNode;
  children: ReactNode;
  size?: "sm" | "md" | "lg";
}) {
  const { t } = useTranslation("pos/pos");

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent size={size} title={title} description={description} closeLabel={t("common.close")}>
        <SheetBody className="space-y-4">{children}</SheetBody>
        {footer && <SheetFooter>{footer}</SheetFooter>}
      </SheetContent>
    </Sheet>
  );
}

/*
 * A big square action in a sheet's grid.
 */
export function ActionTile({ icon, label, onClick, disabled, danger }: { icon: ReactNode; label: string; onClick: () => void; disabled?: boolean; danger?: boolean }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`flex min-h-20 flex-col items-center justify-center gap-2 rounded-2xl border border-border bg-surface p-3 text-center type-body-sm font-medium shadow-sm transition-colors hover:bg-surface-muted disabled:opacity-40 ${danger ? "text-danger" : "text-fg"}`}
    >
      {icon}
      {label}
    </button>
  );
}
