import {
  useMemo,
  useState,
} from "react";

import {
  CircleOff,
  Copy,
  FolderPlus,
  FolderTree,
  Link2Off,
  Lock,
  Pencil,
  Power,
  PowerOff,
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
  buttonVariants,
  EmptyState,
  ErrorState,
  InfoBanner,
  PageHeader,
  RowActionsMenu,
  SearchBar,
  Skeleton,
  Switch,
  TreeList,
  type RowActionItem,
  type TreeListNode,
} from "@onsetway/ui";

import {
  accountLabel,
  matchAccounts,
} from "../accounting-logic";

import {
  ACC,
} from "../accounting-permissions";

import {
  useAccountingSettings,
  useAccountTree,
} from "../accounting.queries";

import type {
  Account,
} from "../accounting.types";

import {
  AccountTypeBadge,
} from "../components/accounting-ui";

import {
  BookPicker,
} from "../components/book-picker";

import {
  useBookParam,
} from "../components/use-book-param";

import {
  AccountFormSheet,
} from "./AccountFormSheet";

import {
  AccountingSetup,
} from "./AccountingSetup";

/*
 * New accounts go under a category (level 3)
 * and take entries (level 4, §4).
 */
const CATEGORY_LEVEL = 3;

/*
 * ==========================================
 * CHART OF ACCOUNTS — /accounting/accounts
 * ==========================================
 *
 * One book at a time (?book=, the mother by
 * default). No open book or no fiscal year
 * yet → the setup (AccountingSetup).
 * GET /accounting/accounts?book_branch_id
 * &tree=true (acc.chart-of-accounts.view):
 *
 *  › 1 Assets                     Asset
 *    › 11 Current assets
 *        1101 Cash                       ⋯
 *
 * - folds / unfolds (levels 1–2 open)
 * - search by code or name (keeps parents)
 * - "Show inactive"
 * - ⋯ (…configure): Add account under a
 *   category (level 3), Rename / turn on-off
 *   — not in an automatic chart, not on what
 *   comes from the mother (a linked copy);
 *   types, categories and system accounts:
 *   rename only
 * - a warning when system accounts aren't
 *   mapped (automatic entries would fail) →
 *   link to Mappings
 */
export function ChartOfAccountsPage() {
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
    useCan(ACC.chartConfigure);

  const canMap =
    useCan(ACC.chartView);

  const canViewSettings =
    useCan(ACC.periodView);

  const {
    books,
    book,
    bookId,
    openBooks,
    mother,
    setBook,
  } =
    useBookParam();

  const initialized =
    Boolean(book);

  const tree =
    useAccountTree(bookId, initialized);

  const settings =
    useAccountingSettings(
      canViewSettings &&
        initialized,
    );

  const [
    search,
    setSearch,
  ] =
    useState("");

  const [
    showInactive,
    setShowInactive,
  ] =
    useState(false);

  const [
    adding,
    setAdding,
  ] =
    useState<Account | null>(null);

  const [
    editing,
    setEditing,
  ] =
    useState<Account | null>(null);

  const accounts =
    useMemo(
      () =>
        matchAccounts(
          tree.data ?? [],
          search,
          showInactive,
        ),
      [tree.data, search, showInactive],
    );

  const menuFor =
    (account: Account): RowActionItem[] => {
      if (
        !canConfigure ||
        book?.mode === "auto" ||
        account.fromMother
      ) {
        return [];
      }

      const items: RowActionItem[] = [];

      if (
        account.isActive &&
        account.level === CATEGORY_LEVEL
      ) {
        items.push({
          id: "add",
          label: t("accounts.actions.add"),
          icon: <FolderPlus />,
          onSelect: () =>
            setAdding(account),
        });
      }

      items.push({
        id: "edit",
        label: account.isSystem
          ? t("accounts.actions.rename")
          : account.isActive
            ? t("accounts.actions.editOrDisable")
            : t("accounts.actions.editOrEnable"),
        icon: account.isSystem ? (
          <Pencil />
        ) : account.isActive ? (
          <PowerOff />
        ) : (
          <Power />
        ),
        onSelect: () =>
          setEditing(account),
      });

      return items;
    };

  const nodes: TreeListNode[] =
    accounts.map((account) => {
      const menu =
        menuFor(account);

      return {
        id: account.id,
        parentId: account.parentId,
        emphasis:
          account.level === 1,
        content: (
          <div className="flex min-w-0 items-center gap-3">
            <span
              dir="ltr"
              className={`
                shrink-0
                font-mono
                type-body-sm
                ${
                  account.isPostable
                    ? "text-fg-secondary"
                    : "font-semibold text-brand-primary"
                }
              `}
            >
              {account.code}
            </span>
            <span
              className={`
                min-w-0
                truncate
                type-body-sm
                ${
                  account.isPostable
                    ? "text-fg"
                    : "font-semibold text-fg"
                }
                ${
                  account.isActive
                    ? ""
                    : "text-fg-muted line-through"
                }
              `}
            >
              {account.name}
            </span>
          </div>
        ),
        aside: (
          <>
            <div className="hidden items-center gap-1.5 sm:flex">
              {account.level === 1 && (
                <AccountTypeBadge
                  type={account.type}
                />
              )}
              {!account.isPostable && (
                <Badge>
                  {t("accounts.group")}
                </Badge>
              )}
              {!account.isActive && (
                <Badge variant="neutral">
                  <CircleOff
                    aria-hidden="true"
                    className="size-3"
                  />
                  {t("accounts.inactive")}
                </Badge>
              )}
            </div>
            {menu.length > 0 && (
              <RowActionsMenu
                dir={i18n.dir()}
                label={t(
                  "accounts.actionsFor",
                  {
                    account:
                      accountLabel(account),
                  },
                )}
                items={menu}
              />
            )}
          </>
        ),
      };
    });

  const unmapped =
    book?.unmappedKeys ?? [];

  const status =
    books;

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("accounts.title")}
        description={t(
          "accounts.description",
        )}
      />

      {status.isPending ? (
        <Skeleton className="h-64 rounded-card" />
      ) : status.isError ? (
        <div className="rounded-card border border-border bg-surface py-10">
          <ErrorState
            title={tCommon("composite.errorTitle")}
            description={tCommon(
              "composite.errorDescription",
            )}
            retryLabel={tCommon("composite.retry")}
            onRetry={() => {
              void status.refetch();
            }}
          />
        </div>
      ) : (
        <>
          {(!mother?.initialized ||
            (settings.data &&
              !settings.data
                .isConfigured)) && (
            <AccountingSetup
              mother={mother}
            />
          )}

          {book && (
            <BookPicker
              id="chart-book"
              books={openBooks}
              value={book}
              onChange={setBook}
            />
          )}

          {book?.mode === "auto" && (
            <InfoBanner
              tone="info"
              icon={<Lock />}
              title={t("accounts.autoLocked")}
            />
          )}

          {book?.linkedToMother && (
            <InfoBanner
              tone="info"
              icon={<Copy />}
              title={t("accounts.linkedCopy")}
            />
          )}

          {initialized &&
            unmapped.length > 0 && (
              <InfoBanner
                tone="warning"
                icon={<Link2Off />}
                title={t("accounts.unmapped.title", {
                  count: unmapped.length,
                })}
                description={t(
                  "accounts.unmapped.description",
                )}
                action={
                  canMap ? (
                    <Link
                      to={`/accounting/mappings${book && !book.isMother ? `?book=${book.branchId}` : ""}`}
                      className={buttonVariants({
                        size: "sm",
                        variant: "outline",
                      })}
                    >
                      {t("accounts.unmapped.action")}
                    </Link>
                  ) : undefined
                }
              />
            )}

          {initialized && (
            <>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="w-full sm:max-w-sm">
                  <SearchBar
                    value={search}
                    onValueChange={setSearch}
                    onSubmit={() => undefined}
                    placeholder={t(
                      "accounts.search",
                    )}
                    searchLabel={tCommon(
                      "composite.searchLabel",
                    )}
                    clearLabel={tCommon(
                      "composite.clearSearch",
                    )}
                  />
                </div>
                <label className="flex items-center gap-3">
                  <span className="type-body-sm text-fg">
                    {t("accounts.showInactive")}
                  </span>
                  <Switch
                    checked={showInactive}
                    onCheckedChange={
                      setShowInactive
                    }
                  />
                </label>
              </div>

              {tree.isPending ? (
                <Skeleton className="h-80 rounded-card" />
              ) : tree.isError ? (
                <ErrorState
                  title={tCommon("composite.errorTitle")}
                  description={tCommon(
                    "composite.errorDescription",
                  )}
                  retryLabel={tCommon("composite.retry")}
                  onRetry={() => {
                    void tree.refetch();
                  }}
                />
              ) : nodes.length === 0 ? (
                <div className="rounded-card border border-border bg-surface py-10">
                  <EmptyState
                    icon={
                      <FolderTree
                        aria-hidden="true"
                        className="size-6"
                      />
                    }
                    title={t("accounts.noMatches")}
                  />
                </div>
              ) : (
                <TreeList
                  key={
                    search
                      ? "search"
                      : "tree"
                  }
                  aria-label={t(
                    "accounts.title",
                  )}
                  nodes={nodes}
                  collapsible={{
                    defaultExpandedDepth:
                      search
                        ? undefined
                        : 2,
                    expandLabel: (node) =>
                      t("accounts.expand", {
                        account:
                          accounts.find(
                            (account) =>
                              account.id ===
                              node.id,
                          )?.name ?? "",
                      }),
                    collapseLabel: (node) =>
                      t("accounts.collapse", {
                        account:
                          accounts.find(
                            (account) =>
                              account.id ===
                              node.id,
                          )?.name ?? "",
                      }),
                  }}
                />
              )}
            </>
          )}
        </>
      )}

      {adding && (
        <AccountFormSheet
          parent={adding}
          onOpenChange={(open) => {
            if (!open) {
              setAdding(null);
            }
          }}
        />
      )}

      {editing && (
        <AccountFormSheet
          account={editing}
          onOpenChange={(open) => {
            if (!open) {
              setEditing(null);
            }
          }}
        />
      )}
    </section>
  );
}
