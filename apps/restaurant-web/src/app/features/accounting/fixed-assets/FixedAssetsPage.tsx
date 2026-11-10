import {
  useState,
} from "react";

import {
  Building2,
  ClipboardList,
  Plus,
  Shapes,
  TrendingDown,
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
  Button,
  buttonVariants,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@onsetway/ui";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  BookPicker,
} from "../components/book-picker";

import {
  Amount,
} from "../components/accounting-ui";

import {
  useBookParam,
} from "../components/use-book-param";

import {
  N7,
  pageCount,
} from "../n7-common";

import {
  BranchSelect,
  FilterBox,
  ToneBadge,
} from "../n7-ui";

import {
  useBranchName,
} from "../n7-hooks";

import {
  useAssetCategories,
  useFixedAssets,
} from "./fixed-assets.api";

import {
  ASSET_STATUSES,
  ASSET_TONE,
} from "./fixed-assets.logic";

import {
  FixedAssetFormSheet,
} from "./FixedAssetFormSheet";

const LIMIT = 50;

/*
 * ==========================================
 * FIXED ASSETS REGISTER — /accounting/fixed-assets
 * ==========================================
 *
 * N7 §2: the assets of a book, filtered by
 * branch, category, status and a search. A
 * row opens the asset (schedule, events,
 * disposals). Links to depreciation runs,
 * disposal requests, categories and reports.
 */
export function FixedAssetsPage() {
  const { t } = useTranslation("restaurant/accounting");
  const language = i18n.resolvedLanguage ?? "en";
  const navigate = useNavigate();
  const canCreate = useCan(N7.assetCreate);
  const canDepreciate = useCan(N7.assetDepreciate);
  const canConfigure = useCan(N7.assetConfigure);
  const { book, openBooks, setBook, bookId } = useBookParam();
  const branchName = useBranchName();
  const categories = useAssetCategories(bookId, Boolean(bookId));
  const [branch, setBranch] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const query = useFixedAssets({ branch_id: branch || undefined, category_id: category || undefined, status: status === "all" ? undefined : status, q: search.trim() || undefined, page, limit: LIMIT });
  const rows = query.data?.items ?? [];
  const categoryName = (id: string, fallback?: string | null) => {
    const row = (categories.data ?? []).find((item) => item.id === id);

    return row ? (language.startsWith("ar") ? row.name_ar : row.name_en || row.name_ar) : (fallback ?? "—");
  };
  const filtered = Boolean(branch || category || search.trim() || status !== "all");

  return (
    <>
      <ListPageTemplate
        title={t("fixedAssets.title")}
        description={t("fixedAssets.description")}
        total={query.data?.total}
        primaryAction={
          <div className="flex flex-wrap gap-2">
            {canDepreciate && <Link to="/accounting/fixed-assets/depreciation" className={buttonVariants({ variant: "outline" })}><TrendingDown aria-hidden="true" className="size-4" />{t("fixedAssets.runs.title")}</Link>}
            <Link to="/accounting/fixed-assets/disposals" className={buttonVariants({ variant: "outline" })}><ClipboardList aria-hidden="true" className="size-4" />{t("fixedAssets.disposals.title")}</Link>
            {canConfigure && <Link to="/accounting/fixed-assets/categories" className={buttonVariants({ variant: "outline" })}><Shapes aria-hidden="true" className="size-4" />{t("fixedAssets.categories.title")}</Link>}
            {canCreate && <Button onClick={() => setCreating(true)}><Plus aria-hidden="true" className="size-4" />{t("fixedAssets.add")}</Button>}
          </div>
        }
        search={{ value: search, onChange: (value) => { setSearch(value); setPage(1); }, placeholder: t("fixedAssets.search") }}
        filters={
          <div className="flex w-full flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-end">
            <BookPicker id="fa-book" books={openBooks} value={book} onChange={(next) => { setBook(next); setCategory(""); }} />
            <FilterBox wide><BranchSelect value={branch} onChange={(id) => { setBranch(id); setPage(1); }} allLabel={t("n7.allBranches")} /></FilterBox>
            <FilterBox wide>
              <Select aria-label={t("fixedAssets.category")} dir={i18n.dir()} value={category || "all"} onValueChange={(next) => { setCategory(next === "all" ? "" : next); setPage(1); }} options={[{ value: "all", label: t("fixedAssets.allCategories") }, ...(categories.data ?? []).map((row) => ({ value: row.id, label: categoryName(row.id) }))]} />
            </FilterBox>
            <FilterBox>
              <Select aria-label={t("n7.status")} dir={i18n.dir()} value={status} onValueChange={(next) => { setStatus(next); setPage(1); }} options={[{ value: "all", label: t("n7.allStatuses") }, ...ASSET_STATUSES.map((value) => ({ value, label: t(`fixedAssets.statuses.${value}`) }))]} />
            </FilterBox>
          </div>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isFiltered={filtered}
        onClearFilters={() => { setBranch(""); setCategory(""); setStatus("all"); setSearch(""); }}
        isEmpty={rows.length === 0}
        empty={{ icon: <Building2 aria-hidden="true" className="size-6" />, title: t("fixedAssets.empty"), description: t("fixedAssets.emptyHint") }}
        pagination={{ page, pageCount: pageCount(query.data?.total ?? 0, LIMIT), onPageChange: setPage }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("fixedAssets.asset")}</TableHead>
                <TableHead>{t("fixedAssets.category")}</TableHead>
                <TableHead>{t("n7.branch")}</TableHead>
                <TableHead>{t("fixedAssets.cost")}</TableHead>
                <TableHead>{t("fixedAssets.bookValue")}</TableHead>
                <TableHead>{t("n7.status")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <Link to={`/accounting/fixed-assets/${row.id}`} className="font-semibold text-fg underline-offset-4 hover:underline focus-visible:underline"><bdi>{row.name}</bdi></Link>
                    {row.asset_no && <p className="type-caption text-fg-secondary"><bdi dir="ltr">{row.asset_no}</bdi></p>}
                  </TableCell>
                  <TableCell><bdi>{categoryName(row.category_id, row.category_name)}</bdi></TableCell>
                  <TableCell><bdi>{branchName(row.branch_id)}</bdi></TableCell>
                  <TableCell><Amount value={row.acquisition_cost} /></TableCell>
                  <TableCell><Amount value={row.book_value ?? null} /></TableCell>
                  <TableCell><ToneBadge tone={ASSET_TONE[row.status]}>{t(`fixedAssets.statuses.${row.status}`, { defaultValue: "—" })}</ToneBadge></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <div className="mt-3">
          <Link to="/accounting/fixed-assets/reports" className="type-body-sm font-medium text-primary underline-offset-4 hover:underline">{t("fixedAssets.reports.open")}</Link>
        </div>
      </ListPageTemplate>

      {creating && <FixedAssetFormSheet bookId={bookId} defaultBranch={branch} onClose={() => setCreating(false)} onSaved={(saved) => saved?.id && navigate(`/accounting/fixed-assets/${saved.id}`)} />}
    </>
  );
}

