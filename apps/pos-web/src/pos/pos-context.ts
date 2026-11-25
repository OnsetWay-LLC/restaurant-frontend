import {
  createContext,
  useContext,
} from "react";

import type {
  CashSession,
  CounterOrderType,
  Shift,
  TerminalInfo,
} from "./pos-types";

import type {
  PosOperator,
} from "./terminal-store";

/*
 * ==========================================
 * POS SHELL STATE
 * ==========================================
 *
 * What every screen needs: the terminal, who
 * is at the counter, the open shift and
 * drawer, and the order being rung up.
 */
export type PosView = "floor" | "order" | "orders" | "online" | "bookings" | "calls" | "drawer" | "reports" | "device";

export interface DraftOrder {
  type: CounterOrderType;
  tableId: string | null;
  tableCode: string | null;
  guests: number | null;
}

export interface PosState {
  operator: PosOperator;
  terminal: TerminalInfo;
  branchId: string;
  shift: Shift | null;
  cashSession: CashSession | null;
  workLoading: boolean;
  refreshWork: () => void;

  /*
   * Selling needs an open shift AND an open
   * drawer on this terminal (§2.1).
   */
  canSell: boolean;

  view: PosView;
  setView: (view: PosView) => void;

  orderId: string | null;
  openOrder: (orderId: string | null) => void;

  /*
   * The order not created yet (type + table
   * picked, no line added).
   */
  draft: DraftOrder;
  setDraft: (draft: DraftOrder) => void;

  menuSearch: string;
  setMenuSearch: (value: string) => void;

  /*
   * W2 §9: the last quick code typed in the
   * top bar (seq makes the same code twice
   * count twice).
   */
  plu: { code: string; seq: number } | null;
  submitPlu: (code: string) => void;
  consumePlu: (seq: number) => void;
}

export const PosContext = createContext<PosState | null>(null);

export function usePos(): PosState {
  const value = useContext(PosContext);

  if (!value) {
    throw new Error("usePos() outside PosShell");
  }

  return value;
}

export const EMPTY_DRAFT: DraftOrder = { type: "takeaway", tableId: null, tableCode: null, guests: null };
