import {
  Controller,
  useWatch,
} from "react-hook-form";

import {
  Copy,
  LayoutTemplate,
  Lock,
  SquareDashed,
  TriangleAlert,
  Sparkles,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  InfoBanner,
  Input,
  SelectableCardGroup,
  toast,
} from "@onsetway/ui";

import {
  fieldErrorText,
  useServerForm,
} from "@onsetway/app-kit";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  bookSetupOptions,
  initializeBookSchema,
  initializeBookValues,
  toInitializeBody,
  type InitializeBookValues,
} from "../accounting-logic";

import {
  useInitializeBook,
} from "../accounting.queries";

import {
  BOOK_MODES,
  ROOT_TYPES,
  type Book,
  type BookMode,
} from "../accounting.types";

const MODE_ICON: Record<BookMode, typeof Sparkles> = {
  auto: Sparkles,
  semi: LayoutTemplate,
  scratch: SquareDashed,
};

/*
 * ==========================================
 * OPEN A BOOK'S CHART (§3)
 * ==========================================
 *
 * POST /accounting/books/:branchId/initialize
 * (acc.coa-mode.choose, whole restaurant).
 *
 * Branch, when the mother is "semi" or
 * "from scratch":
 *   ○ A linked copy of the head office
 *     (changes there reach it)
 *   ○ Its own chart
 * Mode (once, never changed):
 *   ○ Automatic  ○ Semi-automatic  ○ From scratch
 * From scratch → the number of each of the 7
 * types (1–6 digits, no leading 0, all
 * different).
 * The mother picks; a branch starts on the
 * mother's mode.
 */
export function InitializeBookSheet({
  book,
  mother,
  onOpenChange,
}: {
  book: Book;
  mother: Book | null;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  const initialize =
    useInitializeBook();

  const options =
    bookSetupOptions(book, mother);

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<InitializeBookValues>({
      schema: initializeBookSchema,
      defaultValues: initializeBookValues(book),
      fieldCodes: {
        ACC_ROOT_CODES_INVALID: "rootCodes.1",
      },
    });

  const {
    errors,
    isSubmitting,
  } =
    form.formState;

  const copy =
    useWatch({ control: form.control, name: "copy" });

  const mode =
    useWatch({ control: form.control, name: "mode" });

  const onSubmit =
    submit(async (values) => {
      await initialize.mutateAsync({ branchId: book.branchId, body: toInitializeBody(book, values) });

      toast.success(t("books.opened", { name: book.branchName }));
      onOpenChange(false);
    });

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("books.openTitle", { name: book.branchName })}
      description={book.isMother ? t("books.openMotherDescription") : t("books.openBranchDescription")}
      submitLabel={t("books.open")}
      isSubmitting={isSubmitting}
      isDirty
      alert={alert}
      onSubmit={onSubmit}
      size="md"
    >
      {options.canCopy && (
        <Controller
          control={form.control}
          name="copy"
          render={({ field }) => (
            <fieldset className="space-y-2">
              <legend className="type-label font-medium text-fg">{t("books.source")}</legend>
              <SelectableCardGroup
                aria-label={t("books.source")}
                dir={i18n.dir()}
                value={field.value ? "copy" : "own"}
                onValueChange={(value) => field.onChange(value === "copy")}
                className="grid gap-3 sm:grid-cols-2"
                options={[
                  {
                    value: "copy",
                    title: (
                      <span className="inline-flex items-center gap-2">
                        <Copy
                          aria-hidden="true"
                          className="size-4 text-brand-primary"
                        />
                        {t("books.copy")}
                      </span>
                    ),
                    description: t("books.copyHint"),
                  },
                  {
                    value: "own",
                    title: t("books.own"),
                    description: t("books.ownHint"),
                  },
                ]}
              />
            </fieldset>
          )}
        />
      )}

      {!copy && (
        <Controller
          control={form.control}
          name="mode"
          render={({ field }) => (
            <fieldset className="space-y-2">
              <legend className="type-label font-medium text-fg">{t("books.mode")}</legend>
              <SelectableCardGroup
                aria-label={t("books.mode")}
                dir={i18n.dir()}
                value={field.value}
                onValueChange={(value) => field.onChange(value as BookMode)}
                className="grid gap-3"
                options={BOOK_MODES.map((value) => {
                  const Icon = MODE_ICON[value];

                  return {
                    value,
                    title: (
                      <span className="inline-flex items-center gap-2">
                        <Icon
                          aria-hidden="true"
                          className="size-4 text-brand-primary"
                        />
                        {t(`books.modes.${value}`)}
                        {!book.isMother && value === book.defaultMode && (
                          <span className="type-caption font-normal text-fg-muted">{t("books.likeMother")}</span>
                        )}
                      </span>
                    ),
                    description: t(`books.modeHint.${value}`),
                  };
                })}
              />
              {errors.mode && <p className="type-caption text-danger">{fieldErrorText(errors.mode, t)}</p>}
            </fieldset>
          )}
        />
      )}

      {!copy && mode === "scratch" && (
        <fieldset className="space-y-3">
          <legend className="type-label font-medium text-fg">{t("books.rootCodes")}</legend>
          <p className="type-caption text-fg-secondary">{t("books.rootCodesHint")}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {ROOT_TYPES.map((type) => (
              <FormField
                key={type}
                id={`book-root-${type}`}
                label={t(`books.rootTypes.${type}`)}
                error={fieldErrorText(errors.rootCodes?.[type], t)}
              >
                <Input
                  id={`book-root-${type}`}
                  dir="ltr"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={6}
                  className="font-mono"
                  {...form.register(`rootCodes.${type}`)}
                />
              </FormField>
            ))}
          </div>
        </fieldset>
      )}

      {copy && (
        <InfoBanner
          tone="info"
          icon={<Copy />}
          title={t("books.copyNote", { mode: t(`books.modes.${mother?.mode ?? "semi"}`) })}
        />
      )}

      <InfoBanner
        tone="warning"
        icon={copy ? <Lock /> : <TriangleAlert />}
        title={t("books.once")}
      />
    </FormSheet>
  );
}
