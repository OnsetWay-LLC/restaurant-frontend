import {
  useContext,
  useState,
} from "react";

import {
  AlertTriangle,
  BookOpen,
  ArrowRightLeft,
  Ban,
  Check,
  CheckCheck,
  Clock,
  Flame,
  History,
  Layers,
  MoreHorizontal,
  Play,
  Printer,
  RotateCcw,
  StickyNote,
  X,
  Zap,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  IconButton,
} from "@onsetway/ui";

import {
  clock,
  quantityText,
} from "./kds-api";

import {
  elapsedOf,
  itemActions,
  levelOf,
  type ItemAction,
  type KdsItem,
  type KdsTicket,
  type Thresholds,
  type TimerLevel,
} from "./kds-tickets";

import {
  loadItemRecipe,
} from "./kds-recipes";

import {
  RecipeSheet,
} from "./RecipeSheet";

import {
  KitchenBranchContext,
} from "./kitchen-branch";
import {
  tableLabel,
} from "./table-label";

const LEVEL_BORDER: Record<TimerLevel, string> = {
  green: "border-border",
  yellow: "border-warning",
  red: "border-danger",
};

const LEVEL_CLOCK: Record<TimerLevel, string> = {
  green: "bg-surface-muted text-fg",
  yellow: "bg-warning/15 text-warning",
  red: "bg-danger text-action-danger-fg animate-pulse",
};

const ACTION_ICON: Record<ItemAction, typeof Check> = {
  start: Play,
  ready: Check,
  bump: CheckCheck,
  recall: RotateCcw,
  "void-request": Ban,
  "void-confirm": Check,
  "void-reject": X,
};

export type TicketCommand =
  | { kind: "item"; item: KdsItem; action: ItemAction }
  | { kind: "item-more"; item: KdsItem }
  | { kind: "priority" }
  | { kind: "move" }
  | { kind: "reprint" }
  | { kind: "courses" }
  | { kind: "history" };

/*
 * ==========================================
 * ONE TICKET (K1)
 * ==========================================
 *
 * One order at one station. The clock runs
 * from fired_at and turns amber then red at
 * the station's thresholds. Each item has its
 * own button (no "bump all" — decision B20).
 */
export function TicketCard({
  ticket,
  now,
  offsetMs,
  thresholds,
  showStation,
  busy,
  can,
  onCommand,
}: {
  ticket: KdsTicket;
  now: number;
  offsetMs: number;
  thresholds: Thresholds;
  showStation: boolean;
  busy: ReadonlySet<string>;
  can: { prioritize: boolean; reprint: boolean; recallLate: boolean; voidConfirm: boolean; fireCourse: boolean; report: boolean };
  onCommand: (ticket: KdsTicket, command: TicketCommand) => void;
}) {
  const { t } = useTranslation("kds/kds");
  const elapsed = elapsedOf(ticket, now, offsetMs);
  const { level } = levelOf(elapsed, ticket.target_prep_seconds, thresholds);
  const rush = ticket.priority === 2;
  const compact = ticket.station_rush_mode;
  const type = ticket.order_type ?? "";
  const place = ticket.table_code ? tableLabel(ticket.table_code, t) : t(`orderTypes.${type}`, { defaultValue: t("orderTypes.other") });
  const command = (next: TicketCommand) => onCommand(ticket, next);
  const items = ticket.items.filter((item) => item.status !== "bumped" || itemActions(item, now, can).length > 0);

  return (
    <article className={`flex flex-col overflow-hidden rounded-card border-4 bg-surface shadow-sm ${rush ? "border-danger" : LEVEL_BORDER[level]}`} aria-label={t("ticketLabel", { number: ticket.daily_no ?? "—" })}>
      <header className={`flex items-start justify-between gap-3 border-b border-border ${compact ? "p-3" : "p-4"} ${rush ? "bg-danger/10" : ""}`}>
        <div className="min-w-0">
          <p className={`${compact ? "type-page-title" : "type-display"} font-bold leading-none text-fg`}>
            <bdi>#{ticket.daily_no ?? "—"}</bdi>
          </p>
          <p className="mt-1 truncate type-section-title text-fg-secondary">
            <bdi>{place}</bdi>
          </p>
          <div className="mt-2 flex flex-wrap gap-1">
            {rush && (
              <Badge variant="danger">
                <Zap aria-hidden="true" className="size-3.5" />
                {t("kds.priority.2")}
              </Badge>
            )}
            {ticket.priority === 1 && <Badge variant="warning">{t("kds.priority.1")}</Badge>}
            {showStation && ticket.station_name && <Badge variant="neutral">{ticket.station_name}</Badge>}
            {ticket.order_type && ticket.table_code && <Badge variant="neutral">{t(`orderTypes.${type}`, { defaultValue: t("orderTypes.other") })}</Badge>}
          </div>
        </div>
        <div className="flex flex-col items-end gap-1">
          <span className={`inline-flex items-center gap-1.5 rounded-control px-3 py-1.5 type-section-title font-bold tabular-nums ${LEVEL_CLOCK[level]}`}>
            <Clock aria-hidden="true" className="size-5" />
            <bdi dir="ltr">{clock(elapsed)}</bdi>
          </span>
          {level !== "green" && <span className={`type-label ${level === "red" ? "text-danger" : "text-warning"}`}>{t(level === "red" ? "pace.late" : "pace.warn")}</span>}
          {ticket.target_prep_seconds > 0 && (
            <span className="type-caption text-fg-secondary">
              {t("kds.target")} <bdi dir="ltr">{clock(ticket.target_prep_seconds)}</bdi>
            </span>
          )}
        </div>
      </header>

      {ticket.allergy_warnings.length > 0 && (
        <div role="alert" className="flex items-start gap-2 bg-danger p-3 text-action-danger-fg">
          <AlertTriangle aria-hidden="true" className="mt-0.5 size-6 shrink-0" />
          <div className="min-w-0">
            <p className="type-section-title font-bold">{t("allergy.title")}</p>
            <p className="type-body font-semibold">
              {ticket.allergy_warnings.map((row, index) => (
                <span key={`${row.value}-${index}`} className="me-3 inline-block">
                  <bdi>{row.value}</bdi>
                  {row.severity && <span className="ms-1 opacity-90">({t(`allergy.severity.${row.severity}`, { defaultValue: row.severity })})</span>}
                </span>
              ))}
            </p>
          </div>
        </div>
      )}

      <ul className="flex-1 divide-y divide-border">
        {items.map((item) => (
          <ItemRow key={item.id} item={item} now={now} compact={compact} busy={busy.has(item.id)} can={can} onAction={(action) => command({ kind: "item", item, action })} onMore={() => command({ kind: "item-more", item })} />
        ))}
      </ul>

      {ticket.held_items > 0 && (
        <p className="flex items-center gap-2 border-t border-dashed border-border-strong bg-surface-muted px-4 py-2 type-body-sm text-fg-secondary">
          <Layers aria-hidden="true" className="size-4" />
          {t("kds.heldItems", { count: ticket.held_items })}
        </p>
      )}

      <footer className="flex flex-wrap items-center gap-2 border-t border-border bg-surface-muted p-2">
        {can.prioritize && (
          <Button size="sm" variant={rush ? "destructive" : "outline"} onClick={() => command({ kind: "priority" })}>
            <Zap aria-hidden="true" className="size-4" />
            {t("kds.actions.priority")}
          </Button>
        )}
        {(can.fireCourse || ticket.held_items > 0) && (
          <Button size="sm" variant="outline" onClick={() => command({ kind: "courses" })}>
            <Flame aria-hidden="true" className="size-4" />
            {t("kds.actions.courses")}
          </Button>
        )}
        <div className="ms-auto flex items-center gap-1">
          {can.prioritize && <IconButton size="sm" variant="ghost" aria-label={t("kds.actions.move")} icon={<ArrowRightLeft />} onClick={() => command({ kind: "move" })} />}
          {can.reprint && <IconButton size="sm" variant="ghost" aria-label={t("kds.actions.reprint")} icon={<Printer />} onClick={() => command({ kind: "reprint" })} />}
          <IconButton size="sm" variant="ghost" aria-label={t("kds.actions.history")} icon={<History />} onClick={() => command({ kind: "history" })} />
        </div>
      </footer>
    </article>
  );
}

function ItemRow({
  item,
  now,
  compact,
  busy,
  can,
  onAction,
  onMore,
}: {
  item: KdsItem;
  now: number;
  compact: boolean;
  busy: boolean;
  can: { recallLate: boolean; voidConfirm: boolean; report: boolean };
  onAction: (action: ItemAction) => void;
  onMore: () => void;
}) {
  const { t } = useTranslation("kds/kds");
  const voided = item.status === "voided";
  const actions = itemActions(item, now, can);
  const branchId = useContext(KitchenBranchContext);
  const [recipeOpen, setRecipeOpen] = useState(false);

  return (
    <li className={`space-y-2 ${compact ? "p-3" : "p-4"} ${item.status === "ready" ? "bg-success/5" : ""} ${voided || item.status === "void_requested" ? "bg-danger/5" : ""} ${item.status === "bumped" ? "opacity-60" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        <p className={`min-w-0 type-section-title ${voided ? "text-fg-muted line-through decoration-2" : "text-fg"}`}>
          <span className="me-2 inline-block min-w-8 rounded-control bg-surface-muted px-2 text-center font-bold tabular-nums">
            <bdi>{quantityText(item.quantity)}</bdi>
          </span>
          <button
            type="button"
            onClick={() => setRecipeOpen(true)}
            className="text-start underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            <bdi>{item.name}</bdi>
          </button>
        </p>
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
          <Badge variant={item.status === "ready" ? "success" : item.status === "cooking" ? "info" : item.status === "voided" || item.status === "void_requested" ? "danger" : "neutral"}>{t(`kds.itemStatus.${item.status}`)}</Badge>
          {item.course !== null && <Badge variant="info">{t("course", { course: item.course })}</Badge>}
          {item.recall_count > 0 && <Badge variant="warning">{t("kds.recalled", { count: item.recall_count })}</Badge>}
          <IconButton size="sm" variant="ghost" aria-label={t("recipe.open", { name: item.name })} icon={<BookOpen />} onClick={() => setRecipeOpen(true)} />
          {can.report && !voided && <IconButton size="sm" variant="ghost" aria-label={t("kds.actions.more", { name: item.name })} icon={<MoreHorizontal />} onClick={onMore} />}
        </div>
      </div>

      {item.modifiers.length > 0 && (
        <ul className={`space-y-0.5 ps-12 type-body ${voided ? "text-fg-muted line-through" : "text-fg-secondary"}`}>
          {item.modifiers.map((modifier, index) => (
            <li key={`${modifier}-${index}`}>
              <bdi>+ {modifier}</bdi>
            </li>
          ))}
        </ul>
      )}

      {item.notes && (
        <p className={`ms-12 flex items-start gap-2 rounded-control border border-warning/40 bg-warning/10 p-2 type-body font-semibold text-fg ${voided ? "line-through opacity-60" : ""}`}>
          <StickyNote aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-warning" />
          <bdi>{item.notes}</bdi>
        </p>
      )}

      {item.void_reason && (item.status === "void_requested" || voided) && (
        <p className="ms-12 rounded-control border border-danger/40 bg-danger/10 p-2 type-body-sm font-semibold text-danger">
          <bdi>{item.void_reason}</bdi>
        </p>
      )}

      {actions.length > 0 && (
        <div className="flex flex-wrap gap-2 ps-12">
          {actions.map((action) => {
            const Icon = ACTION_ICON[action];
            const danger = action === "void-request" || action === "void-confirm";

            return (
              <Button key={action} size={compact ? "md" : "lg"} variant={danger ? "outline" : action === "recall" || action === "void-reject" ? "ghost" : "primary"} disabled={busy} onClick={() => onAction(action)}>
                <Icon aria-hidden="true" className="size-5" />
                {t(`kds.itemActions.${action}`)}
              </Button>
            );
          })}
        </div>
      )}
      {recipeOpen && (
        <RecipeSheet
          open
          onOpenChange={(next) => !next && setRecipeOpen(false)}
          title={item.name}
          load={() => loadItemRecipe(item, branchId)}
          count={Number(item.quantity) || 1}
          canChangeCount={false}
        />
      )}
    </li>
  );
}
