import {
  useState,
} from "react";

import {
  BellOff,
  Trash2,
  UsersRound,
} from "lucide-react";

import {
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  ConfirmDialog,
  FormField,
  Select,
  Sheet,
  SheetBody,
  SheetContent,
  SheetFooter,
  Skeleton,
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
  useEraseSubscriber,
  useSubscriber,
  useSubscribers,
  useWithdrawSubscriber,
  type Subscriber,
  type SubscriberConsent,
} from "./geo-common";

import {
  useGeoErrorToast,
} from "./geo-errors";

import {
  oneOf,
  PURPOSES,
  reasonProblem,
} from "./geo-logic";

const LIMIT = 25;
const ALL = "all";

function ConsentBadges({
  consents,
}: {
  consents: SubscriberConsent[] | undefined;
}) {
  const { t } = useTranslation("restaurant/marketing");
  const granted = (consents ?? []).filter((row) => row.granted && oneOf(PURPOSES, row.purpose));

  if (granted.length === 0) return <span className="type-caption text-fg-secondary">{t("geo.subscribers.noConsents")}</span>;

  return (
    <span className="flex flex-wrap gap-1">
      {granted.map((row) => (
        <Badge key={row.purpose} variant="info">{t(`geo.purposes.${row.purpose}`)}</Badge>
      ))}
    </span>
  );
}

function WithdrawSheet({
  subscriber,
  onClose,
}: {
  subscriber: Subscriber;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/marketing");
  const showError = useGeoErrorToast();
  const withdraw = useWithdrawSubscriber();
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(false);
  const problem = reasonProblem(reason);

  return (
    <FormSheet
      open
      onOpenChange={() => onClose()}
      title={t("geo.subscribers.withdrawTitle")}
      description={t("geo.subscribers.withdrawHint")}
      submitLabel={t("geo.subscribers.withdraw")}
      submitVariant="destructive"
      isSubmitting={withdraw.isPending}
      isDirty={Boolean(reason)}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (problem) return;

        try {
          await withdraw.mutateAsync({ id: subscriber.id, reason: reason.trim() });
          toast.success(t("geo.subscribers.withdrawn"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="geo-withdraw-reason" label={t("common.reason")} required error={tried && problem ? t(problem, { min: 10 }) : undefined}>
        <Textarea id="geo-withdraw-reason" rows={3} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}

/*
 * One subscriber with the full consent log:
 * which text version, from where, when.
 */
function SubscriberSheet({
  id,
  onClose,
}: {
  id: string;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/marketing");
  const { t: tCommon } = useTranslation("common");
  const language = i18n.resolvedLanguage ?? "en";
  const showError = useGeoErrorToast();
  const query = useSubscriber(id);
  const erase = useEraseSubscriber();
  const [step, setStep] = useState<"withdraw" | "erase" | null>(null);
  const row = query.data;
  const log = row?.history ?? row?.consent_log ?? row?.consents ?? [];

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent size="lg" title={t("geo.subscribers.detailTitle")} description={t("geo.subscribers.detailHint")} closeLabel={tCommon("overlay.close")}>
        <SheetBody className="space-y-4">
          {query.isError ? (
            <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
          ) : !row ? (
            <Skeleton className="h-40 w-full" />
          ) : (
            <>
              <dl className="grid gap-3 sm:grid-cols-2">
                <div>
                  <dt className="type-caption text-fg-secondary">{t("geo.subscribers.name")}</dt>
                  <dd className="type-body-sm text-fg"><bdi>{row.name || "—"}</bdi></dd>
                </div>
                <div>
                  <dt className="type-caption text-fg-secondary">{t("geo.subscribers.phone")}</dt>
                  <dd className="flex flex-wrap items-center gap-2 type-body-sm text-fg">
                    {row.phone_masked ? <bdi dir="ltr">{row.phone_masked}</bdi> : "—"}
                    {row.phone_verified && <Badge variant="success">{t("geo.subscribers.verified")}</Badge>}
                  </dd>
                </div>
                <div>
                  <dt className="type-caption text-fg-secondary">{t("geo.subscribers.email")}</dt>
                  <dd className="type-body-sm text-fg">{row.email_masked ? <bdi dir="ltr">{row.email_masked}</bdi> : "—"}</dd>
                </div>
                <div>
                  <dt className="type-caption text-fg-secondary">{t("geo.subscribers.customer")}</dt>
                  <dd className="type-body-sm text-fg">{t(row.customer_linked ? "geo.subscribers.linked" : "geo.subscribers.notLinked")}</dd>
                </div>
              </dl>
              <div className="space-y-2">
                <h3 className="type-label text-fg">{t("geo.subscribers.current")}</h3>
                <ConsentBadges consents={row.consents} />
              </div>
              <div className="space-y-2">
                <h3 className="type-label text-fg">{t("geo.subscribers.log")}</h3>
                {log.length === 0 ? (
                  <p className="type-caption text-fg-secondary">{t("geo.subscribers.logEmpty")}</p>
                ) : (
                  <ul className="divide-y divide-border rounded-card border border-border">
                    {log.map((entry, index) => (
                      <li key={`${entry.purpose}-${entry.recorded_at ?? index}`} className="flex flex-wrap items-center justify-between gap-2 p-2.5">
                        <span className="type-body-sm text-fg">
                          {t(`geo.purposes.${entry.purpose}`, { defaultValue: "—" })}
                          {entry.text_version ? <span className="ms-2 type-caption text-fg-secondary">{t("geo.consent.version", { version: entry.text_version })}</span> : null}
                        </span>
                        <span className="flex flex-wrap items-center gap-2 type-caption text-fg-secondary">
                          <Badge variant={entry.granted ? "success" : "neutral"}>{t(entry.granted ? "geo.subscribers.granted" : "geo.subscribers.withdrawnBadge")}</Badge>
                          {entry.source && <span>{t(`geo.subscribers.sources.${entry.source}`, { defaultValue: entry.source.replace(/_/g, " ") })}</span>}
                          {entry.recorded_at && <span>{formatDateTime(entry.recorded_at, language)}</span>}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <p className="type-caption text-fg-secondary">{t("geo.subscribers.crmNote")}</p>
            </>
          )}
        </SheetBody>
        {row && (
          <SheetFooter>
            <Button variant="outline" onClick={() => setStep("withdraw")}>
              <BellOff aria-hidden="true" className="size-4" />
              {t("geo.subscribers.withdraw")}
            </Button>
            <Button variant="destructive" onClick={() => setStep("erase")}>
              <Trash2 aria-hidden="true" className="size-4" />
              {t("geo.subscribers.erase")}
            </Button>
          </SheetFooter>
        )}
        {row && step === "withdraw" && <WithdrawSheet subscriber={row} onClose={() => setStep(null)} />}
        {row && step === "erase" && (
          <ConfirmDialog
            open
            onOpenChange={() => setStep(null)}
            title={t("geo.subscribers.eraseTitle")}
            description={t("geo.subscribers.eraseHint")}
            cancelLabel={t("common.cancel")}
            confirmLabel={t("geo.subscribers.erase")}
            confirmLoadingLabel={t("common.working")}
            onConfirm={async () => {
              await erase.mutateAsync(row.id);
              toast.success(t("geo.subscribers.erased"));
              onClose();
            }}
            onConfirmError={showError}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}

/*
 * ==========================================
 * SUBSCRIBERS — /marketing/geo/subscribers (N2 §5.5)
 * ==========================================
 *
 * Guests who signed up from a table QR or a
 * poster. Phones are masked; erase keeps the
 * consent proof without personal data.
 */
export function GeoSubscribersPage() {
  const { t } = useTranslation("restaurant/marketing");
  const language = i18n.resolvedLanguage ?? "en";
  const list = useListUrlState(["purpose"]);
  const query = useSubscribers({ q: list.search.trim() || undefined, purpose: list.filters.purpose, page: list.page, limit: LIMIT });
  const [open, setOpen] = useState<string | null>(null);
  const rows = query.data?.items ?? [];

  return (
    <>
      <ListPageTemplate
        title={t("geo.subscribers.title")}
        description={t("geo.subscribers.description")}
        total={query.data?.total}
        search={{ value: list.search, onChange: list.setSearch, placeholder: t("geo.subscribers.search") }}
        filters={
          <Select
            aria-label={t("geo.subscribers.purpose")}
            dir={i18n.dir()}
            value={list.filters.purpose ?? ALL}
            onValueChange={(value) => list.setFilter("purpose", value === ALL ? null : value)}
            options={[{ value: ALL, label: t("geo.subscribers.anyPurpose") }, ...PURPOSES.map((value) => ({ value, label: t(`geo.purposes.${value}`) }))]}
          />
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        isFiltered={Boolean(list.search || list.filters.purpose)}
        onClearFilters={list.clearAll}
        isEmpty={rows.length === 0}
        empty={{ icon: <UsersRound aria-hidden="true" className="size-6" />, title: t("geo.subscribers.empty"), description: t("geo.subscribers.emptyHint") }}
        pagination={{ page: list.page, pageCount: pageCount(query.data?.total ?? 0, LIMIT), onPageChange: list.setPage }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("geo.subscribers.phone")}</TableHead>
                <TableHead>{t("geo.subscribers.name")}</TableHead>
                <TableHead>{t("geo.subscribers.consents")}</TableHead>
                <TableHead>{t("geo.subscribers.since")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <button type="button" className="font-semibold text-fg underline-offset-4 hover:underline focus-visible:underline" onClick={() => setOpen(row.id)}>
                      {row.phone_masked ? <bdi dir="ltr">{row.phone_masked}</bdi> : t("geo.subscribers.noPhone")}
                    </button>
                    {row.phone_verified && <Badge variant="success" className="ms-2">{t("geo.subscribers.verified")}</Badge>}
                  </TableCell>
                  <TableCell><bdi>{row.name || "—"}</bdi></TableCell>
                  <TableCell><ConsentBadges consents={row.consents} /></TableCell>
                  <TableCell>{row.created_at ? formatDateTime(row.created_at, language) : "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {open && <SubscriberSheet id={open} onClose={() => setOpen(null)} />}
    </>
  );
}
