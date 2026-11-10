import {
  useState,
} from "react";

import {
  Ban,
  NotebookTabs,
  Pencil,
  Plus,
} from "lucide-react";

import {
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
  Button,
  FormField,
  IconButton,
  Input,
  Meter,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  shouldKeepIdempotencyKey,
  useIdempotencyKey,
} from "../../lib/idempotency";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  CHQ,
  useBankAccountNames,
  useCancelChequeBook,
  useChequeBooks,
  useCreateChequeBook,
  useUpdateChequeBook,
} from "./banking-api";

import {
  useBankingErrorToast,
} from "./banking-errors";

import {
  BOOK_STATUSES,
  BOOK_TONE,
  bookBody,
  bookProblems,
  bookRemaining,
  bookSize,
  pageCount,
  type BookValues,
} from "./banking.logic";

import type {
  ChequeBook,
} from "./banking-types";

import {
  BankAccountSelect,
  FilterBox,
  ReasonSheet,
  ToneBadge,
} from "./banking-ui";

const LIMIT = 100;

function NewBookSheet({
  initialAccount,
  onClose,
}: {
  initialAccount: string;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/banking");
  const showError = useBankingErrorToast();
  const create = useCreateChequeBook();
  const idempotency = useIdempotencyKey();
  const [values, setValues] = useState<BookValues>({ bank_account_id: initialAccount, name: "", series_start_no: "", series_end_no: "", notes: "" });
  const [tried, setTried] = useState(false);
  const problems = bookProblems(values);
  const set = (patch: Partial<BookValues>) => setValues((current) => ({ ...current, ...patch }));
  const error = (key: keyof typeof problems) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("books.add")}
      description={t("books.addHint")}
      submitLabel={t("books.create")}
      isSubmitting={create.isPending}
      isDirty={Boolean(values.name || values.series_start_no || values.series_end_no || values.notes)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          await create.mutateAsync({ body: bookBody(values), key: idempotency.key });
          toast.success(t("books.created"));
          onClose();
        } catch (failure) {
          showError(failure);
          if (!shouldKeepIdempotencyKey(failure)) idempotency.renew();
        }
      }}
    >
      <FormField id="book-bank" label={t("common.bankAccount")} required error={error("bank_account_id")}>
        <BankAccountSelect value={values.bank_account_id} onChange={(id) => set({ bank_account_id: id })} activeOnly invalid={Boolean(error("bank_account_id"))} />
      </FormField>
      <FormField id="book-name" label={t("books.name")} description={t("books.nameHint")} error={error("name")}>
        <Input id="book-name" maxLength={100} value={values.name} onChange={(event) => set({ name: event.target.value })} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="book-start" label={t("books.firstNo")} required error={error("series")}>
          <Input id="book-start" inputMode="numeric" dir="ltr" value={values.series_start_no} onChange={(event) => set({ series_start_no: event.target.value.replace(/\D/g, "").slice(0, 12) })} />
        </FormField>
        <FormField id="book-end" label={t("books.lastNo")} required>
          <Input id="book-end" inputMode="numeric" dir="ltr" value={values.series_end_no} onChange={(event) => set({ series_end_no: event.target.value.replace(/\D/g, "").slice(0, 12) })} />
        </FormField>
      </div>
      <FormField id="book-notes" label={t("common.notes")} error={error("notes")}>
        <Textarea id="book-notes" rows={2} maxLength={500} value={values.notes} onChange={(event) => set({ notes: event.target.value })} />
      </FormField>
    </FormSheet>
  );
}

function EditBookSheet({
  book,
  onClose,
}: {
  book: ChequeBook;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/banking");
  const showError = useBankingErrorToast();
  const update = useUpdateChequeBook();
  const [name, setName] = useState(book.name ?? "");
  const [notes, setNotes] = useState(book.notes ?? "");

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("books.edit")}
      description={t("books.editHint")}
      submitLabel={t("common.save")}
      isSubmitting={update.isPending}
      isDirty={name !== (book.name ?? "") || notes !== (book.notes ?? "")}
      size="sm"
      onSubmit={async () => {
        const body: { name?: string | null; notes?: string | null } = {};

        if (name.trim() !== (book.name ?? "")) body.name = name.trim() || null;
        if (notes.trim() !== (book.notes ?? "")) body.notes = notes.trim() || null;
        if (!Object.keys(body).length) {
          onClose();

          return;
        }

        try {
          await update.mutateAsync({ id: book.id, body });
          toast.success(t("books.saved"));
          onClose();
        } catch (failure) {
          showError(failure);
        }
      }}
    >
      <FormField id="book-edit-name" label={t("books.name")}>
        <Input id="book-edit-name" maxLength={100} value={name} onChange={(event) => setName(event.target.value)} />
      </FormField>
      <FormField id="book-edit-notes" label={t("common.notes")}>
        <Textarea id="book-edit-notes" rows={3} maxLength={500} value={notes} onChange={(event) => setNotes(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}

/*
 * ==========================================
 * CHEQUE BOOKS — /banking/cheque-books (W1 §8)
 * ==========================================
 *
 * Numbered books per bank account. A number is
 * used once only; a book runs out on its last
 * leaf. Cancelling leaves issued cheques alone.
 */
export function ChequeBooksPage() {
  const { t } = useTranslation("restaurant/banking");
  const language = i18n.resolvedLanguage ?? "en";
  const canCreate = useCan(CHQ.bookCreate);
  const canCancel = useCan(CHQ.bookCancel);
  const banks = useBankAccountNames();
  const cancel = useCancelChequeBook();
  const [params] = useSearchParams();
  const [account, setAccount] = useState(params.get("account") ?? "");
  const [status, setStatus] = useState("active");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<ChequeBook | null>(null);
  const [cancelling, setCancelling] = useState<ChequeBook | null>(null);
  const query = useChequeBooks({ bank_account_id: account || undefined, status: status === "all" ? undefined : status, page, limit: LIMIT });
  const rows = query.data?.items ?? [];
  const hasActions = canCreate || canCancel;

  return (
    <>
      <ListPageTemplate
        title={t("books.title")}
        description={t("books.description")}
        total={query.data?.total}
        primaryAction={
          canCreate ? (
            <Button onClick={() => setCreating(true)}>
              <Plus aria-hidden="true" className="size-4" />
              {t("books.add")}
            </Button>
          ) : undefined
        }
        filters={
          <div className="flex w-full flex-col gap-2 sm:flex-row sm:flex-wrap">
            <FilterBox wide><BankAccountSelect value={account} onChange={(id) => { setAccount(id); setPage(1); }} withAll /></FilterBox>
            <FilterBox>
              <Select aria-label={t("common.status")} dir={i18n.dir()} value={status} onValueChange={(value) => { setStatus(value); setPage(1); }} options={[{ value: "all", label: t("common.all") }, ...BOOK_STATUSES.map((value) => ({ value, label: t(`books.statuses.${value}`) }))]} />
            </FilterBox>
          </div>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isFiltered={Boolean(account) || status !== "active"}
        onClearFilters={() => { setAccount(""); setStatus("active"); }}
        isEmpty={rows.length === 0}
        empty={{ icon: <NotebookTabs aria-hidden="true" className="size-6" />, title: t("books.empty"), description: t("books.emptyHint") }}
        pagination={{ page, pageCount: pageCount(query.data?.total ?? 0, LIMIT), onPageChange: setPage }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("books.book")}</TableHead>
                <TableHead>{t("books.series")}</TableHead>
                <TableHead>{t("books.nextNo")}</TableHead>
                <TableHead>{t("books.remaining")}</TableHead>
                <TableHead>{t("common.status")}</TableHead>
                {hasActions && <TableHead><span className="sr-only">{t("common.actions")}</span></TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const remaining = bookRemaining(row);
                const size = bookSize(row);

                return (
                  <TableRow key={row.id}>
                    <TableCell>
                      <span className="font-semibold text-fg"><bdi>{row.name || t("books.unnamed")}</bdi></span>
                      <p className="type-caption text-fg-secondary"><bdi>{banks.nameOf(row.bank_account_id)}</bdi></p>
                      {row.notes && <p className="type-caption text-fg-muted"><bdi>{row.notes}</bdi></p>}
                    </TableCell>
                    <TableCell className="tabular-nums"><bdi dir="ltr">{`${row.series_start_no} – ${row.series_end_no}`}</bdi></TableCell>
                    <TableCell className="tabular-nums">{row.status === "active" ? <bdi dir="ltr">{String(row.current_no)}</bdi> : "—"}</TableCell>
                    <TableCell>
                      <div className="min-w-[8rem] space-y-1">
                        <span className="type-caption tabular-nums text-fg-secondary">{t("books.leftOf", { left: remaining.toLocaleString(language), total: size.toLocaleString(language) })}</span>
                        <Meter value={remaining} max={Math.max(1, size)} label={t("books.remaining")} tone={remaining === 0 ? "neutral" : remaining <= Math.max(1, Math.round(size * 0.1)) ? "warning" : "success"} />
                      </div>
                    </TableCell>
                    <TableCell><ToneBadge tone={BOOK_TONE[row.status]}>{t(`books.statuses.${row.status}`, { defaultValue: "—" })}</ToneBadge></TableCell>
                    {hasActions && (
                      <TableCell>
                        <div className="flex gap-1">
                          {canCreate && <IconButton variant="ghost" aria-label={t("books.edit")} icon={<Pencil />} onClick={() => setEditing(row)} />}
                          {canCancel && row.status === "active" && <IconButton variant="ghost" aria-label={t("books.cancel")} icon={<Ban />} onClick={() => setCancelling(row)} />}
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {creating && <NewBookSheet initialAccount={account} onClose={() => setCreating(false)} />}
      {editing && <EditBookSheet book={editing} onClose={() => setEditing(null)} />}
      {cancelling && (
        <ReasonSheet
          title={t("books.cancel")}
          description={t("books.cancelHint")}
          label={t("common.reason")}
          submitLabel={t("books.cancel")}
          destructive
          onSubmit={async (reason) => {
            await cancel.mutateAsync({ id: cancelling.id, reason });
            toast.success(t("books.cancelled"));
          }}
          onClose={() => setCancelling(null)}
        />
      )}
    </>
  );
}
