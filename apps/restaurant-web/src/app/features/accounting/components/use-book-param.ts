import {
  useCallback,
} from "react";

import {
  useSearchParams,
} from "react-router-dom";

import {
  pickBook,
} from "../accounting-logic";

import {
  useBooks,
} from "../accounting.queries";

import type {
  Book,
} from "../accounting.types";

/*
 * ==========================================
 * WHICH BOOK (§0, §3)
 * ==========================================
 *
 * Every accounting screen works on one book:
 * the mother's (head office) or a branch's.
 * The choice lives in the address (?book=…)
 * so a link or a refresh keeps it; no
 * ?book = the mother's. Only open books are
 * offered, and only the ones the user sees
 * (a branch accountant sees their branch's).
 */
export function useBookParam(enabled = true) {
  const [
    params,
    setParams,
  ] =
    useSearchParams();

  const books =
    useBooks(enabled);

  const all =
    books.data ?? [];

  const book =
    pickBook(all, params.get("book"));

  const setBook =
    useCallback(
      (next: Book) => {
        setParams(
          (current) => {
            const out = new URLSearchParams(current);

            if (next.isMother) {
              out.delete("book");
            } else {
              out.set("book", next.branchId);
            }

            /*
             * A different book: the old
             * account, page… don't apply.
             */
            out.delete("page");
            out.delete("account");

            return out;
          },
          { replace: true },
        );
      },
      [setParams],
    );

  return {
    books,
    book,
    bookId: book?.branchId ?? null,
    openBooks: all.filter((item) => item.initialized),
    mother: all.find((item) => item.isMother) ?? null,
    setBook,
  };
}
