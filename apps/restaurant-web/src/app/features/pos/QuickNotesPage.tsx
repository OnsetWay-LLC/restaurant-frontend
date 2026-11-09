import {
  useState,
} from "react";

import {
  MessageSquareText,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  ConfirmDialog,
  FormField,
  IconButton,
  Input,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@onsetway/ui";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  usePageBranch,
} from "../dining/dining-common";

import {
  useDeleteQuickNote,
  useQuickNotes,
  useSaveQuickNote,
} from "./pos-common";

import {
  usePosErrorToast,
} from "./pos-errors";

import {
  QUICK_NOTE_MAX,
  quickNoteBody,
  quickNoteProblems,
  type QuickNoteValues,
} from "./pos-logic";

import type {
  QuickNote,
} from "./pos-types";

import {
  BranchSelect,
} from "./pos-ui";

function QuickNoteSheet({
  branchId,
  note,
  onClose,
}: {
  branchId: string;
  note: QuickNote | null;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/pos");
  const showError = usePosErrorToast();
  const save = useSaveQuickNote();
  const initial: QuickNoteValues = { text: note?.text ?? "", sortOrder: note ? String(note.sort_order ?? "") : "", isActive: note?.is_active ?? true };
  const [values, setValues] = useState<QuickNoteValues>(initial);
  const [allBranches, setAllBranches] = useState(false);
  const [tried, setTried] = useState(false);
  const problems = quickNoteProblems(values);
  const body = quickNoteBody(values, note, allBranches ? null : branchId);
  const dirty = note ? Object.keys(body).length > 0 : Boolean(values.text || values.sortOrder);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={note ? t("quickNotes.edit") : t("quickNotes.add")}
      description={t("quickNotes.sheetHint")}
      submitLabel={t("common.save")}
      submitDisabled={Boolean(note) && !dirty}
      isSubmitting={save.isPending}
      isDirty={dirty}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          await save.mutateAsync({ id: note?.id, body });
          toast.success(t("quickNotes.saved"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="note-text" label={t("quickNotes.text")} description={t("quickNotes.textHint")} required error={tried && problems.text ? t(problems.text, { max: QUICK_NOTE_MAX }) : undefined}>
        <Input id="note-text" maxLength={QUICK_NOTE_MAX} value={values.text} onChange={(event) => setValues({ ...values, text: event.target.value })} />
      </FormField>
      <FormField id="note-order" label={t("quickNotes.order")} description={t("quickNotes.orderHint")} error={tried && problems.sortOrder ? t(problems.sortOrder) : undefined}>
        <div className="sm:max-w-[10rem]">
          <Input id="note-order" inputMode="numeric" dir="ltr" value={values.sortOrder} onChange={(event) => setValues({ ...values, sortOrder: event.target.value.replace(/\D/g, "") })} />
        </div>
      </FormField>
      {!note && (
        <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3 type-body-sm text-fg">
          <span>
            {t("quickNotes.allBranches")}
            <span className="block type-caption text-fg-secondary">{t("quickNotes.allBranchesHint")}</span>
          </span>
          <Switch checked={allBranches} onCheckedChange={setAllBranches} />
        </label>
      )}
      {note && (
        <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3 type-body-sm text-fg">
          <span>
            {t("quickNotes.active")}
            <span className="block type-caption text-fg-secondary">{t("quickNotes.activeHint")}</span>
          </span>
          <Switch checked={values.isActive} onCheckedChange={(isActive) => setValues({ ...values, isActive })} />
        </label>
      )}
    </FormSheet>
  );
}

/*
 * ==========================================
 * QUICK NOTES — /pos/quick-notes (W2 §7)
 * ==========================================
 *
 * Ready-made notes ("no onion", "extra spicy")
 * the cashier taps instead of typing. A note is
 * for one branch or for every branch; the POS
 * shows both.
 */
export function QuickNotesPage() {
  const { t } = useTranslation("restaurant/pos");
  const showError = usePosErrorToast();
  const [branchId, setBranchId] = usePageBranch();
  const [search, setSearch] = useState("");
  const query = useQuickNotes(branchId);
  const remove = useDeleteQuickNote();
  const [editing, setEditing] = useState<QuickNote | "new" | null>(null);
  const [removing, setRemoving] = useState<QuickNote | null>(null);
  const term = search.trim().toLocaleLowerCase();
  const rows = [...(query.data ?? [])]
    .filter((row) => !term || row.text.toLocaleLowerCase().includes(term))
    .sort((a, b) => Number(b.is_active) - Number(a.is_active) || (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.text.localeCompare(b.text));

  return (
    <>
      <ListPageTemplate
        title={t("quickNotes.title")}
        description={t("quickNotes.description")}
        total={query.data?.length}
        primaryAction={
          <Button disabled={!branchId} onClick={() => setEditing("new")}>
            <Plus aria-hidden="true" className="size-4" />
            {t("quickNotes.add")}
          </Button>
        }
        search={{ value: search, onChange: setSearch, placeholder: t("quickNotes.search") }}
        filters={<BranchSelect value={branchId} onChange={setBranchId} />}
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isFiltered={Boolean(search)}
        onClearFilters={() => setSearch("")}
        isEmpty={rows.length === 0}
        empty={{ icon: <MessageSquareText aria-hidden="true" className="size-6" />, title: t("quickNotes.empty"), description: t("quickNotes.emptyHint") }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("quickNotes.text")}</TableHead>
                <TableHead>{t("quickNotes.scope")}</TableHead>
                <TableHead>{t("quickNotes.order")}</TableHead>
                <TableHead>{t("common.status")}</TableHead>
                <TableHead>{t("common.actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell><bdi className="font-semibold text-fg">{row.text}</bdi></TableCell>
                  <TableCell><Badge variant={row.branch_id ? "neutral" : "info"}>{t(row.branch_id ? "quickNotes.thisBranch" : "quickNotes.everyBranch")}</Badge></TableCell>
                  <TableCell className="tabular-nums">{row.sort_order ?? "—"}</TableCell>
                  <TableCell><Badge variant={row.is_active ? "success" : "neutral"}>{t(row.is_active ? "quickNotes.shown" : "quickNotes.hidden")}</Badge></TableCell>
                  <TableCell>
                    <span className="flex gap-1">
                      <IconButton variant="ghost" aria-label={t("quickNotes.editNamed", { text: row.text })} icon={<Pencil />} onClick={() => setEditing(row)} />
                      <IconButton variant="ghost" aria-label={t("quickNotes.removeNamed", { text: row.text })} icon={<Trash2 />} onClick={() => setRemoving(row)} />
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {editing && <QuickNoteSheet branchId={branchId} note={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
      {removing && (
        <ConfirmDialog
          open
          onOpenChange={() => setRemoving(null)}
          title={t("quickNotes.removeTitle", { text: removing.text })}
          description={t(removing.branch_id ? "quickNotes.removeHint" : "quickNotes.removeHintAll")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("quickNotes.remove")}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await remove.mutateAsync(removing.id);
            toast.success(t("quickNotes.removed"));
          }}
          onConfirmError={showError}
        />
      )}
    </>
  );
}
