import { useSyncExternalStore } from "react";

import {
  getAccessProfileState,
  subscribeAccessProfile,
} from "./access-profile.store";

/*
 * ==========================================
 * USE ACCESS PROFILE
 * ==========================================
 */
export function useAccessProfile() {
  return useSyncExternalStore(
    subscribeAccessProfile,
    getAccessProfileState,
    getAccessProfileState,
  );
}
