import {
  CheckCircle2,
  MessageSquareWarning,
  Plus,
  Scale,
  Trash2,
} from "lucide-react";

import {
  Controller,
  useFieldArray,
  useWatch,
} from "react-hook-form";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  Combobox,
  FormField,
  IconButton,
  InfoBanner,
  Input,
  Switch,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  todayDay,
} from "../../../lib/calendar-day";

import {
  useMoney,
} from "../../../lib/money";

import {
  useServerForm,
} from "../../../lib/use-server-form";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  fieldErrorText,
} from "../../security/users/components/field-error";

import {
  emptyLine,
  entryBalance,
  entryFormSchema,
  entryToForm,
  LINE_ERROR_CODES,
  LINES_MAX,
  LINES_MIN,
  toSaveEntryRequest,
  type EntryFormValues,
} from "../accounting-logic";

import {
  usePostableAccounts,
  useSaveEntry,
} from "../accounting.queries";

import type {
  JournalEntry,
} from "../accounting.types";

import {
  AccountPicker,
} from "../components/accounting-ui";

/*
 * ==========================================
 * JOURNAL ENTRY — NEW / EDIT DRAFT (§7.4–7.5)
 * ==========================================
 *
 * POST /accounting/journal-entries → a draft
 * with a new number; PATCH …/:id (drafts
 * only; lines sent = all lines replaced).
 * acc.journal-entry.create.
 *
 *  Date*  [2026-10-04]   Description […]
 *  #  Account*          Debit   Credit  Branch  Note  🗑
 *  1  1102 · Bank       500
 *  2  1101 · Cash               500
 *  [+ Add line]
 *  ─────────────────────────────────────
 *  Debit 500.000 · Credit 500.000 · ✓ Balanced
 *
 * - each line: an active leaf account and
 *   ONE amount (typing a debit clears the
 *   credit); 2–200 lines
 * - the bar turns red with the difference
 *   and Save stays off until it balances
 *   (the server checks too)
 * - a line the server rejects (line_index)
 *   is marked; a closed / locked period
 *   marks the date
 * - a rejected draft shows why on top
 *
 * Mounted per opening.
 */
export function JournalEntryFormSheet({
  entry,
  bookId,
  onOpenChange,
  onSaved,
}: {
  entry?: JournalEntry;

  /*
   * A new entry goes to the book on screen;
   * all its lines from that book (§7.4).
   */
  bookId?: string | null;
  onOpenChange: (open: boolean) => void;
  onSaved?: (entry: JournalEntry) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  const {
    t: tErrors,
  } =
    useTranslation(
      "errors",
    );

  const money =
    useMoney();

  const {
    branches,
  } =
    useBranchContext();

  const accounts =
    usePostableAccounts(true, entry?.bookId ?? bookId);

  const save =
    useSaveEntry(entry?.id);

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<EntryFormValues>({
      schema:
        entryFormSchema,
      defaultValues: entry
        ? entryToForm(entry)
        : {
            date: todayDay(),
            description: "",
            isOpening: false,
            lines: [
              emptyLine(),
              emptyLine(),
            ],
          },
      fieldCodes: {
        INVALID_ENTRY_DATE:
          "date",
        OPENING_ENTRY_EXISTS:
          "isOpening",
        OPENING_BALANCE_SHEET_ONLY:
          "lines",
        JOURNAL_ENTRY_MIXED_BOOKS:
          "lines",
        PERIOD_CLOSED:
          "date",
        PERIOD_LOCKED:
          "date",
        FISCAL_YEAR_NOT_CONFIGURED:
          "date",
      },
    });

  const lines =
    useFieldArray({
      control:
        form.control,
      name: "lines",
      keyName: "fieldKey",
    });

  const values =
    useWatch({
      control:
        form.control,
    }) as EntryFormValues;

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  const balance =
    entryBalance(
      values.lines ?? [],
    );

  const unbalanced =
    balance.difference !==
    "0.0000";

  /*
   * Nothing typed yet: neither red nor
   * "balanced".
   */
  const empty =
    !unbalanced &&
    !balance.balanced;

  const linesMessage =
    errors.lines?.root?.message ??
    errors.lines?.message;

  const onSubmit =
    submit(
      async (form_) => {
        try {
          const saved =
            await save.mutateAsync(
              toSaveEntryRequest(
                form_,
              ),
            );

          toast.success(
            entry
              ? t("entries.form.updated", {
                  number: saved.number,
                })
              : t("entries.form.created", {
                  number: saved.number,
                }),
          );

          onSaved?.(saved);
          onOpenChange(false);
        } catch (error) {
          /*
           * §7.8: line_index (from 0) names
           * the line to mark.
           */
          const apiError =
            toApiError(error);

          const index =
            Number(
              apiError.data.line_index,
            );

          if (
            apiError.code &&
            LINE_ERROR_CODES.has(
              apiError.code,
            ) &&
            Number.isInteger(index) &&
            index >= 0 &&
            index < form_.lines.length
          ) {
            const field =
              apiError.code ===
              "BRANCH_NOT_FOUND"
                ? "branchId"
                : apiError.code ===
                    "INVALID_JOURNAL_LINE"
                  ? "debit"
                  : "accountId";

            form.setError(
              `lines.${index}.${field}`,
              {
                type: "server",
                message: tErrors(
                  `server.${apiError.code}`,
                ),
              },
              {
                shouldFocus: true,
              },
            );
          }

          throw error;
        }
      },
    );

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={
        entry
          ? t("entries.form.editTitle", {
              number: entry.number,
            })
          : t("entries.form.newTitle")
      }
      description={t(
        "entries.form.description",
      )}
      submitLabel={t(
        "entries.form.saveDraft",
      )}
      submitDisabled={unbalanced}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="lg"
    >
      {entry?.rejectionReason && (
        <InfoBanner
          tone="warning"
          icon={<MessageSquareWarning />}
          title={t("entries.form.rejectedTitle")}
          description={entry.rejectionReason}
        />
      )}

      <div className="grid gap-4 sm:grid-cols-[minmax(0,12rem)_1fr]">
        <FormField
          id="entry-date"
          label={t("entries.fields.date")}
          required
          error={fieldErrorText(
            errors.date,
            t,
          )}
        >
          <Input
            id="entry-date"
            type="date"
            isInvalid={Boolean(
              errors.date,
            )}
            {...form.register("date")}
          />
        </FormField>

        <FormField
          id="entry-description"
          label={t("entries.fields.description")}
          error={fieldErrorText(
            errors.description,
            t,
          )}
        >
          <Textarea
            id="entry-description"
            rows={1}
            maxLength={500}
            {...form.register(
              "description",
            )}
          />
        </FormField>
      </div>

      {!entry && (
        <Controller
          control={form.control}
          name="isOpening"
          render={({ field }) => (
            <label className="flex items-start justify-between gap-4 rounded-card border border-border p-3.5">
              <span>
                <span className="block type-body-sm font-medium text-fg">{t("entries.form.opening.title")}</span>
                <span className="block type-caption text-fg-secondary">{t("entries.form.opening.hint")}</span>
              </span>
              <Switch
                aria-label={t("entries.form.opening.title")}
                checked={field.value}
                onCheckedChange={field.onChange}
              />
            </label>
          )}
        />
      )}

      <section
        aria-labelledby="entry-lines"
        className="space-y-3"
      >
        <div className="flex items-center justify-between gap-3">
          <h3
            id="entry-lines"
            className="type-body-sm font-semibold text-fg"
          >
            {t("entries.form.lines", {
              count:
                lines.fields.length,
            })}
          </h3>
          <p className="type-caption text-fg-muted">
            {t("entries.form.linesHint")}
          </p>
        </div>

        <ol className="space-y-3">
          {lines.fields.map(
            (field, index) => {
              const lineErrors =
                errors.lines?.[index];

              return (
                <li
                  key={field.fieldKey}
                  className={`
                    grid
                    gap-3
                    rounded-card
                    border
                    p-3
                    md:grid-cols-[2rem_minmax(0,1.6fr)_minmax(0,0.7fr)_minmax(0,0.7fr)]
                    ${
                      lineErrors
                        ? "border-danger/40 bg-danger/5"
                        : "border-border bg-surface"
                    }
                  `}
                >
                  <span className="hidden pt-8 text-center type-caption font-semibold text-fg-muted md:block">
                    {index + 1}
                  </span>

                  <Controller
                    control={form.control}
                    name={`lines.${index}.accountId`}
                    render={({ field: account }) => (
                      <FormField
                        id={`line-${index}-account`}
                        label={t("entries.fields.account", {
                          number: index + 1,
                        })}
                        required
                        error={fieldErrorText(
                          lineErrors?.accountId,
                          t,
                        )}
                      >
                        <AccountPicker
                          id={`line-${index}-account`}
                          accounts={
                            accounts.data ?? []
                          }
                          value={account.value}
                          onChange={
                            account.onChange
                          }
                          onBlur={account.onBlur}
                          isInvalid={Boolean(
                            lineErrors?.accountId,
                          )}
                        />
                      </FormField>
                    )}
                  />

                  {(["debit", "credit"] as const).map(
                    (side) => (
                      <Controller
                        key={side}
                        control={form.control}
                        name={`lines.${index}.${side}`}
                        render={({ field: amount }) => (
                          <FormField
                            id={`line-${index}-${side}`}
                            label={t(
                              `entries.fields.${side}`,
                            )}
                            error={fieldErrorText(
                              lineErrors?.[side],
                              t,
                            )}
                          >
                            <Input
                              id={`line-${index}-${side}`}
                              inputMode="decimal"
                              dir="ltr"
                              autoComplete="off"
                              placeholder="0"
                              className="tabular-nums"
                              isInvalid={Boolean(
                                lineErrors?.[side],
                              )}
                              value={amount.value}
                              onBlur={amount.onBlur}
                              onChange={(event) => {
                                amount.onChange(
                                  event.target.value,
                                );

                                /*
                                 * One side per line.
                                 */
                                if (event.target.value.trim()) {
                                  form.setValue(
                                    `lines.${index}.${side === "debit" ? "credit" : "debit"}`,
                                    "",
                                  );
                                }
                              }}
                            />
                          </FormField>
                        )}
                      />
                    ),
                  )}

                  <div className="grid gap-3 md:col-span-3 md:col-start-2 md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_auto] md:items-end">
                    <Controller
                      control={form.control}
                      name={`lines.${index}.branchId`}
                      render={({ field: branch }) => (
                        <FormField
                          id={`line-${index}-branch`}
                          label={t("entries.fields.branch")}
                          error={fieldErrorText(
                            lineErrors?.branchId,
                            t,
                          )}
                        >
                          <Combobox
                            id={`line-${index}-branch`}
                            value={branch.value}
                            onValueChange={
                              branch.onChange
                            }
                            options={[
                              {
                                value: "",
                                label: t(
                                  "entries.form.noBranch",
                                ),
                              },
                              ...branches.map(
                                (row) => ({
                                  value: row.id,
                                  label: row.name,
                                }),
                              ),
                            ]}
                            placeholder={t(
                              "entries.form.noBranch",
                            )}
                            emptyLabel={t(
                              "common.noMatches",
                            )}
                          />
                        </FormField>
                      )}
                    />

                    <FormField
                      id={`line-${index}-note`}
                      label={t("entries.fields.lineNote")}
                      error={fieldErrorText(
                        lineErrors?.description,
                        t,
                      )}
                    >
                      <Input
                        id={`line-${index}-note`}
                        autoComplete="off"
                        maxLength={500}
                        {...form.register(
                          `lines.${index}.description`,
                        )}
                      />
                    </FormField>

                    <IconButton
                      variant="ghost"
                      aria-label={t(
                        "entries.form.removeLine",
                        {
                          number: index + 1,
                        },
                      )}
                      disabled={
                        lines.fields.length <=
                        LINES_MIN
                      }
                      icon={<Trash2 aria-hidden="true" />}
                      onClick={() =>
                        lines.remove(index)
                      }
                    />
                  </div>
                </li>
              );
            },
          )}
        </ol>

        <Button
          type="button"
          variant="outline"
          disabled={
            lines.fields.length >=
            LINES_MAX
          }
          onClick={() =>
            lines.append(
              emptyLine(),
            )
          }
        >
          <Plus
            aria-hidden="true"
            className="size-4"
          />
          {t("entries.form.addLine")}
        </Button>
      </section>

      {/* Live balance (§7.4) */}
      <div
        aria-live="polite"
        className={`
          sticky
          bottom-0
          z-10
          grid
          gap-3
          rounded-card
          border-2
          bg-surface
          p-4
          shadow-lg
          sm:grid-cols-3
          ${
            unbalanced
              ? "border-danger/50"
              : empty
                ? "border-border"
                : "border-success/50"
          }
        `}
      >
        <BalanceFigure
          label={t("entries.balance.debit")}
          value={money.format(
            balance.debit,
          )}
        />
        <BalanceFigure
          label={t("entries.balance.credit")}
          value={money.format(
            balance.credit,
          )}
        />
        <div>
          <p className="type-caption font-semibold uppercase tracking-wider text-fg-muted">
            {t("entries.balance.difference")}
          </p>
          {unbalanced ? (
            <p className="flex items-center gap-1.5 text-lg font-bold tabular-nums text-danger">
              <Scale
                aria-hidden="true"
                className="size-4"
              />
              {money.format(
                balance.difference,
                {
                  signed: true,
                },
              )}
            </p>
          ) : empty ? (
            <p className="type-body-sm text-fg-muted">
              {t("entries.balance.empty")}
            </p>
          ) : (
            <p className="flex items-center gap-1.5 text-lg font-bold text-success">
              <CheckCircle2
                aria-hidden="true"
                className="size-4"
              />
              {t("entries.balance.balanced")}
            </p>
          )}
        </div>
        {linesMessage && (
          <p className="type-body-sm font-medium text-danger sm:col-span-3">
            {t(linesMessage)}
          </p>
        )}
      </div>
    </FormSheet>
  );
}

function BalanceFigure({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div>
      <p className="type-caption font-semibold uppercase tracking-wider text-fg-muted">
        {label}
      </p>
      <p className="text-lg font-bold tabular-nums text-fg">
        {value}
      </p>
    </div>
  );
}
