import {
  useOutletContext,
} from "react-router-dom";

import type {
  LinkStatus,
  MeToday,
} from "@onsetway/self-service";

import type {
  useSelf,
} from "../../app/self-service/use-self";

/*
 * What every «My account» section gets from
 * the layout: one GET /attendance/me/today
 * for all of them.
 */
export interface AccountContext {
  me: MeToday | null;
  link: LinkStatus;
  today: ReturnType<typeof useSelf>["today"];
}

export function useAccount(): AccountContext {
  return useOutletContext<AccountContext>();
}
