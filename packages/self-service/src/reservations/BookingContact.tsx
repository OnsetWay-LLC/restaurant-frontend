import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Check,
  MessageCircle,
  Phone,
  Plus,
  X,
} from "lucide-react";

import {
  i18n,
  SUPPORTED_LANGUAGES,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  buttonVariants,
  Select,
  Sheet,
  SheetBody,
  SheetContent,
  SheetFooter,
  Textarea,
} from "@onsetway/ui";

import {
  bookingValues,
  fillMessage,
  fromDisplay,
  hasToken,
  removeToken,
  toDisplay,
  type MessageField,
  MESSAGE_FIELDS,
  MESSAGE_MAX,
  MESSAGE_PRESETS,
  telLink,
  spacedToken,
  whatsappLink,
  type MessagePreset,
  type MessageValues,
} from "./message";

import {
  useBranchMessage,
  useRestaurantName,
} from "./message.api";

// the texts live in the always-loaded "common" namespace, under bookingMessage
const NS = "common";
const PREFIX = "bookingMessage";

/*
 * A ready message in one of the 9 languages
 * (with its {fields}).
 */
/*
 * The message's language may differ from the
 * screen's: load its texts first (the ready
 * messages, "4 people"…), then show them.
 */
export function useMessageLanguage(language: string): boolean {
  const ready = () => i18n.hasResourceBundle(language, NS);
  const [, setLoaded] = useState(0);

  useEffect(() => {
    if (ready()) return;

    let stop = false;

    void i18n
      .loadLanguages(language)
      .then(() => i18n.loadNamespaces(NS))
      .finally(() => {
        if (!stop) setLoaded((count) => count + 1);
      });

    return () => {
      stop = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language]);

  return ready();
}

export const presetText = (preset: MessagePreset, language: string) => i18n.getFixedT(language, NS, PREFIX)(`presets.${preset}.text`) as string;

/*
 * ==========================================
 * THE MESSAGE EDITOR (settings and sending)
 * ==========================================
 *
 * Ready messages to start from (in the chosen
 * language), buttons that drop the guest's
 * details in where the cursor is, the text
 * itself, and how the guest will read it.
 */
export function MessageComposer({
  language,
  onLanguage,
  text,
  onText,
  preview,
  idPrefix,
}: {
  language: string;
  onLanguage: (language: string) => void;
  text: string;
  onText: (text: string) => void;
  preview: MessageValues;
  idPrefix: string;
}) {
  const { t } = useTranslation(NS, { keyPrefix: PREFIX });
  const box = useRef<HTMLTextAreaElement>(null);
  const loaded = useMessageLanguage(language);

  // the fields in the person's own words inside the box ({name} ↔ {اسم الضيف})
  const labels = Object.fromEntries(MESSAGE_FIELDS.map((field) => [field, t(`fields.${field}`)])) as Record<MessageField, string>;
  const display = toDisplay(text, labels);

  const insert = (field: MessageField) => {
    const area = box.current;
    const start = area?.selectionStart ?? display.length;
    const end = area?.selectionEnd ?? display.length;
    const piece = spacedToken(display.slice(0, start), `{${labels[field]}}`, display.slice(end));
    const next = `${display.slice(0, start)}${piece}${display.slice(end)}`.slice(0, MESSAGE_MAX);

    onText(fromDisplay(next, labels));
    window.requestAnimationFrame(() => {
      area?.focus();
      area?.setSelectionRange(start + piece.length, start + piece.length);
    });
  };

  // a field in the message: pressing takes it out (every copy); not in it: adds it once
  const toggle = (field: MessageField) => (hasToken(text, field) ? onText(removeToken(text, field)) : insert(field));

  const shown = fillMessage(text, preview);

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="type-label font-semibold text-fg">{t("composer.ready")}</p>
          <div className="w-40">
            <Select
              aria-label={t("composer.language")}
              dir={i18n.dir()}
              value={language}
              onValueChange={onLanguage}
              options={SUPPORTED_LANGUAGES.map((entry) => ({ value: entry.code, label: entry.nativeName }))}
            />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {MESSAGE_PRESETS.map((preset) => {
            // the ready message in use (the text is exactly it): filled, with a tick
            const on = loaded && text.trim() === presetText(preset, language).trim();

            return (
              <Button key={preset} type="button" size="sm" variant={on ? "primary" : "outline"} aria-pressed={on} disabled={!loaded} onClick={() => onText(presetText(preset, language))}>
                {on && <Check aria-hidden="true" className="size-3.5" />}
                {t(`presets.${preset}.label`)}
              </Button>
            );
          })}
          {loaded && text.trim() && !MESSAGE_PRESETS.some((preset) => text.trim() === presetText(preset, language).trim()) && (
            // edited or written by hand
            <span className="inline-flex h-8 items-center gap-1 rounded-button border border-brand-primary bg-brand-soft px-3 type-caption font-semibold text-brand-primary">
              <Check aria-hidden="true" className="size-3.5" />
              {t("composer.custom")}
            </span>
          )}
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor={`${idPrefix}-text`} className="type-label font-semibold text-fg">
          {t("composer.text")}
        </label>
        <Textarea
          ref={box}
          id={`${idPrefix}-text`}
          rows={6}
          maxLength={MESSAGE_MAX}
          dir={SUPPORTED_LANGUAGES.find((entry) => entry.code === language)?.direction === "rtl" ? "rtl" : "ltr"}
          lang={language}
          value={display}
          placeholder={loaded ? toDisplay(presetText("formal", language), labels) : ""}
          onChange={(event) => onText(fromDisplay(event.target.value, labels))}
        />
        <p className="type-caption text-fg-secondary">{t("composer.fieldsHint")}</p>
        <div className="flex flex-wrap gap-1.5">
          {MESSAGE_FIELDS.map((field) => {
            const on = hasToken(text, field);

            return (
              <button
                key={field}
                type="button"
                aria-pressed={on}
                aria-label={t(on ? "composer.removeField" : "composer.addField", { field: labels[field] })}
                onClick={() => toggle(field)}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 type-caption font-medium transition-colors ${on ? "border-brand-primary bg-brand-soft text-brand-primary" : "border-border bg-surface-muted text-fg hover:border-brand-primary"}`}
              >
                {on ? <Check aria-hidden="true" className="size-3.5" /> : <Plus aria-hidden="true" className="size-3.5" />}
                {labels[field]}
                {on && <X aria-hidden="true" className="size-3.5 opacity-70" />}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-1.5">
        <p className="type-label font-semibold text-fg">{t("composer.preview")}</p>
        <p dir="auto" lang={language} className="whitespace-pre-wrap rounded-card border border-brand-primary/40 bg-brand-soft p-3 type-body-sm text-fg">
          {shown || t("composer.empty")}
        </p>
      </div>
    </div>
  );
}

export interface ContactBooking {
  name: string;
  phone: string;
  partySize: number;
  startsAt: string;
  code: string;
  table: string | null;
}

/*
 * ==========================================
 * CALL / WHATSAPP — next to a booking
 * ==========================================
 *
 * Call: the device dials. WhatsApp: the branch's
 * message (else the formal ready one) filled for
 * this guest, editable, then opened in WhatsApp
 * on this device — staff press send there.
 */
export function BookingContact({ booking, branchId, compact = false, countryCode = "962" }: { booking: ContactBooking; branchId: string; compact?: boolean; countryCode?: string }) {
  const { t } = useTranslation(NS, { keyPrefix: PREFIX });
  const [open, setOpen] = useState(false);
  const dial = telLink(booking.phone);
  const canMessage = Boolean(whatsappLink(booking.phone, "", countryCode));

  if (!booking.phone) return <span className="type-caption text-fg-muted">{t("contact.noPhone")}</span>;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {dial && (
        <a href={dial} aria-label={t("contact.callNamed", { name: booking.name || booking.phone })} className={buttonVariants({ size: compact ? "sm" : "md", variant: "outline" })}>
          <Phone aria-hidden="true" className="size-4" />
          {t("contact.call")}
        </a>
      )}
      {canMessage && (
        <Button size={compact ? "sm" : "md"} variant="outline" className="border-success/50 text-success hover:bg-success/10" onClick={() => setOpen(true)} aria-label={t("contact.whatsappNamed", { name: booking.name || booking.phone })}>
          <MessageCircle aria-hidden="true" className="size-4" />
          {t("contact.whatsapp")}
        </Button>
      )}
      {open && <WhatsAppSheet booking={booking} branchId={branchId} countryCode={countryCode} onClose={() => setOpen(false)} />}
    </div>
  );
}

function WhatsAppSheet({ booking, branchId, countryCode, onClose }: { booking: ContactBooking; branchId: string; countryCode: string; onClose: () => void }) {
  const { t } = useTranslation(NS, { keyPrefix: PREFIX });
  const saved = useBranchMessage(branchId);
  const [language, setLanguage] = useState(() => saved.data?.language ?? i18n.resolvedLanguage ?? "ar");
  const [text, setText] = useState<string | null>(null);
  const loaded = useMessageLanguage(language);
  const restaurant = useRestaurantName(language);
  const values = bookingValues(booking, restaurant, language, (count) => i18n.getFixedT(language, NS, PREFIX)("people", { count }) as string);
  // the branch's own message until the person edits or picks another
  const current = text ?? (saved.data?.template || (loaded ? presetText("formal", language) : ""));
  const message = fillMessage(current, values);
  const link = whatsappLink(booking.phone, message, countryCode);

  return (
    <Sheet open onOpenChange={(value) => !value && onClose()}>
      <SheetContent size="md" title={t("sheet.title", { name: booking.name || booking.phone })} description={t("sheet.description")} closeLabel={t("sheet.close")}>
        <SheetBody>
          <MessageComposer idPrefix="booking-wa" language={language} onLanguage={setLanguage} text={current} onText={setText} preview={values} />
        </SheetBody>
        <SheetFooter className="flex-col items-stretch sm:flex-row sm:items-center sm:justify-between">
          <p className="type-caption text-fg-secondary" dir="ltr">
            {booking.phone}
          </p>
          <a
              href={link ?? undefined}
              className={`${buttonVariants({ size: "md" })} bg-success text-white hover:bg-success/90 aria-disabled:pointer-events-none aria-disabled:opacity-50`}
              target="_blank"
              rel="noreferrer"
              aria-disabled={!link || !message}
              onClick={(event) => {
                if (!link || !message) event.preventDefault();
                else onClose();
              }}
            >
              <MessageCircle aria-hidden="true" className="size-4" />
              {t("sheet.send")}
            </a>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
