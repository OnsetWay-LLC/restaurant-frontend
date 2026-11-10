import {
  useState,
} from "react";

import {
  AlertTriangle,
  MessageSquareText,
  Plus,
  RefreshCw,
  Star,
  Trash2,
} from "lucide-react";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  FormField,
  IconButton,
  InfoBanner,
  Input,
  RatingInput,
  RatingStars,
  SectionCard,
  SegmentedControl,
  Select,
  Skeleton,
  StatTile,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  Pager,
} from "../../../templates/Pager";

import {
  averageOf,
  lowRatingsCount,
  ratingDraftProblem,
  sortGroupsWorstFirst,
  type RatingDraftItem,
} from "./platform-logic";

import {
  useAddRating,
  useRatings,
  useRatingSummary,
  useSyncPendingRatings,
} from "./platform.queries";

import {
  usePlatformLookups,
} from "./platform-hooks";

import type {
  RatingSummaryGroup,
} from "./platform.types";

/*
 * ==========================================
 * PLATFORM RATINGS (N5 §7)
 * ==========================================
 *
 * Ratings arrive from the platform's
 * "order.rated" event, or are typed in by
 * hand. Two stars or fewer = low. Sending
 * them on to the general ratings hub (RTG)
 * waits until that hub exists.
 */
const PAGE_SIZE = 20;

function useStarWords() {
  const { t } = useTranslation("restaurant/delivery");

  return [1, 2, 3, 4, 5].map((stars) => t(`platform.ratings.starWords.${stars}`));
}

function AddRatingSheet({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation("restaurant/delivery");
  const lookups = usePlatformLookups();
  const add = useAddRating();
  const words = useStarWords();
  const [providerId, setProviderId] = useState("");
  const [orderId, setOrderId] = useState("");
  const [orderStars, setOrderStars] = useState<number | null>(null);
  const [comment, setComment] = useState("");
  const [items, setItems] = useState<RatingDraftItem[]>([]);
  const [tried, setTried] = useState(false);
  const errorToast = useErrorToast();
  const problem = !providerId ? "provider" : ratingDraftProblem(orderId, orderStars, items);
  const dirty = Boolean(providerId || orderId || orderStars || comment || items.length);
  const setItem = (index: number, patch: Partial<RatingDraftItem>) => setItems((current) => current.map((item, at) => (at === index ? { ...item, ...patch } : item)));

  return (
    <FormSheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={t("platform.ratings.addTitle")}
      description={t("platform.ratings.addHint")}
      submitLabel={t("platform.ratings.save")}
      isSubmitting={add.isPending}
      isDirty={dirty}
      onSubmit={async () => {
        setTried(true);

        if (problem) return;

        try {
          const result = await add.mutateAsync({
            provider_id: providerId,
            external_order_id: orderId.trim(),
            order_stars: orderStars ?? undefined,
            comment: comment.trim() || undefined,
            items: items.filter((item) => item.code.trim() && item.stars).map((item) => ({ code: item.code.trim(), stars: item.stars ?? 0, comment: item.comment.trim() || undefined })),
          });

          toast.success(t("platform.ratings.saved", { count: result.inserted }));
          if (result.duplicates > 0) toast.info(t("platform.ratings.duplicates", { count: result.duplicates }));
          if (!result.order_known) toast.info(t("platform.ratings.orderUnknown"));
          onClose();
        } catch (error) {
          errorToast(error);
        }
      }}
    >
      <FormField id="rating-provider" label={t("platform.common.provider")} required error={tried && problem === "provider" ? t("platform.ratings.errors.provider") : undefined}>
        <Select
          aria-label={t("platform.common.provider")}
          dir={i18n.dir()}
          value={providerId}
          placeholder={t("platform.common.pickProvider")}
          onValueChange={setProviderId}
          options={lookups.providers.map((entry) => ({ value: entry.id, label: entry.name }))}
        />
      </FormField>
      <FormField id="rating-order" label={t("platform.ratings.externalOrder")} description={t("platform.ratings.externalOrderHint")} required error={tried && problem === "order" ? t("platform.ratings.errors.order") : undefined}>
        <Input id="rating-order" dir="ltr" autoComplete="off" maxLength={100} value={orderId} onChange={(event) => setOrderId(event.target.value)} />
      </FormField>
      <FormField id="rating-stars" label={t("platform.ratings.orderStars")} error={tried && problem === "empty" ? t("platform.ratings.errors.empty") : undefined}>
        <RatingInput aria-label={t("platform.ratings.orderStars")} value={orderStars} onChange={setOrderStars} labels={words} dir={i18n.dir()} />
      </FormField>
      <FormField id="rating-comment" label={t("platform.ratings.comment")}>
        <Textarea id="rating-comment" rows={2} maxLength={1000} value={comment} onChange={(event) => setComment(event.target.value)} />
      </FormField>

      <fieldset className="space-y-3">
        <legend className="type-body-sm font-semibold text-fg">{t("platform.ratings.itemsTitle")}</legend>
        {items.map((item, index) => (
          <div key={index} className="space-y-2 rounded-control border border-border p-3">
            <div className="flex items-end gap-2">
              <FormField id={`rating-item-${index}`} label={t("platform.ratings.itemCode")} className="flex-1" error={tried && problem === "item" && (!item.code.trim() || !item.stars) ? t("platform.ratings.errors.item") : undefined}>
                <Input id={`rating-item-${index}`} dir="ltr" autoComplete="off" maxLength={100} value={item.code} onChange={(event) => setItem(index, { code: event.target.value })} />
              </FormField>
              <IconButton aria-label={t("platform.ratings.removeItem")} variant="ghost" icon={<Trash2 className="size-4" />} onClick={() => setItems((current) => current.filter((_, at) => at !== index))} />
            </div>
            <RatingInput aria-label={t("platform.ratings.itemStars")} value={item.stars} onChange={(stars) => setItem(index, { stars })} labels={words} dir={i18n.dir()} size="sm" />
            <Input aria-label={t("platform.ratings.comment")} placeholder={t("platform.ratings.comment")} maxLength={500} value={item.comment} onChange={(event) => setItem(index, { comment: event.target.value })} />
          </div>
        ))}
        <Button type="button" variant="outline" size="sm" onClick={() => setItems((current) => [...current, { code: "", stars: null, comment: "" }])}>
          <Plus className="size-4" />
          {t("platform.ratings.addItem")}
        </Button>
      </fieldset>
    </FormSheet>
  );
}

function GroupList({ title, groups, nameOf }: { title: string; groups: RatingSummaryGroup[]; nameOf: (group: RatingSummaryGroup) => string }) {
  const { t } = useTranslation("restaurant/delivery");

  return (
    <SectionCard title={title}>
      {groups.length === 0 ? (
        <p className="type-body-sm text-fg-muted">{t("platform.ratings.noData")}</p>
      ) : (
        <ul className="divide-y divide-border">
          {sortGroupsWorstFirst(groups)
            .slice(0, 10)
            .map((group, index) => {
              const average = averageOf(group.average);

              return (
                <li key={`${group.branch_id ?? group.item_code ?? index}`} className="flex items-center gap-3 py-2">
                  <span className="min-w-0 flex-1 truncate type-body-sm text-fg">{nameOf(group)}</span>
                  <RatingStars value={average} label={t("platform.ratings.outOfFive", { value: average ?? 0 })} />
                  <bdi className="w-10 text-end type-caption text-fg-secondary">{average ?? "—"}</bdi>
                  <span className="type-caption text-fg-muted">{t("platform.ratings.count", { count: group.count })}</span>
                </li>
              );
            })}
        </ul>
      )}
    </SectionCard>
  );
}

export function RatingsTab({ canManage }: { canManage: boolean }) {
  const { t } = useTranslation("restaurant/delivery");
  const locale = i18n.resolvedLanguage ?? "en";
  const errorToast = useErrorToast();
  const lookups = usePlatformLookups();
  const sync = useSyncPendingRatings();
  const [providerId, setProviderId] = useState("");
  const [branchId, setBranchId] = useState("");
  const [scope, setScope] = useState<"all" | "order" | "item">("all");
  const [maxStars, setMaxStars] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);
  const [notBound, setNotBound] = useState(false);
  const filters = {
    providerId: providerId || undefined,
    branchId: branchId || undefined,
    scope: scope === "all" ? undefined : scope,
    maxStars: maxStars ? Number(maxStars) : undefined,
    from: from || undefined,
    to: to || undefined,
  };
  const list = useRatings({ ...filters, page, limit: PAGE_SIZE });
  const summary = useRatingSummary(filters);
  const rows = list.data?.items ?? [];
  const pageCount = Math.max(1, Math.ceil((list.data?.total ?? 0) / PAGE_SIZE));
  const overall = averageOf(summary.data?.overall.average);
  const low = lowRatingsCount(summary.data);
  const reset = () => setPage(1);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <p className="type-body-sm text-fg-secondary">{t("platform.ratings.intro")}</p>
        {canManage && (
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button
              variant="outline"
              disabled={sync.isPending}
              onClick={() => {
                sync
                  .mutateAsync()
                  .then((result) => {
                    setNotBound(!result.sink_bound);
                    toast.success(t("platform.ratings.syncDone", { synced: result.synced, pending: result.pending }));
                  })
                  .catch(errorToast);
              }}
            >
              <RefreshCw className="size-4" />
              {t("platform.ratings.sync")}
            </Button>
            <Button onClick={() => setAdding(true)}>
              <Plus className="size-4" />
              {t("platform.ratings.add")}
            </Button>
          </div>
        )}
      </div>

      {notBound && <InfoBanner tone="info" icon={<AlertTriangle />} title={t("platform.ratings.notBoundTitle")} description={t("platform.ratings.notBoundHint")} />}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <FormField id="ratings-provider" label={t("platform.common.provider")}>
          <Select
            aria-label={t("platform.common.provider")}
            dir={i18n.dir()}
            value={providerId || "all"}
            onValueChange={(value) => {
              setProviderId(value === "all" ? "" : value);
              reset();
            }}
            options={[{ value: "all", label: t("platform.common.allProviders") }, ...lookups.providers.map((entry) => ({ value: entry.id, label: entry.name }))]}
          />
        </FormField>
        <FormField id="ratings-branch" label={t("platform.common.branch")}>
          <Select
            aria-label={t("platform.common.branch")}
            dir={i18n.dir()}
            value={branchId || "all"}
            onValueChange={(value) => {
              setBranchId(value === "all" ? "" : value);
              reset();
            }}
            options={[{ value: "all", label: t("platform.common.allBranches") }, ...lookups.branches.map((branch) => ({ value: branch.id, label: branch.name }))]}
          />
        </FormField>
        <FormField id="ratings-max" label={t("platform.ratings.maxStars")}>
          <Select
            aria-label={t("platform.ratings.maxStars")}
            dir={i18n.dir()}
            value={maxStars || "any"}
            onValueChange={(value) => {
              setMaxStars(value === "any" ? "" : value);
              reset();
            }}
            options={[{ value: "any", label: t("platform.ratings.anyStars") }, ...[1, 2, 3, 4].map((stars) => ({ value: String(stars), label: t("platform.ratings.upTo", { count: stars }) }))]}
          />
        </FormField>
        <FormField id="ratings-from" label={t("platform.common.from")}>
          <Input
            id="ratings-from"
            type="date"
            value={from}
            onChange={(event) => {
              setFrom(event.target.value);
              reset();
            }}
          />
        </FormField>
        <FormField id="ratings-to" label={t("platform.common.to")}>
          <Input
            id="ratings-to"
            type="date"
            value={to}
            onChange={(event) => {
              setTo(event.target.value);
              reset();
            }}
          />
        </FormField>
        <div className="flex flex-col justify-end">
          <SegmentedControl
            aria-label={t("platform.ratings.scope")}
            dir={i18n.dir()}
            value={scope}
            onValueChange={(value) => {
              setScope(value as typeof scope);
              reset();
            }}
            options={[
              { value: "all", label: t("platform.ratings.scopes.all") },
              { value: "order", label: t("platform.ratings.scopes.order") },
              { value: "item", label: t("platform.ratings.scopes.item") },
            ]}
          />
        </div>
      </div>

      {summary.isPending ? (
        <Skeleton className="h-24 w-full" />
      ) : summary.data ? (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <StatTile icon={<Star />} label={t("platform.ratings.average")} value={overall ?? "—"} valueDir="ltr" tone={overall !== null && overall <= 2 ? "danger" : "neutral"} />
            <StatTile icon={<MessageSquareText />} label={t("platform.ratings.total")} value={summary.data.overall.count} valueDir="ltr" />
            <StatTile icon={<AlertTriangle />} label={t("platform.ratings.low")} value={low} valueDir="ltr" tone={low > 0 ? "danger" : "success"} />
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            <GroupList title={t("platform.ratings.byBranch")} groups={summary.data.by_branch ?? []} nameOf={(group) => lookups.branchName(group.branch_id, group.branch_name)} />
            <GroupList title={t("platform.ratings.byItem")} groups={summary.data.by_item ?? []} nameOf={(group) => group.item_name ?? group.item_code ?? "—"} />
          </div>
        </>
      ) : null}

      {list.isPending ? (
        <Skeleton className="h-64 w-full" />
      ) : list.isError ? (
        <ErrorState
          title={t("platform.ratings.error")}
          onRetry={() => {
            void list.refetch();
          }}
          retryLabel={t("common.retry")}
        />
      ) : rows.length === 0 ? (
        <EmptyState icon={<Star aria-hidden="true" className="size-6" />} title={t("platform.ratings.empty")} description={t("platform.ratings.emptyHint")} />
      ) : (
        <ul className="divide-y divide-border rounded-card border border-border bg-surface">
          {rows.map((row) => {
            const at = row.rated_at ?? row.created_at;

            return (
              <li key={row.id} className="space-y-1 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <RatingStars value={row.stars} label={t("platform.ratings.outOfFive", { value: row.stars })} />
                  <Badge variant="neutral">{t(`platform.ratings.scopes.${row.scope}`)}</Badge>
                  {row.is_low && <Badge variant="danger">{t("platform.ratings.lowBadge")}</Badge>}
                  {row.verified && <Badge variant="success">{t("platform.ratings.verified")}</Badge>}
                  {row.scope === "item" && <span className="type-body-sm font-medium text-fg">{row.item_name ?? row.item_code}</span>}
                </div>
                {row.comment && <p className="type-body-sm text-fg">«{row.comment}»</p>}
                <p className="flex flex-wrap gap-x-3 type-caption text-fg-muted">
                  <span>{lookups.providerName(row.provider_id, row.provider_name)}</span>
                  {row.branch_id && <span>{lookups.branchName(row.branch_id, row.branch_name)}</span>}
                  {row.external_order_id && (
                    <bdi dir="ltr" className="font-mono">
                      {row.external_order_id}
                    </bdi>
                  )}
                  {at && <bdi>{formatDateTime(at, locale)}</bdi>}
                </p>
              </li>
            );
          })}
        </ul>
      )}

      {pageCount > 1 && <Pager page={Math.min(page, pageCount)} pageCount={pageCount} onPageChange={setPage} />}

      {adding && <AddRatingSheet onClose={() => setAdding(false)} />}
    </div>
  );
}
