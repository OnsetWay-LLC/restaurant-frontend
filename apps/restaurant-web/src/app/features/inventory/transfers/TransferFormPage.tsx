import {
  useMemo,
  useState,
} from "react";

import {
  flushSync,
} from "react-dom";

import {
  ArrowLeftRight,
  ArrowRight,
  BookmarkPlus,
  FileStack,
  Info,
  Plus,
  Send,
} from "lucide-react";

import {
  Controller,
  useFieldArray,
  useWatch,
} from "react-hook-form";

import {
  Link,
  useNavigate,
  useParams,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  buttonVariants,
  Combobox,
  EmptyState,
  ErrorState,
  FormField,
  InfoBanner,
  PageHeader,
  Skeleton,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  mapServerError,
} from "../../../lib/server-errors";

import {
  useServerForm,
} from "../../../lib/use-server-form";

import {
  FormAlertBox,
} from "../../../templates/FormAlertBox";

import {
  LeavePageGuard,
} from "../../../templates/LeavePageGuard";

import {
  fieldErrorText,
} from "../../security/users/components/field-error";

import {
  TRF,
} from "../inventory-permissions";

import {
  sortLocations,
} from "../locations/locations-logic";

import {
  useLocations,
} from "../locations/locations.queries";

import type {
  KnownItem,
} from "../stock/stock.types";

import {
  useInventoryLookups,
} from "../use-inventory-lookups";

import {
  SaveTemplateDialog,
} from "./components/SaveTemplateDialog";

import {
  TemplatePickerSheet,
} from "./components/TemplatePickerSheet";

import {
  TransferLineCard,
} from "./components/TransferLineCard";

import {
  newTransferForm,
  newTransferLine,
  planTransferUpdate,
  shortagesFromError,
  toCreateTransferRequest,
  transferFormSchema,
  transferToForm,
  TRANSFER_LINES_MAX,
  TRANSFER_NOTES_MAX,
  type TransferFormValues,
} from "./transfer-logic";

import {
  addTransferLine,
  deleteTransferLine,
  getTransfer,
  updateTransfer,
  updateTransferLine,
} from "./transfers.api";

import {
  useCreateTransfer,
  useStoreTransfer,
  useTransfer,
  useTransferAction,
} from "./transfers.queries";

import type {
  Transfer,
} from "./transfers.types";

/*
 * ==========================================
 * NEW / EDIT TRANSFER REQUEST
 * /inventory/transfers/new
 * /inventory/transfers/:id/edit (drafts only)
 * ==========================================
 *
 * Inventory Completion v1.5 §4.5, §4.12
 *
 * Head: from (source) → to (destination)
 * warehouse — different, no system ones,
 * frozen ones can't be picked — and a note.
 * "From a template" fills a new draft (POST
 * …/from-template/:id); "Save as template"
 * keeps this set of lines for next time.
 *
 * Lines (1–200): item, quantity + unit, and
 * optionally a batch / shelf (else FEFO when
 * the goods go out).
 *
 * Buttons:
 * - Save draft → POST (new) or PATCH head +
 *   POST / PATCH / DELETE lines → the
 *   transfer page. Nothing is reserved yet.
 * - Save & submit → then …/actions/submit:
 *   checks stock and reserves it. A shortage
 *   (INSUFFICIENT_STOCK → shortages) keeps
 *   the saved draft here and marks the lines
 *   with what is available.
 */
export function TransferFormPage() {
  const {
    transferId,
  } =
    useParams();

  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const {
    t: tCommon,
  } =
    useTranslation(
      "common",
    );

  const query =
    useTransfer(
      transferId ?? "",
    );

  if (!transferId) {
    return (
      <TransferEditor
        transfer={null}
      />
    );
  }

  if (query.isPending) {
    return (
      <div
        aria-busy="true"
        className="space-y-4"
      >
        <Skeleton className="h-16 rounded-card" />
        <Skeleton className="h-40 rounded-card" />
        <Skeleton className="h-64 rounded-card" />
      </div>
    );
  }

  if (query.isError || !query.data) {
    return (
      <div className="rounded-card border border-border bg-surface py-10">
        <ErrorState
          title={tCommon(
            "composite.errorTitle",
          )}
          description={tCommon(
            "composite.errorDescription",
          )}
          retryLabel={tCommon(
            "composite.retry",
          )}
          onRetry={() => {
            void query.refetch();
          }}
        />
      </div>
    );
  }

  if (query.data.status !== "draft") {
    return (
      <div className="rounded-card border border-border bg-surface py-10">
        <EmptyState
          icon={
            <Info
              aria-hidden="true"
              className="size-6"
            />
          }
          title={t(
            "transfers.form.notDraft",
          )}
          action={
            <Link
              to={`/inventory/transfers/${query.data.id}`}
              className={buttonVariants({
                variant: "outline",
              })}
            >
              {t("transfers.form.openTransfer")}
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <TransferEditor
      key={query.data.id}
      transfer={query.data}
    />
  );
}

function TransferEditor({
  transfer,
}: {
  transfer: Transfer | null;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const {
    t: tErrors,
  } =
    useTranslation(
      "errors",
    );

  const navigate =
    useNavigate();

  const lookups =
    useInventoryLookups();

  const canSubmit =
    useCan(TRF.submit);

  const canUseTemplates =
    useCan(TRF.templateView);

  const canSaveTemplate =
    useCan(TRF.templateCreate);

  const create =
    useCreateTransfer();

  const store =
    useStoreTransfer();

  /*
   * The last saved version (create, then a
   * failed submit): the next save updates it.
   */
  const [
    saved,
    setSaved,
  ] =
    useState<Transfer | null>(transfer);

  const submitAction =
    useTransferAction(
      saved?.id ?? "",
    );

  const [
    leaving,
    setLeaving,
  ] =
    useState(false);

  const [
    pending,
    setPending,
  ] =
    useState<"draft" | "submit" | null>(null);

  const [
    problems,
    setProblems,
  ] =
    useState<Record<string, string>>({});

  const [
    picked,
    setPicked,
  ] =
    useState<Record<string, KnownItem>>({});

  const [
    dialog,
    setDialog,
  ] =
    useState<"template" | "saveTemplate" | null>(null);

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<TransferFormValues>({
      schema:
        transferFormSchema,
      defaultValues:
        transfer
          ? transferToForm(transfer)
          : newTransferForm(),
      fieldCodes: {
        SAME_WAREHOUSE:
          "destinationWarehouseId",
        SYSTEM_WAREHOUSE_LOCKED:
          "sourceWarehouseId",
        WAREHOUSE_FROZEN:
          "sourceWarehouseId",
        WAREHOUSE_NOT_FOUND:
          "sourceWarehouseId",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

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
    }) as TransferFormValues;

  const shelvesQuery =
    useLocations(
      values.sourceWarehouseId ||
        null,
    );

  const shelves =
    useMemo(
      () =>
        sortLocations(
          (shelvesQuery.data ?? []).filter(
            (shelf) =>
              shelf.isActive,
          ),
          lookups.locale,
        ),
      [shelvesQuery.data, lookups.locale],
    );

  const warehouseOptions =
    (exclude: string) =>
      lookups.pickableWarehouses
        .filter(
          (warehouse) =>
            warehouse.id !== exclude,
        )
        .map(
          (warehouse) => ({
            value: warehouse.id,
            label:
              warehouse.status === "frozen"
                ? t(
                    "movements.form.frozenOption",
                    {
                      name: warehouse.name,
                    },
                  )
                : warehouse.name,
            description:
              lookups.branchName(
                warehouse.branchId,
              ),
            disabled:
              warehouse.status ===
              "frozen",
          }),
        );

  const leaveTo =
    (path: string) => {
      flushSync(() =>
        setLeaving(true),
      );
      navigate(path);
    };

  /*
   * Create, or apply the draft changes one
   * call after the other; the last answer is
   * the transfer as saved.
   */
  async function persist(form_: TransferFormValues): Promise<Transfer> {
    if (!saved) {
      return create.mutateAsync(
        toCreateTransferRequest(
          form_,
        ),
      );
    }

    const plan =
      planTransferUpdate(
        saved,
        form_,
      );

    let current: Transfer;

    try {
      current = await applyPlan(
        saved,
        plan,
      );
    } catch (error) {
      /*
       * Part of the changes may be in: start
       * the next save from the server's copy.
       */
      setSaved(
        await getTransfer(saved.id).catch(
          () => saved,
        ),
      );

      throw error;
    }

    await store(current);

    return current;
  }

  async function applyPlan(
    base: Transfer,
    plan: ReturnType<typeof planTransferUpdate>,
  ): Promise<Transfer> {
    const saved =
      base;

    let current =
      base;

    if (plan.header) {
      current = await updateTransfer(
        saved.id,
        plan.header,
      );
    }

    for (const lineId of plan.remove) {
      current = await deleteTransferLine(
        saved.id,
        lineId,
      );
    }

    for (const change of plan.update) {
      current = await updateTransferLine(
        saved.id,
        change.lineId,
        change.body,
      );
    }

    for (const body of plan.add) {
      current = await addTransferLine(
        saved.id,
        body,
      );
    }

    return current;
  }

  const run =
    (mode: "draft" | "submit") =>
      submit(
        async (form_) => {
          if (
            mode === "submit" &&
            form_.lines.length === 0
          ) {
            toast.error(
              t("transfers.form.noLines"),
            );

            return;
          }

          setPending(mode);
          setProblems({});

          try {
            const next =
              await persist(form_);

            setSaved(next);

            /*
             * Keys = server line ids from now
             * on (to mark shortages).
             */
            form.reset(
              transferToForm(next),
            );

            if (mode === "draft") {
              toast.success(
                t("transfers.form.savedDraft", {
                  number: next.number,
                }),
              );
              leaveTo(
                `/inventory/transfers/${next.id}`,
              );

              return;
            }

            try {
              const submitted =
                await submitAction.mutateAsync({
                  action: "submit",
                  id: next.id,
                });

              toast.success(
                t("transfers.actions.submit.success", {
                  number: submitted.number,
                }),
              );
              leaveTo(
                `/inventory/transfers/${submitted.id}`,
              );
            } catch (error) {
              const marked =
                markShortages(
                  error,
                  next,
                );

              const mapped =
                mapServerError(
                  error,
                );

              toast.error(
                marked
                  ? t("transfers.form.shortageToast")
                  : tErrors(
                      mapped.alert?.messageKey ??
                        "server.GENERIC",
                      mapped.alert?.values,
                    ),
              );
              toast.info(
                t("transfers.form.savedNotSubmitted"),
              );
            }
          } finally {
            setPending(null);
          }
        },
      );

  /*
   * true when lines were marked.
   */
  function markShortages(error: unknown, current: Transfer): boolean {
    const shortages =
      shortagesFromError(error);

    if (shortages.length === 0) {
      return false;
    }

    const next: Record<string, string> = {};

    for (const shortage of shortages) {
      const affected =
        shortage.lineId
          ? current.lines.filter(
              (line) =>
                line.id ===
                shortage.lineId,
            )
          : current.lines.filter(
              (line) =>
                line.itemId ===
                shortage.itemId,
            );

      for (const line of affected) {
        next[line.id] = t(
          shortage.lineId
            ? "transfers.form.shortageLine"
            : "transfers.form.shortageItem",
          {
            available:
              lookups.qtyWithUnit(
                shortage.availableQty,
                line.baseUomId,
              ),
            requested:
              lookups.qtyWithUnit(
                shortage.requestedQty,
                line.baseUomId,
              ),
          },
        );
      }
    }

    setProblems(next);

    return true;
  }

  const onSaveDraft =
    run("draft");

  const onSaveAndSubmit =
    run("submit");

  const title =
    saved
      ? t("transfers.form.editTitle", {
          number: saved.number,
        })
      : t("transfers.form.newTitle");

  const headReady =
    Boolean(values.sourceWarehouseId) &&
    Boolean(values.destinationWarehouseId);

  return (
    <form
      noValidate
      onSubmit={onSaveDraft}
      className="space-y-5"
    >
      <LeavePageGuard
        when={
          isDirty &&
          !leaving
        }
      />

      <Link
        to={
          saved
            ? `/inventory/transfers/${saved.id}`
            : "/inventory/transfers"
        }
        className="inline-flex items-center gap-1.5 type-body-sm text-fg-secondary hover:text-brand-primary"
      >
        <ArrowRight
          aria-hidden="true"
          className="size-4 ltr:rotate-180"
        />
        {t("transfers.form.back")}
      </Link>

      <PageHeader
        title={
          <span className="inline-flex items-center gap-2">
            <ArrowLeftRight
              aria-hidden="true"
              className="size-6 text-brand-primary"
            />
            {title}
          </span>
        }
        description={t(
          "transfers.form.description",
        )}
        actions={
          <div className="flex flex-wrap gap-2">
            {!saved &&
              canUseTemplates && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    setDialog("template")
                  }
                >
                  <FileStack
                    aria-hidden="true"
                    className="size-4"
                  />
                  {t("transfers.form.fromTemplate")}
                </Button>
              )}
            {canSaveTemplate && (
              <Button
                type="button"
                variant="ghost"
                disabled={
                  !headReady ||
                  (values.lines ?? []).length === 0
                }
                onClick={() =>
                  setDialog("saveTemplate")
                }
              >
                <BookmarkPlus
                  aria-hidden="true"
                  className="size-4"
                />
                {t("transfers.form.saveAsTemplate")}
              </Button>
            )}
          </div>
        }
      />

      <FormAlertBox alert={alert} />

      {saved?.rejectionReason && (
        <InfoBanner
          tone="warning"
          icon={<Info />}
          title={t(
            "transfers.form.rejectedTitle",
          )}
          description={
            saved.rejectionReason
          }
        />
      )}

      <section className="grid gap-4 rounded-card border border-border bg-surface p-4 shadow-xs sm:p-5 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] dark:shadow-none">
        <Controller
          control={form.control}
          name="sourceWarehouseId"
          render={({ field }) => (
            <FormField
              id="trf-source"
              label={t("transfers.fields.source")}
              required
              description={t(
                "transfers.form.sourceHint",
              )}
              error={fieldErrorText(
                errors.sourceWarehouseId,
                t,
              )}
            >
              <Combobox
                id="trf-source"
                value={field.value}
                onValueChange={(next) => {
                  field.onChange(next);
                  (values.lines ?? []).forEach(
                    (_, index) => {
                      form.setValue(
                        `lines.${index}.fromLocationId`,
                        "",
                      );
                      form.setValue(
                        `lines.${index}.batchId`,
                        "",
                      );
                    },
                  );
                }}
                onBlur={field.onBlur}
                isInvalid={Boolean(
                  errors.sourceWarehouseId,
                )}
                options={warehouseOptions(
                  values.destinationWarehouseId,
                )}
                placeholder={t(
                  "movements.form.warehousePlaceholder",
                )}
                emptyLabel={t(
                  "common.noMatches",
                )}
              />
            </FormField>
          )}
        />

        <ArrowLeftRight
          aria-hidden="true"
          className="mx-auto hidden size-5 text-brand-primary lg:mt-9 lg:block"
        />

        <Controller
          control={form.control}
          name="destinationWarehouseId"
          render={({ field }) => (
            <FormField
              id="trf-destination"
              label={t("transfers.fields.destination")}
              required
              description={t(
                "transfers.form.destinationHint",
              )}
              error={fieldErrorText(
                errors.destinationWarehouseId,
                t,
              )}
            >
              <Combobox
                id="trf-destination"
                value={field.value}
                onValueChange={
                  field.onChange
                }
                onBlur={field.onBlur}
                isInvalid={Boolean(
                  errors.destinationWarehouseId,
                )}
                options={warehouseOptions(
                  values.sourceWarehouseId,
                )}
                placeholder={t(
                  "movements.form.warehousePlaceholder",
                )}
                emptyLabel={t(
                  "common.noMatches",
                )}
              />
            </FormField>
          )}
        />

        <FormField
          id="trf-notes"
          label={t("transfers.fields.notes")}
          error={fieldErrorText(
            errors.notes,
            t,
          )}
          className="lg:col-span-3"
        >
          <Textarea
            id="trf-notes"
            rows={1}
            maxLength={TRANSFER_NOTES_MAX}
            placeholder={t(
              "transfers.form.notesPlaceholder",
            )}
            {...form.register(
              "notes",
            )}
          />
        </FormField>
      </section>

      <section
        aria-labelledby="trf-lines"
        className="space-y-3"
      >
        <h2
          id="trf-lines"
          className="type-body font-semibold text-fg"
        >
          {t("transfers.form.lines", {
            count: lines.fields.length,
          })}
        </h2>

        {!headReady && (
          <InfoBanner
            tone="info"
            icon={<Info />}
            title={t(
              "transfers.form.pickHeadFirst",
            )}
          />
        )}

        {errors.lines?.message && (
          <p className="type-body-sm text-danger">
            {t(errors.lines.message)}
          </p>
        )}

        <ol className="space-y-3">
          {lines.fields.map(
            (line, index) => (
              <TransferLineCard
                key={line.fieldKey}
                form={form}
                index={index}
                sourceWarehouseId={
                  values.sourceWarehouseId
                }
                shelves={shelves}
                picked={
                  picked[line.key] ??
                  null
                }
                onPick={(item) =>
                  setPicked(
                    (current) => {
                      const next = {
                        ...current,
                      };

                      if (item) {
                        next[line.key] = item;
                      } else {
                        delete next[line.key];
                      }

                      return next;
                    },
                  )
                }
                onRemove={() =>
                  lines.remove(index)
                }
                canRemove={
                  lines.fields.length > 1
                }
                problem={
                  problems[line.key] ??
                  null
                }
                lookups={lookups}
              />
            ),
          )}
        </ol>

        <Button
          type="button"
          variant="outline"
          disabled={
            lines.fields.length >=
            TRANSFER_LINES_MAX
          }
          onClick={() =>
            lines.append(
              newTransferLine(),
            )
          }
        >
          <Plus
            aria-hidden="true"
            className="size-4"
          />
          {t("transfers.form.addLine")}
        </Button>
      </section>

      <div className="sticky bottom-0 z-20 rounded-card border border-border bg-surface/95 px-4 py-3 shadow-lg backdrop-blur dark:shadow-none">
        <div className="flex flex-wrap items-center justify-end gap-2">
          <p className="me-auto hidden type-caption text-fg-muted sm:block">
            {t("transfers.form.draftHint")}
          </p>
          <Button
            type="submit"
            variant="outline"
            isLoading={
              pending === "draft"
            }
            disabled={isSubmitting}
          >
            {t("transfers.form.saveDraft")}
          </Button>
          {canSubmit && (
            <Button
              type="button"
              isLoading={
                pending === "submit"
              }
              disabled={isSubmitting}
              onClick={() => {
                void onSaveAndSubmit();
              }}
            >
              <Send
                aria-hidden="true"
                className="size-4"
              />
              {t("transfers.form.saveAndSubmit")}
            </Button>
          )}
        </div>
      </div>

      {dialog === "template" && (
        <TemplatePickerSheet
          onOpenChange={(open) => {
            if (!open) {
              setDialog(null);
            }
          }}
          onCreated={(created) =>
            leaveTo(
              `/inventory/transfers/${created.id}/edit`,
            )
          }
        />
      )}

      {dialog === "saveTemplate" && (
        <SaveTemplateDialog
          values={form.getValues()}
          onOpenChange={(open) => {
            if (!open) {
              setDialog(null);
            }
          }}
        />
      )}
    </form>
  );
}
