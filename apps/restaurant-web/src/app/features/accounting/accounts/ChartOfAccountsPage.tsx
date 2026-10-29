import {
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  BookMarked,
  CircleOff,
  Copy,
  FolderPlus,
  FolderTree,
  Link2Off,
  Lock,
  Pencil,
  Trash2,
} from "lucide-react";

import {
  Link,
  useNavigate,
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
  Collapsible,
  DeleteDialog,
  EmptyState,
  ErrorState,
  InfoBanner,
  PageHeader,
  RowActionsMenu,
  SearchBar,
  SegmentedControl,
  Skeleton,
  Switch,
  toast,
  TreeList,
  type RowActionItem,
  type TreeListNode,
} from "@onsetway/ui";

import {
  accountCaps,
  accountLabel,
  matchAccounts,
} from "../accounting-logic";

import {
  ACC,
} from "../accounting-permissions";

import {
  useAccountingSettings,
  useAccountTree,
  useBookTrees,
  useDeleteAccount,
} from "../accounting.queries";

import type {
  Account,
  Book,
} from "../accounting.types";

import {
  AccountTypeBadge,
  Amount,
} from "../components/accounting-ui";

import {
  BookPicker,
} from "../components/book-picker";

import {
  useAccountingErrorToast,
} from "../components/use-accounting-error-toast";

import {
  useBookParam,
} from "../components/use-book-param";

import {
  AccountFormSheet,
} from "./AccountFormSheet";

import {
  AccountingSetup,
} from "./AccountingSetup";

type View = "book" | "all";

/*
 * ==========================================
 * CHART OF ACCOUNTS — /accounting/accounts
 * ==========================================
 *
 * GET /accounting/accounts?book_branch_id
 * &tree=true[&with_balances=true]
 * (chart-of-accounts.view, §4). 4 levels:
 * type (1) · group (11) · category (1101) ·
 * account (1101001); entries go on level 4.
 *
 *  Book [Head office ▾]  (One book | All books)  ☐ Balances
 *  › 1 Assets                         Asset
 *    › 11 Current assets
 *      › 1101 Cash                    Category
 *          1101001 Cashier drawer  System · Cash   1,250.000  ⋯
 *
 * - "All books": every open book the user
 *   sees, each folded under its name
 *   (?tree=true without a book), read only
 * - search by code, name or a translation
 * - ⋯ by accountCaps: Add (under a category),
 *   Edit (name + 9 languages, on/off, cash
 *   flow, mother account), Delete (level 4,
 *   not a system account, not automatic /
 *   from the mother), Ledger
 * - a warning when system accounts aren't
 *   mapped → System accounts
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

  const navigate =
    useNavigate();

  const can = {
    configure: useCan(ACC.chartConfigure),
    deactivate: useCan(ACC.chartDeactivate),
  };

  const canLedger =
    useCan(ACC.ledgerView);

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

  const [
    view,
    setView,
  ] =
    useState<View>("book");

  const [
    balances,
    setBalances,
  ] =
    useState(false);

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

  const [
    removing,
    setRemoving,
  ] =
    useState<Account | null>(null);

  const initialized =
    Boolean(book);

  const tree =
    useAccountTree(bookId, initialized && view === "book", balances);

  const groups =
    useBookTrees(initialized && view === "all", balances);

  const settings =
    useAccountingSettings(canViewSettings && initialized);

  const remove =
    useDeleteAccount();

  const showError =
    useAccountingErrorToast();

  const accounts =
    useMemo(
      () => matchAccounts(tree.data ?? [], search, showInactive),
      [tree.data, search, showInactive],
    );

  const ledgerLink =
    (account: Account, ofBook: string | null) =>
      `/accounting/general-ledger?account=${account.id}${ofBook && ofBook !== mother?.branchId ? `&book=${ofBook}` : ""}`;

  const menuFor =
    (account: Account): RowActionItem[] => {
      const caps = accountCaps(account, book, can);
      const items: RowActionItem[] = [];

      if (caps.add) {
        items.push({ id: "add", label: t("accounts.actions.add"), icon: <FolderPlus />, onSelect: () => setAdding(account) });
      }

      if (caps.rename || caps.toggle || caps.cashFlow || caps.motherLink) {
        items.push({ id: "edit", label: t("accounts.actions.edit"), icon: <Pencil />, onSelect: () => setEditing(account) });
      }

      if (canLedger && account.level === 4) {
        items.push({ id: "ledger", label: t("accounts.actions.ledger"), icon: <BookMarked />, onSelect: () => navigate(ledgerLink(account, bookId)) });
      }

      if (caps.remove) {
        items.push({ id: "delete", label: t("accounts.actions.delete"), icon: <Trash2 />, onSelect: () => setRemoving(account) });
      }

      return items;
    };

  const toNodes =
    (list: readonly Account[], withMenu: boolean): TreeListNode[] =>
      list.map((account) => {
        const menu = withMenu ? menuFor(account) : [];

        return {
          id: account.id,
          parentId: account.parentId,
          emphasis: account.level === 1,
          content: (
            <div className="flex min-w-0 items-center gap-3">
              <span
                dir="ltr"
                className={`shrink-0 font-mono type-body-sm ${account.isPostable ? "text-fg-secondary" : "font-semibold text-brand-primary"}`}
              >
                {account.code}
              </span>
              <span className={`min-w-0 truncate type-body-sm ${account.isPostable ? "text-fg" : "font-semibold text-fg"} ${account.isActive ? "" : "text-fg-muted line-through"}`}>
                {account.name}
              </span>
            </div>
          ),
          aside: (
            <>
              <AccountBadges
                account={account}
                books={openBooks}
              />
              {balances && account.balance !== null && (
                <span className="type-body-sm">
                  <Amount
                    value={account.balance}
                    nature
                    strong={!account.isPostable}
                  />
                </span>
              )}
              {menu.length > 0 && (
                <RowActionsMenu
                  dir={i18n.dir()}
                  label={t("accounts.actionsFor", { account: accountLabel(account) })}
                  items={menu}
                />
              )}
            </>
          ),
        };
      });

  const treeList =
    (list: readonly Account[], withMenu: boolean, label: string) =>
      list.length === 0 ? (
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
          key={search ? "search" : "tree"}
          aria-label={label}
          nodes={toNodes(list, withMenu)}
          collapsible={{
            defaultExpandedDepth: search ? undefined : 2,
            expandLabel: (node) => t("accounts.expand", { account: list.find((account) => account.id === node.id)?.name ?? "" }),
            collapseLabel: (node) => t("accounts.collapse", { account: list.find((account) => account.id === node.id)?.name ?? "" }),
          }}
        />
      );

  const unmapped =
    book?.unmappedKeys ?? [];

  const failed =
    books.isError || (view === "book" ? tree.isError : groups.isError);

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("accounts.title")}
        description={t("accounts.description")}
      />

      {books.isPending ? (
        <Skeleton className="h-64 rounded-card" />
      ) : failed ? (
        <div className="rounded-card border border-border bg-surface py-10">
          <ErrorState
            title={tCommon("composite.errorTitle")}
            description={tCommon("composite.errorDescription")}
            retryLabel={tCommon("composite.retry")}
            onRetry={() => {
              void books.refetch();
              void tree.refetch();
              void groups.refetch();
            }}
          />
        </div>
      ) : (
        <>
          {(!mother?.initialized || (settings.data && !settings.data.isConfigured)) && <AccountingSetup mother={mother} />}

          {book && (
            <>
              <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                  {view === "book" && (
                    <BookPicker
                      id="chart-book"
                      books={openBooks}
                      value={book}
                      onChange={setBook}
                    />
                  )}
                  {openBooks.length > 1 && (
                    <SegmentedControl
                      dir={i18n.dir()}
                      aria-label={t("accounts.view.label")}
                      value={view}
                      onValueChange={(value) => setView(value as View)}
                      options={[
                        { value: "book", label: t("accounts.view.book") },
                        { value: "all", label: t("accounts.view.all") },
                      ]}
                    />
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-4">
                  <label className="flex items-center gap-3">
                    <span className="type-body-sm text-fg">{t("accounts.showBalances")}</span>
                    <Switch
                      checked={balances}
                      onCheckedChange={setBalances}
                    />
                  </label>
                  {view === "book" && (
                    <label className="flex items-center gap-3">
                      <span className="type-body-sm text-fg">{t("accounts.showInactive")}</span>
                      <Switch
                        checked={showInactive}
                        onCheckedChange={setShowInactive}
                      />
                    </label>
                  )}
                </div>
              </div>

              {view === "book" ? (
                <>
                  {book.mode === "auto" && (
                    <InfoBanner
                      tone="info"
                      icon={<Lock />}
                      title={t("accounts.autoLocked")}
                    />
                  )}

                  {book.linkedToMother && (
                    <InfoBanner
                      tone="info"
                      icon={<Copy />}
                      title={t("accounts.linkedCopy")}
                    />
                  )}

                  {unmapped.length > 0 && (
                    <InfoBanner
                      tone="warning"
                      icon={<Link2Off />}
                      title={t("accounts.unmapped.title", { count: unmapped.length })}
                      description={t("accounts.unmapped.description")}
                      action={
                        <Link
                          to={`/accounting/mappings${book.isMother ? "" : `?book=${book.branchId}`}`}
                          className={buttonVariants({ size: "sm", variant: "outline" })}
                        >
                          {t("accounts.unmapped.action")}
                        </Link>
                      }
                    />
                  )}

                  <div className="w-full sm:max-w-sm">
                    <SearchBar
                      value={search}
                      onValueChange={setSearch}
                      onSubmit={() => undefined}
                      placeholder={t("accounts.search")}
                      searchLabel={tCommon("composite.searchLabel")}
                      clearLabel={tCommon("composite.clearSearch")}
                    />
                  </div>

                  {tree.isPending ? <Skeleton className="h-80 rounded-card" /> : treeList(accounts, true, t("accounts.title"))}
                </>
              ) : groups.isPending ? (
                <Skeleton className="h-80 rounded-card" />
              ) : (
                <div className="space-y-3">
                  <p className="type-caption text-fg-secondary">{t("accounts.view.allHint")}</p>
                  {(groups.data ?? []).map((group) => (
                    <Collapsible
                      key={group.bookId}
                      defaultOpen={group.isMother}
                      title={group.isMother ? t("books.motherName", { name: group.bookName }) : group.bookName}
                      meta={
                        <span className="flex flex-wrap gap-1.5">
                          <Badge variant="info">{t(`books.modes.${group.mode}`)}</Badge>
                          {group.linkedToMother && <Badge variant="neutral">{t("books.linked")}</Badge>}
                        </span>
                      }
                    >
                      {treeList(group.accounts.filter((account) => account.isActive), false, group.bookName)}
                    </Collapsible>
                  ))}
                </div>
              )}
            </>
          )}
        </>
      )}

      {adding && book && (
        <AccountFormSheet
          parent={adding}
          book={book}
          mother={mother}
          onOpenChange={(open) => !open && setAdding(null)}
        />
      )}

      {editing && book && (
        <AccountFormSheet
          account={editing}
          book={book}
          mother={mother}
          caps={accountCaps(editing, book, can)}
          onOpenChange={(open) => !open && setEditing(null)}
        />
      )}

      {removing && (
        <DeleteDialog
          open
          onOpenChange={(open) => !open && setRemoving(null)}
          title={t("accounts.delete.title", { account: accountLabel(removing) })}
          description={t("accounts.delete.description")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("accounts.delete.action")}
          confirmLoadingLabel={t("common.saving")}
          onConfirm={async () => {
            await remove.mutateAsync(removing.id);
            toast.success(t("accounts.delete.done", { account: accountLabel(removing) }));
          }}
          onConfirmError={showError}
        />
      )}
    </section>
  );
}

/*
 * What kind of account this is, at a glance.
 */
function AccountBadges({
  account,
  books,
}: {
  account: Account;
  books: readonly Book[];
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  const badges: ReactNode[] = [];

  if (account.level === 1) {
    badges.push(
      <AccountTypeBadge
        key="type"
        type={account.type}
      />,
    );
  } else if (account.level === 3) {
    badges.push(<Badge key="category">{t("accounts.category")}</Badge>);
  } else if (account.level === 2) {
    badges.push(<Badge key="group">{t("accounts.group")}</Badge>);
  }

  if (account.systemKey) {
    badges.push(
      <Badge
        key="system"
        variant="primary"
      >
        {t("accounts.system")}
      </Badge>,
    );
  }

  if (account.counterpartBranchId) {
    badges.push(
      <Badge
        key="counterpart"
        variant="info"
      >
        {t("accounts.counterpart", { name: books.find((item) => item.branchId === account.counterpartBranchId)?.branchName ?? "—" })}
      </Badge>,
    );
  }

  if (account.fromMother && account.level === 4) {
    badges.push(<Badge key="mother">{t("accounts.fromMother")}</Badge>);
  }

  if (account.cashFlowClass) {
    badges.push(
      <Badge
        key="cash-flow"
        variant="neutral"
      >
        {t(`accounts.cashFlow.${account.cashFlowClass}`)}
      </Badge>,
    );
  }

  if (!account.isActive) {
    badges.push(
      <Badge
        key="off"
        variant="neutral"
      >
        <CircleOff
          aria-hidden="true"
          className="size-3"
        />
        {t("accounts.inactive")}
      </Badge>,
    );
  }

  return badges.length ? <div className="hidden items-center gap-1.5 md:flex">{badges}</div> : null;
}
