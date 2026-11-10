import {
  useEffect,
  useState,
} from "react";

import {
  listPrinters,
  type Printer,
} from "./kds-tickets";

/*
 * The branch's active kitchen printers (empty
 * when not allowed).
 */
export function usePrinters(branchId: string) {
  const [printers, setPrinters] = useState<Printer[] | null>(null);

  useEffect(() => {
    let stop = false;

    listPrinters(branchId)
      .then((rows) => !stop && setPrinters(rows.filter((row) => row.is_active)))
      .catch(() => !stop && setPrinters([]));

    return () => {
      stop = true;
    };
  }, [branchId]);

  return printers;
}
