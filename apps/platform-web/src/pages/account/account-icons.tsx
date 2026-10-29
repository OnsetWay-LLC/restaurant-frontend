import type {
  ReactNode,
} from "react";

import {
  CalendarDays,
  Fingerprint,
  HandCoins,
  House,
  Inbox,
  ReceiptText,
  ScrollText,
  ShieldCheck,
} from "lucide-react";

import type {
  AccountSectionKey,
} from "./account-sections";

/*
 * One icon per «My account» section: the top
 * pill bar and each section's title use the
 * same one.
 */
export const SECTION_ICON: Record<AccountSectionKey, ReactNode> = {
  home: <House />,
  schedule: <CalendarDays />,
  attendance: <Fingerprint />,
  requests: <Inbox />,
  advances: <HandCoins />,
  payslips: <ReceiptText />,
  statement: <ScrollText />,
  security: <ShieldCheck />,
};
