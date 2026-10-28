import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  flushSync,
} from "react-dom";

import {
  ArrowLeftRight,
  ArrowDown,
  ArrowRight,
  BookmarkPlus,
  FileStack,
  Info,
  LockKeyhole,
  PackagePlus,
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
  useSearchParams,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  buttonVariants,
  Combobox,
  EmptyState,
  ErrorState,
  FormField,
  InfoBanner,
  PageHeader,
  SegmentedControl,
  Skeleton,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  loadErrorOf,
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
  formatQty,
  isolate,
} from "../inventory-format";

import {
  INV,
  TRF,
} from "../inventory-permissions";

import type {
  StockPickList,
} from "../items/components/ItemPicker";

import {
  useLocationBalances,
} from "../locations/locations.queries";

import type {
  KnownItem,
} from "../stock/stock.types";

import {
  useInventoryLookups,
} from "../use-inventory-lookups";

import {
  NoLinksBanner,
} from "../supply-links/components/NoLinksBanner";

import {
  useTransferDestinations,
  useTransferSources,
} from "../supply-links/link-pickers";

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
  isReturnRoute,
  lineSourceProblems,
  stockedItems,
  transferIntentDefault,
  withoutLineSources,
  type TransferIntent,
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
  useSourceStock,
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
    const blocked =
      loadErrorOf(query.error);

    return (
      <div className="rounded-card border border-border bg-surface py-10">
        {blocked.forbidden ? (
          <ErrorState
            icon={<LockKeyhole aria-hidden="true" />}
            title={tCommon("composite.forbiddenTitle")}
            description={
              blocked.permission
                ? tCommon("composite.forbiddenNeeds", { permission: blocked.permission })
                : tCommon("composite.forbiddenDescription")
            }
          />
        ) : (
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
        )}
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

  /*
   * Changing a saved draft (its lines, its
   * warehouses) needs trf.transfer_request.update.
   */
  const canUpdate =
    useCan(TRF.update);

  const canUseTemplates =
    useCan(TRF.templateView);

  const canSaveTemplate =
    useCan(TRF.templateCreate);

  /*
   * "Send": shelves and batches of my
   * warehouse (GET /inventory/location-balances).
   */
  const canViewBalances =
    useCan(INV.balanceView);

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

  /*
   * "Request a transfer to this warehouse"
   * (?to=<id>, new requests only): "To" is
   * set and "From" lists only warehouses
   * linked to send there.
   */
  const [
    searchParams,
  ] =
    useSearchParams();

  const presetTo =
    transfer
      ? ""
      : (searchParams.get("to") ?? "");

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
          : newTransferForm({
              destinationWarehouseId:
                presetTo,
            }),
      fieldCodes: {
        SAME_WAREHOUSE:
          "destinationWarehouseId",
        SYSTEM_WAREHOUSE_LOCKED:
          "sourceWarehouseId",
        WAREHOUSE_FROZEN:
          "sourceWarehouseId",
        WAREHOUSE_NOT_FOUND:
          "sourceWarehouseId",
        /*
         * After-test §D: no active link from
         * "From" to "To".
         */
        SUPPLY_LINK_REQUIRED:
          "destinationWarehouseId",
        WAREHOUSE_ARCHIVED:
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

  /*
   * ---------- what people want to do ----------
   * "request" (for my warehouse): "To" first,
   * "From" follows its links (…/sources).
   * "send" (from my warehouse): "From" first,
   * "To" follows its links (…/targets).
   */
  const [
    chosenIntent,
    setChosenIntent,
  ] =
    useState<TransferIntent | null>(null);

  const intent: TransferIntent =
    chosenIntent ??
    transferIntentDefault({
      editing: Boolean(transfer),
      sourceIsMine: transfer
        ? lookups.warehouseById.has(
            transfer.sourceWarehouseId,
          )
        : true,
      presetTo,
      warehouses: lookups.pickableWarehouses,
    });

  const requesting =
    intent === "request";

  const destinations =
    useTransferDestinations(
      requesting
        ? ""
        : (values.sourceWarehouseId ?? ""),
      values.destinationWarehouseId ?? "",
      saved?.destinationWarehouseName ??
        lookups.warehouseName(
          values.destinationWarehouseId,
        ),
    );

  const sources =
    useTransferSources(
      requesting
        ? (values.destinationWarehouseId ?? "")
        : "",
      values.sourceWarehouseId ?? "",
      saved?.sourceWarehouseName,
    );

  /*
   * A warehouse that isn't mine (e.g. the
   * main store for a branch user) is named
   * from the link lists.
   */
  const nameOf =
    (warehouseId: string | undefined) => {
      if (!warehouseId) {
        return "";
      }

      return (
        lookups.warehouseById.get(warehouseId)?.name ??
        sources.find(warehouseId)?.name ??
        destinations.find(warehouseId)?.name ??
        (warehouseId === saved?.sourceWarehouseId
          ? saved.sourceWarehouseName
          : warehouseId === saved?.destinationWarehouseId
            ? saved.destinationWarehouseName
            : lookups.warehouseName(warehouseId))
      );
    };

  const typeOf =
    (warehouseId: string | undefined) =>
      warehouseId
        ? (lookups.warehouseById.get(warehouseId)?.type ??
          sources.find(warehouseId)?.warehouseType ??
          destinations.find(warehouseId)?.warehouseType)
        : undefined;

  const sourceName =
    nameOf(values.sourceWarehouseId);

  const destinationName =
    nameOf(values.destinationWarehouseId);

  /*
   * ---------- what the lines can take ----------
   * "Request": GET /transfers/source-stock
   * (items + available, no shelves).
   * "Send": my warehouse's stock per shelf
   * and batch.
   */
  const sourceStock =
    useSourceStock(
      values.sourceWarehouseId ?? "",
      values.destinationWarehouseId ?? "",
      requesting,
    );

  const shelfStock =
    useLocationBalances(
      {
        warehouseId:
          values.sourceWarehouseId ?? "",
      },
      !requesting &&
        canViewBalances,
    );

  const shelfRows =
    useMemo(
      () => shelfStock.data ?? [],
      [shelfStock.data],
    );

  const availableById =
    useMemo(
      () =>
        new Map(
          (sourceStock.data ?? []).map(
            (row) => [
              row.id,
              {
                qty: row.qtyAvailable,
                unitName:
                  row.baseUomName ??
                  row.baseUomCode,
                label: isolate(
                  `${formatQty(row.qtyAvailable, lookups.locale)} ${
                    row.baseUomCode ??
                    lookups.unitShort(row.baseUomId)
                  }`,
                ),
              },
            ],
          ),
        ),
      [sourceStock.data, lookups],
    );

  const availableOf =
    useCallback(
      (itemId: string) =>
        availableById.get(itemId),
      [availableById],
    );

  const stockList =
    useMemo<StockPickList | undefined>(
      () => {
        if (!values.sourceWarehouseId) {
          return {
            items: [],
            isLoading: false,
            emptyLabel: t("transfers.form.lineSource.sourceFirst"),
          };
        }

        if (requesting) {
          return {
            items: (sourceStock.data ?? []).map(
              (row) => ({
                id: row.id,
                name: row.name,
                sku: row.sku,
                baseUomId: row.baseUomId,
                status: "active" as const,
                availableLabel: t("transfers.form.available", {
                  qty: availableById.get(row.id)?.label ?? "",
                }),
              }),
            ),
            isLoading: sourceStock.isPending,
            emptyLabel: sourceStock.isError
              ? tErrors(
                  mapServerError(sourceStock.error)
                    .alert?.messageKey ??
                    "server.GENERIC",
                )
              : t("transfers.form.noStockIn", {
                  name: sourceName,
                }),
          };
        }

        /*
         * Without the right to see balances the
         * usual item list stays (the server
         * still checks the stock on submit).
         */
        if (!canViewBalances) {
          return undefined;
        }

        return {
          items: stockedItems(
            shelfRows,
            lookups.locale,
          ).map(
            (row) => {
              const baseUomId =
                lookups.itemById.get(row.id)
                  ?.baseUomId ?? "";

              return {
                id: row.id,
                name: row.name,
                sku: row.sku,
                baseUomId,
                status: "active" as const,
                availableLabel: t("transfers.form.available", {
                  qty: lookups.qtyWithUnit(
                    row.qty,
                    baseUomId,
                  ),
                }),
              };
            },
          ),
          isLoading: shelfStock.isPending,
          emptyLabel: t("transfers.form.noStockIn", {
            name: sourceName,
          }),
        };
      },
      [values.sourceWarehouseId, requesting, sourceStock.data, sourceStock.isPending, sourceStock.isError, sourceStock.error, availableById, canViewBalances, shelfRows, shelfStock.isPending, lookups, sourceName, t, tErrors],
    );

  /*
   * A new "From" / "To": lines whose item the
   * sending warehouse doesn't have are
   * emptied (not when the page first loads a
   * saved draft).
   */
  const checkedFor =
    useRef<string | null>(null);

  useEffect(
    () => {
      if (!stockList || stockList.isLoading || !values.sourceWarehouseId) {
        return;
      }

      const key =
        `${intent}|${values.sourceWarehouseId}|${values.destinationWarehouseId}`;

      if (checkedFor.current === key) {
        return;
      }

      const first =
        checkedFor.current === null;

      checkedFor.current = key;

      if (first && transfer) {
        return;
      }

      const ids =
        new Set(
          stockList.items.map(
            (item) => item.id,
          ),
        );

      let cleared = 0;

      form.getValues("lines").forEach(
        (line, index) => {
          if (line.itemId && !ids.has(line.itemId)) {
            cleared += 1;
            form.setValue(`lines.${index}.itemId`, "");
            form.setValue(`lines.${index}.uomId`, "");
            form.setValue(`lines.${index}.fromLocationId`, "");
            form.setValue(`lines.${index}.batchId`, "");
          }
        },
      );

      if (cleared > 0) {
        toast.info(
          t("transfers.form.linesCleared", {
            count: cleared,
            name: sourceName,
          }),
        );
      }
    },
    [stockList, intent, values.sourceWarehouseId, values.destinationWarehouseId, transfer, form, sourceName, t],
  );

  /*
   * Lines keep their items; only where they
   * come from (shelf, batch) starts over.
   */
  const resetLineSources =
    () =>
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

  const changeIntent =
    (next: TransferIntent) => {
      if (next === intent) {
        return;
      }

      setChosenIntent(next);
      form.setValue("sourceWarehouseId", "", { shouldDirty: true });
      form.setValue("destinationWarehouseId", "", { shouldDirty: true });
      resetLineSources();
    };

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

    /*
     * Without the right to change a draft, it
     * goes in as it is (submit only).
     */
    if (!canUpdate) {
      return saved;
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

          /*
           * "Request": never a shelf or batch.
           * "Send": the shelf (and batch, when
           * the shelf holds batches) on every
           * line.
           */
          if (requesting) {
            form_ = withoutLineSources(form_);
          } else if (canViewBalances && shelfStock.data) {
            let missing = 0;

            form_.lines.forEach(
              (line, index) => {
                const gaps =
                  lineSourceProblems(
                    shelfStock.data,
                    line,
                  );

                if (gaps.shelf) {
                  missing += 1;
                  form.setError(`lines.${index}.fromLocationId`, {
                    message: "transfers.form.lineSource.shelfRequired",
                  });
                } else if (gaps.batch) {
                  missing += 1;
                  form.setError(`lines.${index}.batchId`, {
                    message: "transfers.form.lineSource.batchRequired",
                  });
                }
              },
            );

            if (missing > 0) {
              toast.error(
                t("transfers.form.lineSource.fixLines", {
                  count: missing,
                }),
              );

              return;
            }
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

              /*
               * The draft is saved: unless the
               * lines can be fixed right here (a
               * shortage, and the right to change
               * the draft), go to its page — submit
               * is there, and nothing is edited by
               * a second save.
               */
              if (!marked || !canUpdate) {
                leaveTo(
                  `/inventory/transfers/${next.id}`,
                );
              }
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

      {lookups.warehousesBlocked && (
        <InfoBanner
          tone="warning"
          icon={<LockKeyhole />}
          title={t("transfers.form.warehousesBlocked")}
          description={t("transfers.form.warehousesBlockedHint")}
        />
      )}

      {saved && !canUpdate && (
        <InfoBanner
          tone="info"
          icon={<LockKeyhole />}
          title={t("transfers.form.readOnlyDraft")}
          description={t("transfers.form.readOnlyDraftHint")}
        />
      )}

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
        {/* What do you want to do? */}
        {!saved && (
          <div className="space-y-2 lg:col-span-3">
            <p className="type-label font-medium text-fg">
              {t("transfers.form.intent.label")}
            </p>
            <SegmentedControl
              aria-label={t("transfers.form.intent.label")}
              dir={i18n.dir()}
              tone="primary"
              className="w-full"
              value={intent}
              onValueChange={(next) =>
                changeIntent(next as TransferIntent)
              }
              options={[
                {
                  value: "request",
                  label: t("transfers.form.intent.request"),
                  description: t("transfers.form.intent.requestHint"),
                  icon: <PackagePlus />,
                },
                {
                  value: "send",
                  label: t("transfers.form.intent.send"),
                  description: t("transfers.form.intent.sendHint"),
                  icon: <Send />,
                },
              ]}
            />
          </div>
        )}

        {/* The warehouse you start from: mine. */}
        <div className={requesting ? "order-3" : "order-1"}>
        <Controller
          control={form.control}
          name="sourceWarehouseId"
          render={({ field }) => (
            <FormField
              id="trf-source"
              label={t("transfers.fields.source")}
              required
              description={t(
                requesting
                  ? "transfers.form.intent.sourceFromLinks"
                  : "transfers.form.sourceHint",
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
                  /*
                   * Sending: a new "From" has its
                   * own links, "To" starts over.
                   */
                  if (!requesting) {
                    form.setValue(
                      "destinationWarehouseId",
                      "",
                    );
                  }
                  resetLineSources();
                }}
                onBlur={field.onBlur}
                disabled={
                  requesting &&
                  !values.destinationWarehouseId
                }
                selectedLabel={
                  values.sourceWarehouseId
                    ? sourceName
                    : undefined
                }
                isInvalid={
                  Boolean(
                    errors.sourceWarehouseId,
                  ) ||
                  (requesting &&
                    sources.currentUnlinked)
                }
                options={
                  requesting
                    ? sources.options
                    : warehouseOptions("")
                }
                isLoading={
                  sources.isLoading
                }
                loadingLabel={t(
                  "supplyLinks.picker.loading",
                )}
                placeholder={
                  requesting &&
                  !values.destinationWarehouseId
                    ? t("transfers.form.intent.destinationFirst")
                    : t("movements.form.warehousePlaceholder")
                }
                emptyLabel={t(
                  "common.noMatches",
                )}
              />
            </FormField>
          )}
        />
        </div>

        {/*
          * Points the way the goods go (From → To)
          * and visibly flips when "Request / Send"
          * changes: side by side on wide screens,
          * up / down when the fields stack.
          */}
        <span
          aria-hidden="true"
          className="order-2 mx-auto flex size-9 items-center justify-center rounded-full bg-brand-primary/10 text-brand-primary ring-1 ring-brand-primary/25 lg:mt-7"
        >
          <ArrowRight
            className={`hidden size-5 transition-transform duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:transition-none lg:block ${
              requesting
                ? "rotate-180 rtl:rotate-0"
                : "rtl:rotate-180"
            }`}
          />
          <ArrowDown
            className={`size-5 transition-transform duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:transition-none lg:hidden ${
              requesting
                ? "rotate-180"
                : ""
            }`}
          />
        </span>

        <div className={requesting ? "order-1" : "order-3"}>
        <Controller
          control={form.control}
          name="destinationWarehouseId"
          render={({ field }) => (
            <FormField
              id="trf-destination"
              label={t("transfers.fields.destination")}
              required
              description={t(
                requesting
                  ? "transfers.form.intent.destinationMine"
                  : "transfers.form.destinationHint",
              )}
              error={fieldErrorText(
                errors.destinationWarehouseId,
                t,
              )}
            >
              <Combobox
                id="trf-destination"
                value={field.value}
                onValueChange={(next) => {
                  field.onChange(next);
                  /*
                   * Requesting: a new "To" has its
                   * own senders, "From" starts
                   * over.
                   */
                  if (requesting) {
                    form.setValue(
                      "sourceWarehouseId",
                      "",
                    );
                    resetLineSources();
                  }
                }}
                onBlur={field.onBlur}
                disabled={
                  !requesting &&
                  !values.sourceWarehouseId
                }
                selectedLabel={
                  values.destinationWarehouseId
                    ? destinationName
                    : undefined
                }
                isLoading={
                  destinations.isLoading
                }
                loadingLabel={t(
                  "supplyLinks.picker.loading",
                )}
                isInvalid={
                  Boolean(
                    errors.destinationWarehouseId,
                  ) ||
                  (!requesting &&
                    destinations.currentUnlinked)
                }
                options={
                  requesting
                    ? warehouseOptions("")
                    : destinations.options
                }
                placeholder={
                  !requesting &&
                  !values.sourceWarehouseId
                    ? t("supplyLinks.picker.sourceFirst")
                    : t("movements.form.warehousePlaceholder")
                }
                emptyLabel={t(
                  "common.noMatches",
                )}
              />
            </FormField>
          )}
        />
        </div>

        {/* What will happen, in one sentence */}
        {values.sourceWarehouseId &&
          values.destinationWarehouseId && (
            <p className="flex flex-wrap items-center gap-2 rounded-input border border-brand-primary/25 bg-brand-primary/5 px-3 py-2.5 type-body-sm text-fg order-4 lg:col-span-3">
              <Info
                aria-hidden="true"
                className="size-4 shrink-0 text-brand-primary"
              />
              <span className="min-w-0 flex-1">
                {t(
                  requesting
                    ? "transfers.form.summary.request"
                    : "transfers.form.summary.send",
                  {
                    from: sourceName,
                    to: destinationName,
                  },
                )}
              </span>
              {isReturnRoute(
                typeOf(values.sourceWarehouseId),
                typeOf(values.destinationWarehouseId),
              ) && (
                <Badge variant="neutral">
                  {t("supplyLinks.return")}
                </Badge>
              )}
            </p>
          )}

        {requesting && sources.isEmpty && (
          <div className="order-5 lg:col-span-3">
            <NoLinksBanner
              title={t(
                "supplyLinks.picker.noSources",
                {
                  name: destinationName,
                },
              )}
              description={t(
                "supplyLinks.picker.noTargetsHint",
              )}
            />
          </div>
        )}

        {!requesting && destinations.isEmpty && (
          <div className="order-5 lg:col-span-3">
            <NoLinksBanner
              title={t(
                "supplyLinks.picker.noTargets",
                {
                  name: sourceName,
                },
              )}
              description={t(
                "supplyLinks.picker.noTargetsHint",
              )}
            />
          </div>
        )}

        {((!requesting && destinations.currentUnlinked) ||
          (requesting && sources.currentUnlinked)) && (
          <div className="order-5 lg:col-span-3">
            <NoLinksBanner
              title={t(
                "supplyLinks.picker.unlinkedTitle",
              )}
              description={t(
                "supplyLinks.picker.unlinkedHint",
              )}
            />
          </div>
        )}

        <FormField
          id="trf-notes"
          label={t("transfers.fields.notes")}
          error={fieldErrorText(
            errors.notes,
            t,
          )}
          className="order-6 lg:col-span-3"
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
                mode={intent}
                sourceWarehouseId={
                  values.sourceWarehouseId
                }
                stock={stockList}
                availableOf={availableOf}
                shelfRows={shelfRows}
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
          {(!saved || canUpdate) && (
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
          )}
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
