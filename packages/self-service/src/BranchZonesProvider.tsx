import type {
  ReactNode,
} from "react";

import {
  BranchZonesContext,
  type BranchZone,
} from "./zone-context";

export function BranchZonesProvider({
  zones,
  children,
}: {
  zones: readonly BranchZone[];
  children: ReactNode;
}) {
  return (
    <BranchZonesContext.Provider value={zones}>
      {children}
    </BranchZonesContext.Provider>
  );
}
