import {
  useState,
} from "react";

import {
  BookPlus,
  CheckCircle2,
  Copy,
  FolderTree,
  Link2Off,
  Library,
  Lock,
} from "lucide-react";

import {
  Link,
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
  EmptyState,
  ErrorState,
  FormField,
  InfoBanner,
  PageHeader,
  Select,
  Skeleton,
  toast,
} from "@onsetway/ui";

import {
  useHeadOfficeCan,
} from "../../../lib/use-head-office-can";

import {
  bookSetupOptions,
} from "../accounting-logic";

import {
  ACC,
} from "../accounting-permissions";

import {
  useBooks,
  useUpdateBook,
} from "../accounting.queries";

import type {
  Book,
  CashAccountMode,
} from "../accounting.types";

import {
  useAccountingErrorToast,
} from "../components/use-accounting-error-toast";

import {
  InitializeBookSheet,
} from "./InitializeBookSheet";

/*
 * ==========================================
 * ACCOUNTING BOOKS — /accounting/books
 * ==========================================
 *
 * GET /accounting/books (chart-of-accounts
 * .view): one book for the mother (head
 * office) and one per branch, each with its
 * own chart and entries.
 *
 *  ┌ Head office · mother ─────────────────┐
 *  │ Semi-automatic · 74 accounts           │
 *  │ ✓ Ready to post   Cash: per branch ▾   │
 *  │ [Chart] [System accounts]              │
 *  └────────────────────────────────────────┘
 *  ┌ Abdoun ────────────────────────────────┐
 *  │ Not open yet — opens by itself on its  │
 *  │ first automatic entry (semi)  [Open]   │
 *  └────────────────────────────────────────┘
 *
 * Opening a book and the cash-account mode
 * need acc.coa-mode.choose for the whole
 * restaurant; the mother comes first.
 */
export function BooksPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  const {
    t: tCommon,
  } =
    useTranslation(
      "common",
    );

  const canChoose =
    useHeadOfficeCan(ACC.modeChoose);

  const canMap =
    useCan(ACC.mappingConfigure);

  const books =
    useBooks();

  const update =
    useUpdateBook();

  const showError =
    useAccountingErrorToast();

  const [
    opening,
    setOpening,
  ] =
    useState<Book | null>(null);

  const all =
    books.data ?? [];

  const mother =
    all.find((book) => book.isMother) ?? null;

  const setCashMode =
    (book: Book, mode: CashAccountMode) => {
      update.mutate(
        { branchId: book.branchId, mode },
        {
          onSuccess: () => toast.success(t("books.cashModeSaved", { name: book.branchName })),
          onError: showError,
        },
      );
    };

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("books.title")}
        description={t("books.description")}
      />

      {books.isPending ? (
        <Skeleton className="h-64 rounded-card" />
      ) : books.isError ? (
        <div className="rounded-card border border-border bg-surface py-10">
          <ErrorState
            title={tCommon("composite.errorTitle")}
            description={tCommon("composite.errorDescription")}
            retryLabel={tCommon("composite.retry")}
            onRetry={() => {
              void books.refetch();
            }}
          />
        </div>
      ) : all.length === 0 ? (
        <div className="rounded-card border border-border bg-surface py-10">
          <EmptyState
            icon={
              <Library
                aria-hidden="true"
                className="size-6"
              />
            }
            title={t("books.empty")}
          />
        </div>
      ) : (
        <>
          {mother && !mother.initialized && (
            <InfoBanner
              tone="info"
              icon={<BookPlus />}
              title={t("books.motherFirst")}
              description={t("books.motherFirstHint")}
            />
          )}

          <ul className="grid gap-3 lg:grid-cols-2">
            {all.map((book) => {
              const options = bookSetupOptions(book, mother);
              const search = book.isMother ? "" : `?book=${book.branchId}`;

              return (
                <li
                  key={book.branchId}
                  className="flex flex-col gap-3 rounded-card border border-border bg-surface p-4"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="type-body font-semibold text-fg">{book.branchName}</h2>
                    {book.isMother && <Badge variant="primary">{t("books.mother")}</Badge>}
                    {book.initialized && book.mode && <Badge variant="info">{t(`books.modes.${book.mode}`)}</Badge>}
                    {book.linkedToMother && (
                      <Badge variant="neutral">
                        <Copy
                          aria-hidden="true"
                          className="size-3"
                        />
                        {t("books.linked")}
                      </Badge>
                    )}
                  </div>

                  {book.initialized ? (
                    <>
                      <p className="type-caption text-fg-secondary">{t("books.accountsCount", { count: book.accountsCount })}</p>

                      {book.readyToPost ? (
                        <p className="inline-flex items-center gap-1.5 type-body-sm text-success">
                          <CheckCircle2
                            aria-hidden="true"
                            className="size-4"
                          />
                          {t("books.ready")}
                        </p>
                      ) : (
                        <InfoBanner
                          tone="warning"
                          icon={<Link2Off />}
                          title={t("books.notReady", { count: book.unmappedKeys.length })}
                          description={t("books.notReadyHint")}
                        />
                      )}

                      {canChoose ? (
                        <FormField
                          id={`book-cash-${book.branchId}`}
                          label={t("books.cashMode")}
                          description={t("books.cashModeHint")}
                          className="gap-1 sm:max-w-xs"
                        >
                          <Select
                            aria-label={t("books.cashMode")}
                            dir={i18n.dir()}
                            value={book.cashAccountMode ?? "per_branch"}
                            disabled={update.isPending}
                            onValueChange={(value) => setCashMode(book, value as CashAccountMode)}
                            options={[
                              { value: "per_branch", label: t("books.cashModes.per_branch") },
                              { value: "per_drawer", label: t("books.cashModes.per_drawer") },
                            ]}
                          />
                        </FormField>
                      ) : (
                        book.cashAccountMode && (
                          <p className="type-caption text-fg-secondary">
                            {t("books.cashMode")}: {t(`books.cashModes.${book.cashAccountMode}`)}
                          </p>
                        )
                      )}

                      <div className="mt-auto flex flex-wrap gap-2">
                        <Link
                          to={`/accounting/accounts${search}`}
                          className={buttonVariants({ size: "sm", variant: "outline" })}
                        >
                          <FolderTree
                            aria-hidden="true"
                            className="size-4"
                          />
                          {t("books.openChart")}
                        </Link>
                        {canMap && (
                          <Link
                            to={`/accounting/mappings${search}`}
                            className={buttonVariants({ size: "sm", variant: "ghost" })}
                          >
                            {t("books.openMappings")}
                          </Link>
                        )}
                      </div>
                    </>
                  ) : (
                    <>
                      <p className="type-body-sm text-fg-secondary">
                        {book.isMother
                          ? t("books.notOpenMother")
                          : options.needsMotherFirst
                            ? t("books.waitsForMother")
                            : book.defaultMode === "scratch"
                              ? t("books.mustOpen")
                              : t("books.opensItself", { mode: t(`books.modes.${book.defaultMode}`) })}
                      </p>

                      {canChoose ? (
                        options.canOpen && (
                          <div className="mt-auto">
                            <Button
                              size="sm"
                              onClick={() => setOpening(book)}
                            >
                              <BookPlus
                                aria-hidden="true"
                                className="size-4"
                              />
                              {t("books.open")}
                            </Button>
                          </div>
                        )
                      ) : (
                        <p className="inline-flex items-center gap-2 type-caption text-fg-muted">
                          <Lock
                            aria-hidden="true"
                            className="size-3.5"
                          />
                          {t("books.noPermission")}
                        </p>
                      )}
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}

      {opening && (
        <InitializeBookSheet
          book={opening}
          mother={mother}
          onOpenChange={(open) => {
            if (!open) {
              setOpening(null);
            }
          }}
        />
      )}
    </section>
  );
}
