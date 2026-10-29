import {
  useMemo,
} from "react";

import {
  CheckCircle2,
  Link2,
  Link2Off,
  Lock,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  buttonVariants,
  EmptyState,
  ErrorState,
  InfoBanner,
  PageHeader,
  Skeleton,
  toast,
} from "@onsetway/ui";

import {
  mappingChoices,
} from "../accounting-logic";

import {
  ACC,
} from "../accounting-permissions";

import {
  useAccountTree,
  useMappings,
  useSaveMapping,
} from "../accounting.queries";

import {
  MAPPING_GROUPS,
  type Account,
  type Mapping,
  type MappingGroup,
} from "../accounting.types";

import {
  AccountPicker,
} from "../components/accounting-ui";

import {
  BookPicker,
} from "../components/book-picker";

import {
  useBookParam,
} from "../components/use-book-param";

import {
  useAccountingErrorToast,
} from "../components/use-accounting-error-toast";

/*
 * ==========================================
 * SYSTEM ACCOUNTS — /accounting/mappings
 * ==========================================
 *
 * GET /accounting/account-mappings?book_branch_id
 * (chart-of-accounts.view, §5): where each
 * book's automatic entries go, by group
 * (cash, receivables & stock, liabilities…).
 *
 *  Book [Head office ▾]          ✓ Ready to post
 *  Cash and collections
 *    Cashier drawer   1101001 · Cashier drawer
 *    Main cash        ⚠ not mapped
 *
 * Only a "from scratch" book that isn't a
 * copy can change them (editable): picking
 * an account saves at once (PUT, account-
 * mapping.configure). Everywhere else they
 * are fixed and shown read-only. The
 * account must be level 4, active, of this
 * book and of the key's type ("other" always
 * fits; accounts payable may be a parent).
 */
export function AccountMappingsPage() {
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

  const canConfigure =
    useCan(ACC.mappingConfigure);

  const {
    books,
    book,
    bookId,
    openBooks,
    setBook,
  } =
    useBookParam();

  const mappings =
    useMappings(bookId);

  const editable =
    Boolean(mappings.data?.editable) && canConfigure;

  const tree =
    useAccountTree(bookId, editable);

  const save =
    useSaveMapping();

  const showError =
    useAccountingErrorToast();

  const byKey =
    useMemo(
      () => new Map((mappings.data?.items ?? []).map((item) => [item.key, item])),
      [mappings.data],
    );

  const unmapped =
    mappings.data?.unmappedKeys.length ?? 0;

  const loading =
    books.isPending || (Boolean(bookId) && mappings.isPending);

  const failed =
    books.isError || mappings.isError;

  const onPick =
    (mapping: Mapping, accountId: string) => {
      if (!bookId || !accountId || accountId === mapping.account?.accountId) {
        return;
      }

      save.mutate(
        { key: mapping.key, bookId, accountId },
        {
          onSuccess: (result) => {
            const saved = result.items.find((item) => item.key === mapping.key)?.account;

            toast.success(t("mappings.saved", { key: t(`mappings.keys.${mapping.key}.title`), account: saved ? `${saved.code} · ${saved.name}` : "" }));
          },
          onError: showError,
        },
      );
    };

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("mappings.title")}
        description={t("mappings.description")}
      />

      {loading ? (
        <Skeleton className="h-80 rounded-card" />
      ) : failed ? (
        <div className="rounded-card border border-border bg-surface py-10">
          <ErrorState
            title={tCommon("composite.errorTitle")}
            description={tCommon("composite.errorDescription")}
            retryLabel={tCommon("composite.retry")}
            onRetry={() => {
              void books.refetch();
              void mappings.refetch();
            }}
          />
        </div>
      ) : !book || !mappings.data ? (
        <div className="rounded-card border border-border bg-surface py-10">
          <EmptyState
            icon={
              <Link2Off
                aria-hidden="true"
                className="size-6"
              />
            }
            title={t("books.noOpenBook")}
            description={t("books.noOpenBookHint")}
            action={
              <Link
                to="/accounting/books"
                className={buttonVariants({ size: "sm", variant: "outline" })}
              >
                {t("books.goToBooks")}
              </Link>
            }
          />
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <BookPicker
              id="mappings-book"
              books={openBooks}
              value={book}
              onChange={setBook}
            />
            {unmapped === 0 ? (
              <Badge variant="success">
                <CheckCircle2
                  aria-hidden="true"
                  className="size-3.5"
                />
                {t("books.ready")}
              </Badge>
            ) : (
              <Badge variant="warning">{t("mappings.unmappedCount", { count: unmapped })}</Badge>
            )}
          </div>

          {!mappings.data.editable && (
            <InfoBanner
              tone="info"
              icon={<Lock />}
              title={t("mappings.locked")}
              description={t("mappings.lockedHint", { mode: t(`books.modes.${mappings.data.mode}`) })}
            />
          )}

          {mappings.data.editable && !canConfigure && (
            <InfoBanner
              tone="info"
              icon={<Lock />}
              title={t("mappings.noPermission")}
            />
          )}

          {(Object.keys(MAPPING_GROUPS) as MappingGroup[]).map((group) => {
            const items = MAPPING_GROUPS[group].map((key) => byKey.get(key)).filter((item): item is Mapping => Boolean(item));

            if (items.length === 0) {
              return null;
            }

            return (
              <section
                key={group}
                aria-labelledby={`mappings-${group}`}
                className="rounded-card border border-border bg-surface"
              >
                <h2
                  id={`mappings-${group}`}
                  className="border-b border-border px-4 py-3 type-body-sm font-semibold text-fg"
                >
                  {t(`mappings.groups.${group}`)}
                </h2>
                <ul className="divide-y divide-border">
                  {items.map((mapping) => (
                    <MappingRow
                      key={mapping.key}
                      mapping={mapping}
                      editable={editable}
                      accounts={tree.data ?? []}
                      busy={save.isPending}
                      onPick={(accountId) => onPick(mapping, accountId)}
                    />
                  ))}
                </ul>
              </section>
            );
          })}

          {mappings.data.items
            .filter((item) => !(Object.values(MAPPING_GROUPS) as readonly (readonly string[])[]).some((keys) => keys.includes(item.key)))
            .map((mapping) => (
              <p
                key={mapping.key}
                className="type-caption text-fg-secondary"
              >
                {mapping.label}: {mapping.account ? `${mapping.account.code} · ${mapping.account.name}` : t("mappings.notMapped")}
              </p>
            ))}
        </>
      )}
    </section>
  );
}

function MappingRow({
  mapping,
  editable,
  accounts,
  busy,
  onPick,
}: {
  mapping: Mapping;
  editable: boolean;
  accounts: readonly Account[];
  busy: boolean;
  onPick: (accountId: string) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  const choices =
    useMemo(
      () => mappingChoices(mapping.key, accounts),
      [mapping.key, accounts],
    );

  const title =
    t(`mappings.keys.${mapping.key}.title`, { defaultValue: mapping.label });

  return (
    <li className="flex flex-col gap-2 px-4 py-3 md:flex-row md:items-center md:justify-between">
      <div className="min-w-0">
        <p className="flex items-center gap-2 type-body-sm font-medium text-fg">
          {mapping.account ? (
            <Link2
              aria-hidden="true"
              className="size-4 text-success"
            />
          ) : (
            <Link2Off
              aria-hidden="true"
              className="size-4 text-warning"
            />
          )}
          {title}
        </p>
        <p className="type-caption text-fg-secondary">{t(`mappings.keys.${mapping.key}.description`, { defaultValue: "" })}</p>
      </div>
      <div className="w-full md:w-80">
        {editable ? (
          <AccountPicker
            id={`mapping-${mapping.key}`}
            accounts={choices}
            value={mapping.account?.accountId ?? ""}
            onChange={onPick}
            disabled={busy}
            placeholder={t("mappings.pickAccount")}
            isInvalid={!mapping.account}
          />
        ) : mapping.account ? (
          <p className="type-body-sm text-fg">
            <bdi
              dir="ltr"
              className="font-mono text-fg-secondary"
            >
              {mapping.account.code}
            </bdi>{" "}
            · {mapping.account.name}
          </p>
        ) : (
          <Badge variant="warning">{t("mappings.notMapped")}</Badge>
        )}
      </div>
    </li>
  );
}
