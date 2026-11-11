import {
  useState,
} from "react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  QueryErrorState,
  useErrorToast,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  FormField,
  InfoBanner,
  Input,
  PageHeader,
  SegmentedControl,
  Skeleton,
  Switch,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  useReceiptSettings,
  useSaveReceiptSettings,
} from "./receipt-settings.api";

import {
  RECEIPT_PAPERS,
  RECEIPT_SETTINGS,
  RECEIPT_TOGGLES,
  receiptSettingsBody,
  type ReceiptPaper,
  type ReceiptSettings,
} from "./receipt-settings-logic";

/*
 * ==========================================
 * RECEIPT PRINTING — /settings/receipts (X5 §1)
 * ==========================================
 *
 * How every printed receipt and document looks:
 * the default paper (72 mm or A4), which lines
 * it shows, and the thank-you and footer texts.
 */
function ReceiptSettingsForm({ saved, canManage }: { saved: ReceiptSettings; canManage: boolean }) {
  const { t } = useTranslation("restaurant/settings");
  const save = useSaveReceiptSettings();
  const showError = useErrorToast();
  const [draft, setDraft] = useState<ReceiptSettings>(saved);
  const body = receiptSettingsBody(saved, draft);
  const changed = Object.keys(body).length > 0;
  const disabled = !canManage || save.isPending;
  const set = <K extends keyof ReceiptSettings>(key: K, value: ReceiptSettings[K]) => setDraft({ ...draft, [key]: value });

  return (
    <form
      className="space-y-5 rounded-card border border-border bg-surface p-4 sm:p-5"
      onSubmit={(event) => {
        event.preventDefault();

        if (!changed) return;

        void save
          .mutateAsync(body)
          .then(() => toast.success(t("receipts.saved")))
          .catch(showError);
      }}
    >
      {!canManage && <InfoBanner tone="neutral" title={t("receipts.readOnly")} />}
      <FormField id="receipt-paper" label={t("receipts.paper")} description={t("receipts.paperHint")}>
        <SegmentedControl
          aria-label={t("receipts.paper")}
          dir={i18n.dir()}
          disabled={disabled}
          value={draft.default_paper}
          onValueChange={(value) => set("default_paper", value as ReceiptPaper)}
          options={RECEIPT_PAPERS.map((value) => ({ value, label: t(`receipts.papers.${value}`) }))}
        />
      </FormField>

      <fieldset className="space-y-2">
        <legend className="mb-2 type-label text-fg">{t("receipts.linesTitle")}</legend>
        <div className="grid gap-2 md:grid-cols-2">
          {RECEIPT_TOGGLES.map((key) => (
            <label key={key} htmlFor={`receipt-${key}`} className="flex items-center justify-between gap-4 rounded-card border border-border p-3 type-body-sm text-fg">
              {t(`receipts.toggles.${key}`)}
              <Switch id={`receipt-${key}`} disabled={disabled} checked={draft[key]} onCheckedChange={(checked) => set(key, checked)} />
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-4 md:grid-cols-2">
        <FormField id="receipt-thanks-ar" label={t("receipts.thanksAr")}>
          <Input id="receipt-thanks-ar" dir="rtl" lang="ar" disabled={disabled} value={draft.thanks_text_ar} onChange={(event) => set("thanks_text_ar", event.target.value)} />
        </FormField>
        <FormField id="receipt-thanks-en" label={t("receipts.thanksEn")}>
          <Input id="receipt-thanks-en" dir="ltr" lang="en" disabled={disabled} value={draft.thanks_text_en} onChange={(event) => set("thanks_text_en", event.target.value)} />
        </FormField>
        <FormField id="receipt-footer" label={t("receipts.footerNote")} description={t("receipts.footerNoteHint")} className="md:col-span-2">
          <Textarea id="receipt-footer" rows={2} disabled={disabled} value={draft.footer_note} onChange={(event) => set("footer_note", event.target.value)} />
        </FormField>
      </div>

      {canManage && (
        <div className="flex flex-wrap items-center justify-end gap-3">
          <Button type="submit" disabled={!changed} isLoading={save.isPending}>
            {t("receipts.save")}
          </Button>
        </div>
      )}
    </form>
  );
}

export function ReceiptSettingsPage() {
  const { t } = useTranslation("restaurant/settings");
  const canManage = useCan(RECEIPT_SETTINGS.manage);
  const settings = useReceiptSettings();

  return (
    <section className="space-y-5">
      <PageHeader title={t("receipts.title")} description={t("receipts.description")} />
      {settings.isPending ? (
        <Skeleton className="h-64 w-full" />
      ) : settings.isError ? (
        <QueryErrorState error={settings.error} onRetry={() => void settings.refetch()} />
      ) : (
        <ReceiptSettingsForm key={settings.dataUpdatedAt} saved={settings.data} canManage={canManage} />
      )}
    </section>
  );
}
