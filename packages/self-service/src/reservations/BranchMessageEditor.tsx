import {
  useState,
} from "react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  Skeleton,
  toast,
} from "@onsetway/ui";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  bookingValues,
} from "./message";

import {
  useBranchMessage,
  useRestaurantName,
  useSaveBranchMessage,
} from "./message.api";

import {
  MessageComposer,
  presetText,
} from "./BookingContact";

// the texts live in the always-loaded "common" namespace, under bookingMessage
const NS = "common";
const PREFIX = "bookingMessage";

/*
 * ==========================================
 * THE BRANCH'S WHATSAPP MESSAGE (booking settings)
 * ==========================================
 *
 * Whoever manages the booking settings writes
 * the message staff send to confirm a booking —
 * or starts from a ready one — and sees it as a
 * guest would (a sample guest, the restaurant's
 * name from the menu identity).
 */
export function BranchMessageEditor({ branchId }: { branchId: string }) {
  const { t } = useTranslation(NS, { keyPrefix: PREFIX });
  const saved = useBranchMessage(branchId);
  const save = useSaveBranchMessage();
  const showError = useErrorToast();
  const [language, setLanguage] = useState<string | null>(null);
  const [text, setText] = useState<string | null>(null);
  const lang = language ?? saved.data?.language ?? i18n.resolvedLanguage ?? "ar";
  const current = text ?? saved.data?.template ?? "";
  const restaurant = useRestaurantName(lang, t("sample.restaurant"));
  const tomorrow = new Date(Date.now() + 86_400_000);

  tomorrow.setHours(20, 0, 0, 0);

  const sample = bookingValues(
    { name: t("sample.name"), phone: "+962 79 123 4567", partySize: 4, startsAt: tomorrow.toISOString(), code: "617356", table: t("sample.table") },
    restaurant,
    lang,
    (count) => i18n.getFixedT(lang, NS, PREFIX)("people", { count }) as string,
  );
  const dirty = text !== null || language !== null;

  if (saved.isPending) return <Skeleton className="h-64 w-full" />;

  return (
    <section className="space-y-3 rounded-card border border-border p-4">
      <div>
        <h3 className="type-section-title text-fg">{t("settings.title")}</h3>
        <p className="type-caption text-fg-secondary">{t("settings.hint")}</p>
      </div>

      <MessageComposer idPrefix="branch-wa" language={lang} onLanguage={setLanguage} text={current} onText={setText} preview={sample} />

      {!current.trim() && <p className="type-caption text-fg-secondary">{t("settings.default", { preset: t("presets.formal.label") })}</p>}

      <div className="flex flex-wrap justify-end gap-2">
        {current.trim() && (
          <Button type="button" variant="ghost" onClick={() => setText(presetText("formal", lang))}>
            {t("settings.reset")}
          </Button>
        )}
        <Button
          type="button"
          disabled={!dirty || save.isPending}
          isLoading={save.isPending}
          onClick={() => {
            void save
              .mutateAsync({ branchId, message: { template: current.trim(), language: lang } })
              .then(() => {
                setText(null);
                setLanguage(null);
                toast.success(t("settings.saved"));
              })
              .catch(showError);
          }}
        >
          {t("settings.save")}
        </Button>
      </div>
    </section>
  );
}
