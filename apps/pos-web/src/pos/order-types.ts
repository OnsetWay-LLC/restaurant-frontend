import type {
  ItemView,
} from "@onsetway/menu-renderer";

import type {
  Approval,
} from "./pos-api";

import type {
  RunOptions,
} from "./use-order";

import type {
  OrderDetail,
  OrderLine,
  PaymentMethod,
  PaymentsReply,
} from "./pos-types";

/*
 * ==========================================
 * ORDER SCREEN — shared shapes
 * ==========================================
 */
export type OrderSheet =
  | { kind: "item"; item: ItemView }
  | { kind: "line"; lineId: string }
  | { kind: "discount"; lineId?: string }
  | { kind: "comp"; lineId?: string }
  | { kind: "void"; lineId: string }
  | { kind: "customer" }
  | { kind: "notes" }
  | { kind: "cancel" }
  | { kind: "transfer" }
  | { kind: "move" }
  | { kind: "merge" }
  | { kind: "split" }
  | { kind: "pay"; method: PaymentMethod; shareId?: string; shareAmount?: string }
  | { kind: "payments" }
  | { kind: "trail" }
  | { kind: "refund" }
  /* N4 RTG */
  | { kind: "rating" }
  | { kind: "more" }
  /* W2 */
  | { kind: "modifiers"; lineId: string }
  | { kind: "swap"; lineId: string; itemId?: string }
  | { kind: "hold"; lineId: string }
  | { kind: "courses" }
  | { kind: "copy" };

/*
 * What the panel and the sheets can do with
 * the order on screen.
 */
export interface OrderControls {
  order: OrderDetail | null;
  payments: PaymentsReply | null;
  busy: string | null;
  lockedByOther: boolean;
  open: (sheet: OrderSheet | null) => void;
  run: <T>(key: string, action: (approval?: Approval) => Promise<T>, options?: RunOptions<T>) => Promise<T | null>;
  apply: (detail: OrderDetail) => void;
  setPayments: (orderId: string, reply: PaymentsReply) => void;
  refetchPayments: () => void;

  /*
   * Undo is offered for 10 s after a void,
   * discount or comp (addendum §1).
   */
  markUndoable: () => void;
  changeQuantity: (line: OrderLine, delta: number) => void;

  /*
   * The loaded menu (by item id), for changing
   * options and swapping items.
   */
  items: Map<string, ItemView>;
  currency: string;
}
