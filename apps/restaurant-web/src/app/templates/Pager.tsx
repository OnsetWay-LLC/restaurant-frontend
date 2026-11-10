import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Pagination,
} from "@onsetway/ui";

/*
 * The list pager outside ListPageTemplate (a
 * tab of a page): same labels, hidden on one
 * page.
 */
export function Pager({
  page,
  pageCount,
  onPageChange,
}: {
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
}) {
  const { t } = useTranslation("common");

  if (pageCount <= 1) return null;

  const current = Math.min(page, pageCount);
  const status = t("composite.paginationStatus", { page: current, pageCount });

  return (
    <div className="flex justify-center">
      <Pagination
        page={current}
        pageCount={pageCount}
        onPageChange={onPageChange}
        previousLabel={t("composite.previous")}
        nextLabel={t("composite.next")}
        statusLabel={status}
        getPageLabel={(value) => t("composite.goToPage", { page: value })}
        ariaLabel={status}
      />
    </div>
  );
}
