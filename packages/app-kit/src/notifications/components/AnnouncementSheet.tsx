import {
  Megaphone,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  Sheet,
  SheetBody,
  SheetClose,
  SheetContent,
  SheetFooter,
} from "@onsetway/ui";

import {
  announcementText,
} from "../notification-logic";

import type {
  AppNotification,
} from "../notifications.types";

/*
 * ==========================================
 * ONE ANNOUNCEMENT (contract N-5 §3)
 * ==========================================
 *
 * The bell shows the first lines; opening it
 * reads it whole, here: its title, who sent it
 * and when, and the text as written (line
 * breaks kept). Nothing to load — it all comes
 * with the notification.
 */
export function AnnouncementSheet({
  notification: n,
  onOpenChange,
}: {
  notification: AppNotification;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "notifications",
    );

  const text =
    announcementText(n);

  const when =
    new Intl.DateTimeFormat(i18n.resolvedLanguage ?? "en", { dateStyle: "full", timeStyle: "short" }).format(new Date(n.createdAt));

  return (
    <Sheet
      open
      onOpenChange={onOpenChange}
    >
      <SheetContent
        size="sm"
        title={text?.title ?? t("types.announcement.published.title")}
        // Name and date isolated: a Latin name doesn't turn an Arabic line around.
        description={n.actor ? t("announcement.from", { name: `⁨${n.actor.name}⁩`, when: `⁨${when}⁩` }) : when}
        closeLabel={t("panel.close")}
      >
        <SheetBody className="space-y-4">
          <span className="inline-flex size-10 items-center justify-center rounded-full bg-brand-soft text-brand-primary">
            <Megaphone
              aria-hidden="true"
              className="size-5"
            />
          </span>
          <p
            dir="auto"
            className="whitespace-pre-line text-start type-body text-fg"
          >
            {text?.body}
          </p>
        </SheetBody>
        <SheetFooter>
          <SheetClose asChild>
            <Button variant="outline">{t("announcement.close")}</Button>
          </SheetClose>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
