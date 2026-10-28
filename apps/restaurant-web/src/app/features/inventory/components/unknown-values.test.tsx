import { renderToStaticMarkup } from "react-dom/server";

import { describe, expect, it } from "vitest";

import { StatusBadge } from "@onsetway/ui";

import { isKnown, styleOf } from "../../../lib/style-of";

import { CountStatusBadge } from "../counts/components/count-badges";

import { SeverityBadge } from "../reorder/components/SeverityBadge";

import { TransferStatusBadge } from "../transfers/components/transfer-badges";

import { VoucherStatusBadge } from "../vouchers/components/voucher-badges";

import { BatchStatusBadge, MovementTypeBadge, StorageKindLabel } from "./inventory-badges";

import { MOVEMENT_STYLE, UNKNOWN_STYLE } from "./inventory-style";

/*
 * A type or status the Backend added after the
 * screen was built must never break the page
 * (the movements page went down on one): it
 * shows as "other", never as the raw code.
 */
const NEW = "brand_new_value";

const render = (node: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(node);

describe("values the screen doesn't know yet", () => {
  it("styleOf / isKnown fall back instead of breaking", () => {
    expect(styleOf(MOVEMENT_STYLE, "receive", UNKNOWN_STYLE)).toBe(MOVEMENT_STYLE.receive);
    expect(styleOf(MOVEMENT_STYLE, NEW, UNKNOWN_STYLE)).toBe(UNKNOWN_STYLE);
    expect(styleOf(MOVEMENT_STYLE, null, UNKNOWN_STYLE)).toBe(UNKNOWN_STYLE);
    expect(styleOf(MOVEMENT_STYLE, "toString", UNKNOWN_STYLE)).toBe(UNKNOWN_STYLE);
    expect(isKnown(MOVEMENT_STYLE, "issue")).toBe(true);
    expect(isKnown(MOVEMENT_STYLE, NEW)).toBe(false);
  });

  it.each([
    ["movement type", () => <MovementTypeBadge type={NEW as never} />, "unknown.movement"],
    ["batch status", () => <BatchStatusBadge status={NEW as never} />, "unknown.status"],
    ["storage kind", () => <StorageKindLabel kind={NEW as never} />, "unknown.storage"],
    ["voucher status", () => <VoucherStatusBadge status={NEW as never} />, "unknown.status"],
    ["transfer status", () => <TransferStatusBadge status={NEW as never} />, "unknown.status"],
    ["count status", () => <CountStatusBadge status={NEW as never} />, "unknown.status"],
    ["reorder severity", () => <SeverityBadge severity={NEW as never} />, "unknown.status"],
  ])("%s: renders 'other', not the code", (_label, make, word) => {
    let html = "";

    expect(() => {
      html = render(make());
    }).not.toThrow();
    expect(html).not.toContain(NEW);
    expect(html).toMatch(new RegExp(`${word}|Other|أخرى|آخر`));
  });

  it("a status badge with a tone it doesn't know reads as neutral", () => {
    expect(() => render(<StatusBadge status={NEW as never}>x</StatusBadge>)).not.toThrow();
  });
});
