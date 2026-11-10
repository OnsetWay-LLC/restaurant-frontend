import {
  useState,
} from "react";

import {
  Download,
  Layers,
  Plus,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  FormField,
  InfoBanner,
  Input,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@onsetway/ui";

import {
  useListUrlState,
} from "../../lib/use-list-url-state";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  pageCount,
} from "../pos/pos-logic";

import {
  downloadBatch,
  useCardBatches,
  useCardTypes,
  useCreateBatch,
} from "./loyalty-common";

import {
  useLoyErrorToast,
} from "./loyalty-errors";

import {
  intProblem,
} from "./loyalty-logic";

const LIMIT = 50;

function BatchSheet({
  onClose,
}: {
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/loyalty");
  const showError = useLoyErrorToast();
  const types = useCardTypes(true);
  const create = useCreateBatch();
  const [type, setType] = useState("");
  const [quantity, setQuantity] = useState("");
  const [tried, setTried] = useState(false);
  const qtyProblem = intProblem(quantity, 1, 5000);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("batches.add")}
      description={t("batches.sheetHint")}
      submitLabel={t("batches.create")}
      isSubmitting={create.isPending}
      isDirty={Boolean(type || quantity)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (!type || qtyProblem) return;

        try {
          await create.mutateAsync({ type_id: type, quantity: Number(quantity) });
          toast.success(t("batches.created"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="loy-batch-type" label={t("sale.type")} required error={tried && !type ? t("errors.cardType") : undefined}>
        <Select aria-label={t("sale.type")} dir={i18n.dir()} value={type || undefined} placeholder={t("sale.chooseType")} isInvalid={tried && !type} onValueChange={setType} options={(types.data ?? []).map((row) => ({ value: row.id, label: row.name }))} />
      </FormField>
      <FormField id="loy-batch-qty" label={t("batches.quantity")} description={t("batches.quantityHint")} required error={tried && qtyProblem ? t(qtyProblem) : undefined}>
        <Input id="loy-batch-qty" inputMode="numeric" dir="ltr" value={quantity} onChange={(event) => setQuantity(event.target.value)} />
      </FormField>
      <InfoBanner tone="info" title={t("batches.noPinNotice")} />
    </FormSheet>
  );
}

/*
 * ==========================================
 * CARD BATCHES — /loyalty/gift-card-batches (§5.1)
 * ==========================================
 *
 * Printed cards made in bulk (status "issued",
 * no PIN). The export is for the printer: number
 * and barcode only, never a PIN.
 */
export function GiftCardBatchesPage() {
  const { t } = useTranslation("restaurant/loyalty");
  const language = i18n.resolvedLanguage ?? "en";
  const showError = useLoyErrorToast();
  const list = useListUrlState();
  const query = useCardBatches({ page: list.page, limit: LIMIT });
  const [creating, setCreating] = useState(false);
  const [exporting, setExporting] = useState<string | null>(null);
  const rows = query.data?.items ?? [];

  return (
    <>
      <ListPageTemplate
        title={t("batches.title")}
        description={t("batches.description")}
        total={query.data?.total}
        primaryAction={
          <Button onClick={() => setCreating(true)}>
            <Plus aria-hidden="true" className="size-4" />
            {t("batches.add")}
          </Button>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        isEmpty={rows.length === 0}
        empty={{ icon: <Layers aria-hidden="true" className="size-6" />, title: t("batches.empty"), description: t("batches.emptyHint") }}
        pagination={{ page: list.page, pageCount: pageCount(query.data?.total ?? 0, LIMIT), onPageChange: list.setPage }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("common.when")}</TableHead>
                <TableHead>{t("sale.type")}</TableHead>
                <TableHead className="text-end">{t("batches.quantity")}</TableHead>
                <TableHead>{t("common.by")}</TableHead>
                <TableHead className="w-48" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>{row.created_at ? <bdi>{formatDateTime(row.created_at, language)}</bdi> : "—"}</TableCell>
                  <TableCell><bdi>{row.type_name ?? "—"}</bdi></TableCell>
                  <TableCell className="text-end tabular-nums">{row.quantity.toLocaleString(language)}</TableCell>
                  <TableCell>{row.created_by_name ?? "—"}</TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Link to={`/loyalty/gift-cards?batch=${row.id}`} className="inline-flex items-center px-2 type-body-sm font-medium text-brand-primary underline-offset-4 hover:underline">
                        {t("batches.cards")}
                      </Link>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={exporting === row.id}
                        onClick={() => {
                          setExporting(row.id);
                          void downloadBatch(row.id)
                            .catch(showError)
                            .finally(() => setExporting(null));
                        }}
                      >
                        <Download aria-hidden="true" className="size-4" />
                        {t("batches.export")}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>
      {creating && <BatchSheet onClose={() => setCreating(false)} />}
    </>
  );
}
