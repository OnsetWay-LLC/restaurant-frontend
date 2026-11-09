import {
  useTranslation,
} from "@onsetway/i18n";

import {
  QueryClientProvider,
} from "@tanstack/react-query";

import {
  Toaster,
} from "@onsetway/ui";

import {
  PosApp,
} from "./pos/PosApp";

import {
  posQueryClient,
} from "./pos/query-client";

/*
 * ==========================================
 * POS
 * ==========================================
 *
 * No platform sign-in up front: a registered
 * device opens on the PIN pad (TerminalGate).
 */
export default function App() {
  const {
    t: tCommon,
  } =
    useTranslation(
      "common",
    );

  return (
    <QueryClientProvider client={posQueryClient}>
      <PosApp />
      <Toaster closeLabel={tCommon("overlay.dismissNotification")} />
    </QueryClientProvider>
  );
}
