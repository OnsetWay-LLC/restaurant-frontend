import { describe, expect, it } from "vitest";

import {
  batchesOnShelf,
  exceedsAvailable,
  lineSourceProblems,
  mapSourceStock,
  shelvesForItem,
  stockedItems,
  withoutLineSources,
  type ShelfStockRow,
  inTransitDefaults,
  isOverdue,
  issueDefaults,
  mapTransfer,
  newTransferForm,
  newTransferLine,
  planTransferUpdate,
  receiptDefaults,
  shipmentToForm,
  shortageLines,
  shortagesFromError,
  toCreateTransferRequest,
  toGoodsIssueRequest,
  toGoodsReceiptRequest,
  toReturnRequest,
  toShipmentRequest,
  toTemplateRequest,
  toVarianceRequest,
  isReturnRoute,
  transferActions,
  transferFormSchema,
  transferIntentDefault,
  transferNextStep,
  transferToForm,
  validateInTransit,
  validateIssue,
  validateReceipt,
  type TransferPermissions,
} from "./transfers/transfer-logic";

import type { TransferDto, TransferLineDto } from "./transfers/transfers.types";

const lineDto = (over: Partial<TransferLineDto> = {}): TransferLineDto => ({
  id: "l1",
  transfer_id: "t1",
  line_no: 1,
  item_id: "oil",
  item_sku: "OIL",
  item_name: "Oil",
  base_uom_id: "l",
  qty_entered: "10.0000",
  uom_entered_id: "l",
  requested_qty: "10.0000",
  batch_id: null,
  batch_no: null,
  from_location_id: null,
  from_location_code: null,
  notes: null,
  reserved_qty: "0.0000",
  issued_qty: "0.0000",
  short_reason: null,
  received_qty: "0.0000",
  rejected_qty: "0.0000",
  rejection_reason: null,
  returned_qty: "0.0000",
  written_off_qty: "0.0000",
  in_transit_qty: "0.0000",
  rejected_pending_qty: "0.0000",
  awaiting_receipt_qty: "0.0000",
  ...over,
});

const transferDto = (over: Partial<TransferDto> = {}): TransferDto => ({
  id: "t1",
  transfer_number: "TRQ-HQ-000001",
  source_warehouse_id: "w1",
  source_warehouse_code: "CENTRAL",
  source_warehouse_name: "Central",
  destination_warehouse_id: "w2",
  destination_warehouse_code: "ABD",
  destination_warehouse_name: "Abdoun",
  source_branch_id: null,
  destination_branch_id: "b2",
  status: "draft",
  notes: null,
  template_id: null,
  lines_count: 1,
  created_at: "2026-10-07T08:00:00.000Z",
  created_by: "me",
  updated_at: null,
  updated_by: null,
  submitted_at: null,
  submitted_by: null,
  approved_at: null,
  approved_by: null,
  rejected_at: null,
  rejected_by: null,
  rejection_reason: null,
  cancelled_at: null,
  cancelled_by: null,
  cancel_reason: null,
  issued_at: null,
  issued_by: null,
  received_at: null,
  closed_at: null,
  closed_by: null,
  reversed_at: null,
  reversed_by: null,
  reverse_reason: null,
  carrier_name: null,
  vehicle_no: null,
  driver_name: null,
  driver_phone: null,
  tracking_ref: null,
  expected_arrival_at: null,
  shipment_notes: null,
  lines: [lineDto()],
  vouchers: [],
  events: [],
  ...over,
});

const all: TransferPermissions = {
  update: true,
  submit: true,
  approve: true,
  reject: true,
  cancel: true,
  issue: true,
  shipment: true,
  recall: true,
  receive: true,
  returnStock: true,
  writeOff: true,
  finalize: true,
  reverse: true,
};

const on = (actions: TransferPermissions) =>
  Object.entries(actions)
    .filter(([, value]) => value)
    .map(([key]) => key)
    .sort();

describe("transfers (v1.5 §4)", () => {
  it("maps the transfer; events oldest first; lines by number", () => {
    const transfer = mapTransfer(
      transferDto({
        lines: [lineDto({ id: "b", line_no: 2 }), lineDto({ id: "a", line_no: 1 })],
        events: [
          { id: "e2", event_type: "submitted", from_status: "draft", to_status: "pending_approval", voucher_id: null, notes: null, created_at: "2026-10-07T09:00:00.000Z", created_by: "me" },
          { id: "e1", event_type: "created", from_status: null, to_status: "draft", voucher_id: null, notes: null, created_at: "2026-10-07T08:00:00.000Z", created_by: "me" },
        ],
      }),
    );

    expect(transfer.lines.map((line) => line.id)).toEqual(["a", "b"]);
    expect(transfer.events.map((event) => event.id)).toEqual(["e1", "e2"]);
    expect(transfer.shipment.carrierName).toBeNull();
  });

  it("buttons per status (§4.12)", () => {
    const actions = (over: Partial<TransferDto>, me = "someone") =>
      on(transferActions(mapTransfer(transferDto(over)), all, me));

    expect(actions({ status: "draft" })).toEqual(["cancel", "submit", "update"]);
    expect(actions({ status: "pending_approval", submitted_by: "me" })).toEqual(["approve", "cancel", "reject"]);
    expect(actions({ status: "approved" })).toEqual(["cancel", "issue", "shipment"]);
    expect(
      actions({
        status: "in_transit",
        lines: [lineDto({ issued_qty: "10", in_transit_qty: "10", awaiting_receipt_qty: "10" })],
      }),
    ).toEqual(["recall", "receive", "returnStock", "shipment", "writeOff"]);
    expect(actions({ status: "received" })).toEqual(["finalize"]);
    expect(actions({ status: "closed" })).toEqual(["reverse"]);
    expect(actions({ status: "cancelled" })).toEqual([]);
    expect(actions({ status: "reversed" })).toEqual([]);
  });

  it("the requester never approves; recall only before any receipt", () => {
    const pending = mapTransfer(transferDto({ status: "pending_approval", created_by: "me" }));

    expect(transferActions(pending, all, "me").approve).toBe(false);
    expect(transferActions({ ...pending, createdBy: "x", submittedBy: "me" }, all, "me").approve).toBe(false);

    const partly = mapTransfer(
      transferDto({
        status: "in_transit",
        lines: [lineDto({ issued_qty: "10", received_qty: "4", in_transit_qty: "6", awaiting_receipt_qty: "6" })],
      }),
    );

    expect(transferActions(partly, all, "x").recall).toBe(false);

    // APR §5: with approval levels the inbox decides, not the permission
    const levels = {
      ...mapTransfer(transferDto({ status: "pending_approval", created_by: "x" })),
      approval: { mode: "policy" as const, requiresApproval: true, roundNo: 1, totalLevels: 2, currentLevel: 1, levels: [], history: [] },
    };

    expect(transferActions(levels, all, "me").approve).toBe(false);
    expect(transferActions(levels, all, "me", true)).toMatchObject({ approve: true, reject: true });
    expect(transferActions(partly, { ...all, receive: false }, "x").receive).toBe(false);
  });

  it("says what is left: rejected stock to return / write off, then close", () => {
    const can = { returnStock: true, writeOff: false, finalize: true };
    const step = (over: Partial<TransferDto>, perms = can) => transferNextStep(mapTransfer(transferDto(over)), perms);

    // still something to receive → no banner
    expect(
      step({ status: "in_transit", lines: [lineDto({ issued_qty: "2", in_transit_qty: "2", awaiting_receipt_qty: "2" })] }),
    ).toBeNull();

    // received 1, rejected 1 (expired) → return or write off
    const rejected = step({
      status: "in_transit",
      lines: [
        lineDto({
          issued_qty: "2",
          received_qty: "1",
          rejected_qty: "1",
          rejection_reason: "expired",
          in_transit_qty: "1",
          rejected_pending_qty: "1",
          awaiting_receipt_qty: "0",
        }),
      ],
    });

    expect(rejected).toMatchObject({ kind: "resolve", canReturn: true, canWriteOff: false });
    expect(rejected?.kind === "resolve" && rejected.lines.map((line) => [line.qty, line.reason])).toEqual([["1", "expired"]]);

    // no rights → still explained, without buttons
    expect(
      step(
        { status: "in_transit", lines: [lineDto({ in_transit_qty: "1", rejected_pending_qty: "1", awaiting_receipt_qty: "0" })] },
        { returnStock: false, writeOff: false, finalize: false },
      ),
    ).toMatchObject({ kind: "resolve", canReturn: false, canWriteOff: false });

    expect(step({ status: "received" })).toEqual({ kind: "finalize", canFinalize: true });
    expect(step({ status: "closed" })).toBeNull();
  });

  it("late: in transit for more than 24 h or past the expected arrival", () => {
    const now = Date.parse("2026-10-07T12:00:00.000Z");
    const base = mapTransfer(transferDto({ status: "in_transit", issued_at: "2026-10-07T08:00:00.000Z" }));

    expect(isOverdue(base, now)).toBe(false);
    expect(isOverdue({ ...base, issuedAt: "2026-10-06T08:00:00.000Z" }, now)).toBe(true);
    expect(isOverdue({ ...base, shipment: { ...base.shipment, expectedArrivalAt: "2026-10-07T10:00:00.000Z" } }, now)).toBe(true);
    expect(isOverdue({ ...base, status: "received", issuedAt: "2026-10-01T08:00:00.000Z" }, now)).toBe(false);
  });

  it("request form: different warehouses, lines with item / qty / unit", () => {
    const line = newTransferLine({ itemId: "oil", qty: "10", uomId: "l" });

    expect(transferFormSchema.safeParse(newTransferForm({ sourceWarehouseId: "w1", destinationWarehouseId: "w1", lines: [line] })).success).toBe(false);
    expect(transferFormSchema.safeParse(newTransferForm({ sourceWarehouseId: "w1", destinationWarehouseId: "w2", lines: [line] })).success).toBe(true);
    expect(
      transferFormSchema.safeParse(newTransferForm({ sourceWarehouseId: "w1", destinationWarehouseId: "w2", lines: [{ ...line, qty: "0" }] })).success,
    ).toBe(false);
  });

  it("create: optional batch / shelf / note only when set", () => {
    const body = toCreateTransferRequest(
      newTransferForm({
        sourceWarehouseId: "w1",
        destinationWarehouseId: "w2",
        notes: " weekend ",
        lines: [
          newTransferLine({ itemId: "oil", qty: "10", uomId: "l" }),
          newTransferLine({ itemId: "rice", qty: "2", uomId: "bag", batchId: "b1", fromLocationId: "a01", notes: "top" }),
        ],
      }),
    );

    expect(body).toEqual({
      source_warehouse_id: "w1",
      destination_warehouse_id: "w2",
      notes: "weekend",
      lines: [
        { item_id: "oil", qty: 10, uom_id: "l" },
        { item_id: "rice", qty: 2, uom_id: "bag", batch_id: "b1", from_location_id: "a01", notes: "top" },
      ],
    });
  });

  it("editing a draft: header patch + add / update / delete lines", () => {
    const original = mapTransfer(
      transferDto({
        lines: [lineDto({ id: "l1" }), lineDto({ id: "l2", item_id: "rice", qty_entered: "5.0000", uom_entered_id: "kg" })],
      }),
    );
    const values = transferToForm(original);

    values.notes = "new";
    values.lines[0]!.qty = "12";
    values.lines.splice(1, 1);
    values.lines.push(newTransferLine({ itemId: "salt", qty: "1", uomId: "kg" }));

    const plan = planTransferUpdate(original, values);

    expect(plan.header).toEqual({ notes: "new" });
    expect(plan.update).toEqual([{ lineId: "l1", body: { qty: 12, uom_id: "l" } }]);
    expect(plan.remove).toEqual(["l2"]);
    expect(plan.add).toEqual([{ item_id: "salt", qty: 1, uom_id: "kg" }]);
    expect(planTransferUpdate(original, transferToForm(original))).toEqual({ header: null, add: [], update: [], remove: [] });
  });

  it("reads the shortages of INSUFFICIENT_STOCK", () => {
    const error = {
      isAxiosError: true,
      response: {
        status: 409,
        data: {
          code: "INSUFFICIENT_STOCK",
          shortages: [{ line_id: null, item_id: "oil", requested_qty: "85.0000", available_qty: "82.0000" }],
        },
      },
    };

    expect(shortagesFromError(error)).toEqual([{ lineId: null, lineIds: [], itemId: "oil", requestedQty: "85.0000", availableQty: "82.0000" }]);
    expect(shortagesFromError(new Error("x"))).toEqual([]);
  });

  it("marks every line the shortage names (P3 §3 line_ids)", () => {
    const error = {
      isAxiosError: true,
      response: { status: 409, data: { code: "INSUFFICIENT_STOCK", shortages: [{ line_id: "a", line_ids: ["a", "b"], item_id: "oil", requested_qty: "9", available_qty: "4" }] } },
    };
    const [shortage] = shortagesFromError(error);
    const lines = [
      { id: "a", itemId: "oil" },
      { id: "b", itemId: "oil" },
      { id: "c", itemId: "rice" },
    ];

    expect(shortage?.lineIds).toEqual(["a", "b"]);
    expect(shortageLines(shortage!, lines)).toEqual({ lines: [lines[0], lines[1]], perItem: true });
    expect(shortageLines({ lineId: "c", lineIds: ["c"], itemId: "rice", requestedQty: "1", availableQty: "0" }, lines)).toEqual({ lines: [lines[2]], perItem: false });
    expect(shortageLines({ lineId: null, lineIds: [], itemId: "oil", requestedQty: "1", availableQty: "0" }, lines).lines).toHaveLength(2);
  });

  it("goods issue: full by default; less needs a reason; never more", () => {
    const lines = mapTransfer(transferDto({ status: "approved" })).lines;
    const values = issueDefaults(lines);

    expect(values).toEqual([{ lineId: "l1", qty: "10", shortReason: "" }]);
    expect(validateIssue(lines, values)).toEqual({});
    expect(validateIssue(lines, [{ lineId: "l1", qty: "8", shortReason: "" }])).toEqual({ l1: "transfers.issue.reasonRequired" });
    expect(validateIssue(lines, [{ lineId: "l1", qty: "11", shortReason: "" }])).toEqual({ l1: "transfers.issue.moreThanApproved" });
    expect(validateIssue(lines, [{ lineId: "l1", qty: "0", shortReason: "none" }])).toEqual({ _form: "transfers.issue.nothing" });

    const shipment = shipmentToForm({ shipment: { carrierName: null, vehicleNo: null, driverName: null, driverPhone: null, trackingRef: null, expectedArrivalAt: null, notes: null } });

    expect(toGoodsIssueRequest(lines, values, shipment, "")).toEqual({});
    expect(
      toGoodsIssueRequest(lines, [{ lineId: "l1", qty: "8", shortReason: " shelf " }], { ...shipment, carrierName: "Van" }, " go "),
    ).toEqual({ lines: [{ line_id: "l1", qty: 8, short_reason: "shelf" }], shipment: { carrier_name: "Van" }, notes: "go" });
  });

  it("shipment patch clears emptied fields; issue leaves them out", () => {
    const values = { carrierName: "Van", vehicleNo: "", driverName: "", driverPhone: "", trackingRef: "", expectedArrival: "", notes: "" };

    expect(toShipmentRequest(values, false)).toEqual({ carrier_name: "Van" });
    expect(toShipmentRequest(values, true)).toMatchObject({ carrier_name: "Van", vehicle_no: null, expected_arrival_at: null });
  });

  it("receipt: received + rejected ≤ awaiting; a rejection needs a reason", () => {
    const lines = mapTransfer(
      transferDto({
        status: "in_transit",
        lines: [lineDto({ issued_qty: "8", in_transit_qty: "8", awaiting_receipt_qty: "8" })],
      }),
    ).lines;

    expect(receiptDefaults(lines)).toEqual([{ lineId: "l1", received: "8", rejected: "", reason: "", toLocationId: "" }]);
    expect(validateReceipt(lines, [{ lineId: "l1", received: "6", rejected: "3", reason: "damaged", toLocationId: "" }])).toEqual({
      l1: "transfers.receive.moreThanAwaiting",
    });
    expect(validateReceipt(lines, [{ lineId: "l1", received: "6", rejected: "2", reason: "", toLocationId: "" }])).toEqual({
      l1: "transfers.receive.reasonRequired",
    });
    expect(toGoodsReceiptRequest([{ lineId: "l1", received: "6", rejected: "2", reason: "damaged", toLocationId: "b01" }], "")).toEqual({
      lines: [{ line_id: "l1", received_qty: 6, rejected_qty: 2, rejection_reason: "damaged", to_location_id: "b01" }],
    });
    expect(toGoodsReceiptRequest([{ lineId: "l1", received: "0", rejected: "", reason: "", toLocationId: "" }], "").lines).toEqual([]);
  });

  it("return / write off: ≤ in transit; a write-off needs its kind", () => {
    const lines = mapTransfer(
      transferDto({
        status: "in_transit",
        lines: [lineDto({ issued_qty: "8", received_qty: "6", rejected_qty: "2", in_transit_qty: "2", rejected_pending_qty: "2" })],
      }),
    ).lines;

    expect(inTransitDefaults(lines, "return")[0]?.qty).toBe("2");
    expect(inTransitDefaults(lines, "writeOff")[0]?.qty).toBe("");
    expect(validateInTransit(lines, [{ lineId: "l1", qty: "3", varianceType: "", notes: "" }], "return")).toEqual({
      l1: "transfers.inTransit.moreThanInTransit",
    });
    expect(validateInTransit(lines, [{ lineId: "l1", qty: "1", varianceType: "", notes: "" }], "writeOff")).toEqual({
      l1: "transfers.writeOff.typeRequired",
    });
    expect(toReturnRequest([{ lineId: "l1", qty: "2", varianceType: "", notes: "" }], " broken ")).toEqual({
      lines: [{ line_id: "l1", qty: 2 }],
      reason: "broken",
    });
    expect(toVarianceRequest([{ lineId: "l1", qty: "1", varianceType: "lost", notes: "x" }])).toEqual({
      lines: [{ line_id: "l1", qty: 1, variance_type: "lost", notes: "x" }],
    });
  });

  it("templates keep warehouses + item / qty / unit only", () => {
    expect(
      toTemplateRequest(
        " Daily ",
        newTransferForm({
          sourceWarehouseId: "w1",
          destinationWarehouseId: "w2",
          lines: [newTransferLine({ itemId: "oil", qty: "2", uomId: "l", batchId: "b1", fromLocationId: "a01" })],
        }),
      ),
    ).toEqual({
      name: "Daily",
      source_warehouse_id: "w1",
      destination_warehouse_id: "w2",
      lines: [{ item_id: "oil", qty: 2, uom_id: "l" }],
    });
  });
});

describe("request / send (after-test §D)", () => {
  it("a branch user requests goods; a whole-restaurant user sends", () => {
    expect(transferIntentDefault({ editing: false, presetTo: "", warehouses: [{ branchId: "b1" }] })).toBe("request");
    expect(
      transferIntentDefault({ editing: false, presetTo: "", warehouses: [{ branchId: null }, { branchId: "b1" }] }),
    ).toBe("send");
  });

  it("?to= means request; a saved draft opens by whose warehouse sends", () => {
    expect(transferIntentDefault({ editing: false, presetTo: "wh-kh", warehouses: [] })).toBe("request");
    expect(transferIntentDefault({ editing: true, presetTo: "", warehouses: [{ branchId: "b1" }] })).toBe("send");
    expect(
      transferIntentDefault({ editing: true, sourceIsMine: false, presetTo: "", warehouses: [{ branchId: "b1" }] }),
    ).toBe("request");
  });

  it("branch → main is a return", () => {
    expect(isReturnRoute("child", "parent")).toBe(true);
    expect(isReturnRoute("parent", "child")).toBe(false);
    expect(isReturnRoute(undefined, "parent")).toBe(false);
  });
});

describe("where a line's goods come from (source-stock contract)", () => {
  const row = (over: Partial<ShelfStockRow>): ShelfStockRow => ({
    locationId: "a01",
    locationCode: "A-01",
    locationName: "Dry",
    itemId: "coffee",
    itemSku: "COF",
    itemName: "Turkish coffee",
    batchId: null,
    batchNo: null,
    expiryDate: null,
    qtyOnHand: "0",
    ...over,
  });

  const rows = [
    row({ batchId: "b2", batchNo: "B-2", expiryDate: "2027-03-01", qtyOnHand: "4" }),
    row({ batchId: "b1", batchNo: "B-1", expiryDate: "2026-12-01", qtyOnHand: "6" }),
    row({ locationId: "b02", locationCode: "B-02", locationName: "Back", qtyOnHand: "3" }),
    row({ itemId: "oil", itemName: "Oil", itemSku: "OIL", locationId: null, locationCode: null, locationName: null, qtyOnHand: "5" }),
    row({ itemId: "salt", itemName: "Salt", qtyOnHand: "0" }),
  ];

  it("maps source-stock rows", () => {
    expect(
      mapSourceStock({
        item_id: "coffee",
        sku: "COF",
        name: "Turkish coffee",
        base_uom_id: "kg",
        base_uom_code: "KG",
        base_uom_name: "Kilogram",
        qty_available: "10.0000",
      }),
    ).toEqual({
      id: "coffee",
      sku: "COF",
      name: "Turkish coffee",
      baseUomId: "kg",
      baseUomCode: "KG",
      baseUomName: "Kilogram",
      qtyAvailable: "10.0000",
    });
  });

  it("lists items on hand, shelves and batches (nearest expiry first)", () => {
    expect(stockedItems(rows).map((item) => [item.id, item.qty])).toEqual([
      ["oil", 5],
      ["coffee", 13],
    ]);
    expect(shelvesForItem(rows, "coffee").shelves.map((shelf) => [shelf.code, shelf.qty])).toEqual([
      ["A-01", 10],
      ["B-02", 3],
    ]);
    expect(shelvesForItem(rows, "oil")).toEqual({ shelves: [], unassignedQty: 5 });
    expect(batchesOnShelf(rows, "coffee", "a01").map((batch) => batch.id)).toEqual(["b1", "b2"]);
    expect(batchesOnShelf(rows, "coffee", "b02")).toEqual([]);
  });

  it("sending needs the shelf, and the batch when the shelf has batches", () => {
    expect(lineSourceProblems(rows, { itemId: "coffee", fromLocationId: "", batchId: "" })).toEqual({ shelf: true, batch: false });
    expect(lineSourceProblems(rows, { itemId: "coffee", fromLocationId: "a01", batchId: "" })).toEqual({ shelf: false, batch: true });
    expect(lineSourceProblems(rows, { itemId: "coffee", fromLocationId: "a01", batchId: "b1" })).toEqual({ shelf: false, batch: false });
    expect(lineSourceProblems(rows, { itemId: "coffee", fromLocationId: "b02", batchId: "" })).toEqual({ shelf: false, batch: false });
    expect(lineSourceProblems(rows, { itemId: "oil", fromLocationId: "", batchId: "" })).toEqual({ shelf: false, batch: false });
  });

  it("requesting never sends a shelf or batch", () => {
    const form = withoutLineSources({
      ...newTransferForm({ sourceWarehouseId: "main", destinationWarehouseId: "kh" }),
      lines: [{ ...newTransferLine(), itemId: "coffee", qty: "2", uomId: "kg", fromLocationId: "a01", batchId: "b1" }],
    });

    expect(toCreateTransferRequest(form).lines).toEqual([{ item_id: "coffee", qty: 2, uom_id: "kg" }]);
  });

  it("warns above what is available, in the base unit", () => {
    expect(exceedsAvailable("12", 1, "10.0000")).toBe(true);
    expect(exceedsAvailable("10", 1, "10.0000")).toBe(false);
    expect(exceedsAvailable("2", 6, "10")).toBe(true);
    expect(exceedsAvailable("", 1, "10")).toBe(false);
  });
});
