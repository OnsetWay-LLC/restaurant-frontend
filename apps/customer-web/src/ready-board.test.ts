import {
  describe,
  expect,
  it,
} from "vitest";

import {
  BOARD_FLASH_MS,
  BOARD_MAX_SHOWN,
  branchIdOf,
  capList,
  EMPTY_BOARD,
  isFlashing,
  newlyReady,
  nextBoard,
  orderReady,
  readBoard,
  type BoardReply,
} from "./ready-board-logic";

const reply = (ready: string[], preparing: string[] = []): BoardReply => ({ branchId: "b", ready, preparing, generatedAt: null });

describe("reading the board reply", () => {
  it("turns numbers into text, drops blanks and repeats", () => {
    const board = readBoard({ branch_id: "b1", ready: [12, "12", " 7 ", "", null], preparing: [3, 4], generated_at: "2026-11-19T10:00:00Z" });

    expect(board).toEqual({ branchId: "b1", ready: ["12", "7"], preparing: ["3", "4"], generatedAt: "2026-11-19T10:00:00Z" });
  });

  it("never shows a number in both columns", () => {
    expect(readBoard({ ready: [5], preparing: [5, 6] }).preparing).toEqual(["6"]);
  });

  it("survives an odd reply", () => {
    expect(readBoard(null)).toEqual({ branchId: "", ready: [], preparing: [], generatedAt: null });
    expect(readBoard({ ready: "x" }).ready).toEqual([]);
  });
});

describe("branch from the public menu", () => {
  it("reads branch.id or branch_id when it is a uuid", () => {
    const id = "3f2b6c1e-8a4d-4f0e-9b7a-1c2d3e4f5a6b";

    expect(branchIdOf({ branch: { id, code: "AB01" } })).toBe(id);
    expect(branchIdOf({ branch_id: id })).toBe(id);
    expect(branchIdOf({ branch: { id: "AB01" } })).toBeNull();
    expect(branchIdOf(null)).toBeNull();
  });
});

describe("newly ready numbers", () => {
  it("finds nothing on the first reply (no chime when the screen starts)", () => {
    expect(newlyReady(EMPTY_BOARD, ["1", "2"])).toEqual([]);
  });

  it("finds the numbers not seen before", () => {
    const first = nextBoard(EMPTY_BOARD, reply(["1"], ["2", "3"]), 1000).state;

    expect(newlyReady(first, ["1", "2"])).toEqual(["2"]);
  });

  it("counts a number again after it was collected and came back", () => {
    let state = nextBoard(EMPTY_BOARD, reply(["1"]), 0).state;

    state = nextBoard(state, reply([]), 4000).state;

    expect(nextBoard(state, reply(["1"]), 8000).fresh).toEqual(["1"]);
  });
});

describe("ordering and flashing", () => {
  it("puts the newest ready first and keeps server order for ties", () => {
    expect(orderReady(["a", "b", "c"], { a: 1, b: 5, c: 1 })).toEqual(["b", "a", "c"]);
  });

  it("flashes a just-ready number for the flash time, then stops", () => {
    let step = nextBoard(EMPTY_BOARD, reply(["1"], ["2"]), 0);

    step = nextBoard(step.state, reply(["1", "2"]), 4000);

    expect(step.fresh).toEqual(["2"]);
    expect(step.state.ready).toEqual(["2", "1"]);
    expect(step.state.preparing).toEqual([]);
    expect(isFlashing(step.state, "2", 5000)).toBe(true);
    expect(isFlashing(step.state, "1", 5000)).toBe(false);
    expect(isFlashing(step.state, "2", 4000 + BOARD_FLASH_MS + 1)).toBe(false);

    const later = nextBoard(step.state, reply(["1", "2"]), 4000 + BOARD_FLASH_MS + 1).state;

    expect(later.flashUntil).toEqual({});
    expect(later.ready).toEqual(["2", "1"]);
  });
});

describe("caps", () => {
  it("shows at most 24 and counts the rest", () => {
    const many = Array.from({ length: 30 }, (_, index) => String(index + 1));
    const { shown, more } = capList(many);

    expect(BOARD_MAX_SHOWN).toBe(24);
    expect(shown).toHaveLength(24);
    expect(shown[0]).toBe("1");
    expect(more).toBe(6);
  });

  it("has nothing more when the list fits", () => {
    expect(capList(["1", "2"], 5)).toEqual({ shown: ["1", "2"], more: 0 });
    expect(capList(["1"], -1)).toEqual({ shown: [], more: 1 });
  });
});
