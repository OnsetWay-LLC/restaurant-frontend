import {
  useState,
} from "react";

import {
  Hash,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  Combobox,
  ConfirmDialog,
  FormField,
  IconButton,
  InfoBanner,
  Input,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@onsetway/ui";

import {
  useDebouncedValue,
} from "../../lib/use-debounced-value";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  pickName,
} from "../menu/menu-common";

import {
  useItem,
  useItems,
} from "../menu/items/items";

import {
  usePageBranch,
} from "../dining/dining-common";

import {
  useDeletePluCode,
  usePluCodes,
  useSavePluCode,
} from "./pos-common";

import {
  posErrorCode,
  usePosErrorToast,
} from "./pos-errors";

import {
  pluCode,
  pluProblem,
} from "./pos-logic";

import type {
  PluCode,
} from "./pos-types";

import {
  BranchSelect,
} from "./pos-ui";

/*
 * The item's name: from the PLU row when the
 * server sends it, else from the menu.
 */
function PluItemName({
  row,
}: {
  row: Pick<PluCode, "item_id" | "item_name" | "item_names">;
}) {
  const language = i18n.resolvedLanguage ?? "en";
  const own = row.item_names?.[language] || row.item_name || "";
  const item = useItem(own ? undefined : row.item_id);

  return <bdi>{own || (item.data ? pickName(item.data, language) : "…")}</bdi>;
}

function PluSheet({
  branchId,
  row,
  existing,
  onClose,
}: {
  branchId: string;
  row: PluCode | null;
  existing: PluCode[];
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/pos");
  const language = i18n.resolvedLanguage ?? "en";
  const showError = usePosErrorToast();
  const save = useSavePluCode();
  const [itemId, setItemId] = useState(row?.item_id ?? "");
  const [code, setCode] = useState(row?.code ?? "");
  const [search, setSearch] = useState("");
  const term = useDebouncedValue(search);
  const items = useItems({ search: term || undefined, limit: 50 });
  const [tried, setTried] = useState(false);
  const [taken, setTaken] = useState(false);
  const problem = pluProblem(code);
  const replaces = !row && itemId ? existing.find((entry) => entry.item_id === itemId) : undefined;
  const options = (items.data?.items ?? []).map((item) => ({ value: item.id, label: pickName(item, language), description: item.category_name ?? undefined }));
  const pickedLabel = options.find((option) => option.value === itemId)?.label;
  const codeError = taken ? t("errors.pluTaken") : tried && problem ? t(problem) : undefined;

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={row ? t("plu.edit") : t("plu.add")}
      description={t("plu.sheetHint")}
      submitLabel={t("common.save")}
      submitDisabled={Boolean(row) && code === row?.code}
      isSubmitting={save.isPending}
      isDirty={code !== (row?.code ?? "") || itemId !== (row?.item_id ?? "")}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (problem || !itemId) return;

        try {
          await save.mutateAsync({ branch_id: branchId, item_id: itemId, code });
          toast.success(t("plu.saved"));
          onClose();
        } catch (error) {
          if (posErrorCode(error) === "POS_PLU_TAKEN") setTaken(true);
          else showError(error);
        }
      }}
    >
      <FormField id="plu-item" label={t("plu.item")} required error={tried && !itemId ? t("errors.item") : undefined}>
        {row ? (
          <p className="type-body-sm font-semibold text-fg"><PluItemName row={row} /></p>
        ) : (
          <Combobox
            id="plu-item"
            aria-label={t("plu.item")}
            value={itemId}
            isInvalid={tried && !itemId}
            selectedLabel={pickedLabel}
            placeholder={t("kitchen.chooseItem")}
            emptyLabel={t("kitchen.noItems")}
            isLoading={items.isFetching}
            onQueryChange={setSearch}
            onValueChange={setItemId}
            options={options}
          />
        )}
      </FormField>
      {replaces && <InfoBanner tone="warning" title={t("plu.replaces", { code: replaces.code })} description={t("plu.replacesHint")} />}
      <FormField id="plu-code" label={t("plu.code")} description={t("plu.codeHint")} required error={codeError}>
        <div className="sm:max-w-[12rem]">
          <Input
            id="plu-code"
            dir="ltr"
            autoComplete="off"
            maxLength={12}
            className="font-mono uppercase tracking-wider"
            value={code}
            onChange={(event) => {
              setTaken(false);
              setCode(pluCode(event.target.value));
            }}
          />
        </div>
      </FormField>
    </FormSheet>
  );
}

/*
 * ==========================================
 * PLU CODES — /pos/plu-codes (W2 §9)
 * ==========================================
 *
 * Short codes the cashier types to add an item
 * fast (like 12 for a large coffee). One code per
 * item in each branch.
 */
export function PluCodesPage() {
  const { t } = useTranslation("restaurant/pos");
  const showError = usePosErrorToast();
  const [branchId, setBranchId] = usePageBranch();
  const [search, setSearch] = useState("");
  const query = usePluCodes(branchId);
  const remove = useDeletePluCode();
  const [editing, setEditing] = useState<PluCode | "new" | null>(null);
  const [removing, setRemoving] = useState<PluCode | null>(null);
  const all = query.data ?? [];
  const term = search.trim().toLocaleLowerCase();
  const rows = [...all]
    .filter((row) => !term || row.code.toLocaleLowerCase().includes(term) || (row.item_name ?? "").toLocaleLowerCase().includes(term))
    .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));

  return (
    <>
      <ListPageTemplate
        title={t("plu.title")}
        description={t("plu.description")}
        total={all.length}
        primaryAction={
          <Button disabled={!branchId} onClick={() => setEditing("new")}>
            <Plus aria-hidden="true" className="size-4" />
            {t("plu.add")}
          </Button>
        }
        search={{ value: search, onChange: setSearch, placeholder: t("plu.search") }}
        filters={<BranchSelect value={branchId} onChange={setBranchId} />}
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isFiltered={Boolean(search)}
        onClearFilters={() => setSearch("")}
        isEmpty={rows.length === 0}
        empty={{ icon: <Hash aria-hidden="true" className="size-6" />, title: t("plu.empty"), description: t("plu.emptyHint") }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("plu.code")}</TableHead>
                <TableHead>{t("plu.item")}</TableHead>
                <TableHead>{t("common.actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell><bdi dir="ltr" className="font-mono font-semibold tracking-wider text-fg">{row.code}</bdi></TableCell>
                  <TableCell><PluItemName row={row} /></TableCell>
                  <TableCell>
                    <span className="flex gap-1">
                      <IconButton variant="ghost" aria-label={t("plu.editNamed", { code: row.code })} icon={<Pencil />} onClick={() => setEditing(row)} />
                      <IconButton variant="ghost" aria-label={t("plu.removeNamed", { code: row.code })} icon={<Trash2 />} onClick={() => setRemoving(row)} />
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {editing && <PluSheet branchId={branchId} row={editing === "new" ? null : editing} existing={all} onClose={() => setEditing(null)} />}
      {removing && (
        <ConfirmDialog
          open
          onOpenChange={() => setRemoving(null)}
          title={t("plu.removeTitle", { code: removing.code })}
          description={t("plu.removeHint")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("plu.remove")}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await remove.mutateAsync(removing.id);
            toast.success(t("plu.removed"));
          }}
          onConfirmError={showError}
        />
      )}
    </>
  );
}
