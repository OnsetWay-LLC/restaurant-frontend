import {
  useState,
} from "react";

import {
  Gift,
  Pencil,
  Plus,
  Power,
  Radar,
  Trash2,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  formatDate,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  ChoiceChip,
  ConfirmDialog,
  FormField,
  Input,
  PageHeader,
  SegmentedControl,
  Select,
  Skeleton,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../branch/branch-context";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  Section,
} from "../menu/menu-ui";

import {
  GEO,
  useActivateGeoOffer,
  useDeleteGeoOffer,
  useGeoOffers,
  useSaveGeoOffer,
  useSimulate,
  type GeoOffer,
  type SimulateResult,
} from "./geo-common";

import {
  useGeoErrorToast,
} from "./geo-errors";

import {
  EMPTY_OFFER,
  isOfferExpired,
  OFFER_CHANNELS,
  offerCode,
  offerCreateBody,
  offerPatchBody,
  offerProblems,
  offerValuesOf,
  simulateProblems,
  toggleValue,
  WEEK_DAYS,
  type OfferValues,
} from "./geo-logic";

import {
  EmptyLine,
} from "./marketing-ui";

import {
  todayIso,
} from "../crm/crm-logic";

const NO_BRANCH = "all";

/*
 * ------------------------------------------
 * Offer sheet (#24, #26). Starts inactive; the
 * code is made for it and never shown.
 * ------------------------------------------
 */
function OfferSheet({
  offer,
  onClose,
}: {
  offer: GeoOffer | null;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/marketing");
  const showError = useGeoErrorToast();
  const { branches } = useBranchContext();
  const save = useSaveGeoOffer();
  const before = offer ? offerValuesOf(offer as unknown as Record<string, unknown>) : EMPTY_OFFER;
  const [values, setValues] = useState<OfferValues>(before);
  const [tried, setTried] = useState(false);
  const [locale, setLocale] = useState<"ar" | "en">(i18n.resolvedLanguage?.startsWith("ar") ? "ar" : "en");
  const problems = offerProblems(values);
  const patch = offer ? offerPatchBody(values, before) : null;
  const dirty = patch ? Object.keys(patch).length > 0 : Boolean(values.name || values.title_ar || values.title_en);
  const shown = (key: keyof OfferValues) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);
  const set = <K extends keyof OfferValues>(key: K, value: OfferValues[K]) => setValues((current) => ({ ...current, [key]: value }));
  const otherLangProblem = locale === "ar" ? Boolean(shown("title_en") ?? shown("body_en")) : Boolean(shown("title_ar") ?? shown("body_ar"));
  const titleKey = locale === "ar" ? "title_ar" : "title_en";
  const bodyKey = locale === "ar" ? "body_ar" : "body_en";

  return (
    <FormSheet
      open
      onOpenChange={() => onClose()}
      title={t(offer ? "geo.offers.editTitle" : "geo.offers.newTitle")}
      description={t("geo.offers.sheetHint")}
      submitLabel={t(offer ? "common.save" : "geo.offers.create")}
      submitDisabled={Boolean(offer) && !dirty}
      isSubmitting={save.isPending}
      isDirty={dirty}
      size="lg"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          if (offer && patch) {
            const row = await save.mutateAsync({ id: offer.id, body: patch });
            const marked = row?.pass_sync?.apple_marked_for_update;

            toast.success(t("geo.offers.saved"), marked ? { description: t("geo.offers.passesUpdated") } : undefined);
          } else {
            await save.mutateAsync({ body: offerCreateBody(values, offerCode(values.name)) });
            toast.success(t("geo.offers.created"));
          }

          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="geo-offer-name" label={t("geo.offers.name")} description={t("geo.offers.nameHint")} required error={shown("name")}>
        <Input id="geo-offer-name" maxLength={150} value={values.name} onChange={(event) => set("name", event.target.value)} />
      </FormField>

      <section className="space-y-3 rounded-card border border-border p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="type-label text-fg">{t("geo.offers.message")}</h3>
          <SegmentedControl
            aria-label={t("geo.offers.language")}
            dir={i18n.dir()}
            size="sm"
            value={locale}
            onValueChange={(value) => setLocale(value === "en" ? "en" : "ar")}
            options={[
              { value: "ar", label: t("locales.ar") },
              { value: "en", label: t("locales.en") },
            ]}
          />
        </div>
        {otherLangProblem && <p className="type-caption text-danger">{t("geo.offers.otherLanguage")}</p>}
        <FormField id="geo-offer-title" label={t("geo.offers.offerTitle")} required error={shown(titleKey)}>
          <Input id="geo-offer-title" dir={locale === "ar" ? "rtl" : "ltr"} lang={locale} maxLength={120} value={values[titleKey]} onChange={(event) => set(titleKey, event.target.value)} />
        </FormField>
        <FormField id="geo-offer-body" label={t("geo.offers.body")} description={t("geo.offers.bodyHint", { count: values[bodyKey].length })} required error={shown(bodyKey)}>
          <Textarea id="geo-offer-body" dir={locale === "ar" ? "rtl" : "ltr"} lang={locale} rows={3} maxLength={300} value={values[bodyKey]} onChange={(event) => set(bodyKey, event.target.value)} />
        </FormField>
      </section>

      <FormField id="geo-offer-channels" label={t("geo.offers.channels")} description={t("geo.offers.channelsHint")} required error={shown("channels")}>
        <div className="flex flex-wrap gap-2">
          {OFFER_CHANNELS.map((channel) => (
            <ChoiceChip key={channel} selected={values.channels.includes(channel)} onClick={() => set("channels", toggleValue(values.channels, channel))}>
              {t(`geo.offerChannels.${channel}`)}
            </ChoiceChip>
          ))}
        </div>
      </FormField>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="geo-offer-branch" label={t("geo.offers.branch")} description={t("geo.offers.branchHint")}>
          <Select
            aria-label={t("geo.offers.branch")}
            dir={i18n.dir()}
            value={values.branch_id || NO_BRANCH}
            onValueChange={(value) => set("branch_id", value === NO_BRANCH ? "" : value)}
            options={[{ value: NO_BRANCH, label: t("geo.offers.allBranches") }, ...branches.map((branch) => ({ value: branch.id, label: branch.name }))]}
          />
        </FormField>
        <FormField id="geo-offer-radius" label={t("geo.offers.radius")} description={t("geo.offers.radiusHint")} error={shown("radius_m")}>
          <Input id="geo-offer-radius" inputMode="numeric" dir="ltr" value={values.radius_m} onChange={(event) => set("radius_m", event.target.value)} />
        </FormField>
        <FormField id="geo-offer-coupon" label={t("geo.offers.coupon")} description={t("geo.offers.couponHint")} error={shown("coupon_code")}>
          <Input id="geo-offer-coupon" dir="ltr" maxLength={50} autoComplete="off" value={values.coupon_code} onChange={(event) => set("coupon_code", event.target.value.toUpperCase())} />
        </FormField>
        <FormField id="geo-offer-link" label={t("geo.offers.link")} error={shown("link_url")}>
          <Input id="geo-offer-link" type="url" dir="ltr" value={values.link_url} onChange={(event) => set("link_url", event.target.value)} />
        </FormField>
      </div>

      <section className="space-y-3 rounded-card border border-border p-3 sm:p-4">
        <h3 className="type-label text-fg">{t("geo.offers.when")}</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="geo-offer-from" label={t("geo.offers.validFrom")} error={shown("valid_from")}>
            <Input id="geo-offer-from" type="date" dir="ltr" value={values.valid_from} onChange={(event) => set("valid_from", event.target.value)} />
          </FormField>
          <FormField id="geo-offer-to" label={t("geo.offers.validTo")} error={shown("valid_to")}>
            <Input id="geo-offer-to" type="date" dir="ltr" min={values.valid_from || undefined} value={values.valid_to} onChange={(event) => set("valid_to", event.target.value)} />
          </FormField>
        </div>
        <FormField id="geo-offer-days" label={t("geo.offers.days")} description={t("geo.offers.daysHint")}>
          <div className="flex flex-wrap gap-2">
            {WEEK_DAYS.map((day) => (
              <ChoiceChip key={day} selected={values.days_of_week.includes(day)} onClick={() => set("days_of_week", toggleValue(values.days_of_week, day).sort())}>
                {t(`geo.weekDays.${day}`)}
              </ChoiceChip>
            ))}
          </div>
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="geo-offer-tfrom" label={t("geo.offers.timeFrom")} description={t("geo.offers.timeHint")} error={shown("time_from")}>
            <Input id="geo-offer-tfrom" type="time" dir="ltr" value={values.time_from} onChange={(event) => set("time_from", event.target.value)} />
          </FormField>
          <FormField id="geo-offer-tto" label={t("geo.offers.timeTo")} error={shown("time_to")}>
            <Input id="geo-offer-tto" type="time" dir="ltr" value={values.time_to} onChange={(event) => set("time_to", event.target.value)} />
          </FormField>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="geo-offer-priority" label={t("geo.offers.priority")} description={t("geo.offers.priorityHint")} error={shown("priority")}>
          <Input id="geo-offer-priority" inputMode="numeric" dir="ltr" value={values.priority} onChange={(event) => set("priority", event.target.value)} />
        </FormField>
        <FormField id="geo-offer-cooldown" label={t("geo.offers.cooldown")} description={t("geo.offers.cooldownHint")} error={shown("cooldown_minutes")}>
          <Input id="geo-offer-cooldown" inputMode="numeric" dir="ltr" value={values.cooldown_minutes} onChange={(event) => set("cooldown_minutes", event.target.value)} />
        </FormField>
      </div>
    </FormSheet>
  );
}

/*
 * ------------------------------------------
 * Simulate (#29): what someone this far from a
 * branch would get. Nothing is written.
 * ------------------------------------------
 */
function SimulatePanel() {
  const { t } = useTranslation("restaurant/marketing");
  const language = i18n.resolvedLanguage ?? "en";
  const showError = useGeoErrorToast();
  const { branches } = useBranchContext();
  const simulate = useSimulate();
  const [values, setValues] = useState({ branch_id: "", distance_m: "100" });
  const [tried, setTried] = useState(false);
  const [result, setResult] = useState<SimulateResult | null>(null);
  const problems = simulateProblems(values);

  return (
    <Section title={t("geo.simulate.title")} description={t("geo.simulate.description")}>
      <form
        noValidate
        className="grid gap-4 sm:grid-cols-[1fr_10rem_auto] sm:items-end"
        onSubmit={(event) => {
          event.preventDefault();
          setTried(true);

          if (Object.keys(problems).length) return;

          simulate.mutateAsync({ branch_id: values.branch_id, distance_m: Number(values.distance_m) }).then(setResult).catch(showError);
        }}
      >
        <FormField id="geo-sim-branch" label={t("geo.offers.branch")} error={tried && problems.branch_id ? t(problems.branch_id) : undefined}>
          <Select
            aria-label={t("geo.offers.branch")}
            dir={i18n.dir()}
            value={values.branch_id || undefined}
            placeholder={t("geo.simulate.chooseBranch")}
            isInvalid={tried && Boolean(problems.branch_id)}
            onValueChange={(value) => setValues({ ...values, branch_id: value })}
            options={branches.map((branch) => ({ value: branch.id, label: branch.name }))}
          />
        </FormField>
        <FormField id="geo-sim-distance" label={t("geo.simulate.distance")} error={tried && problems.distance_m ? t(problems.distance_m, { min: 0, max: 100000 }) : undefined}>
          <Input id="geo-sim-distance" inputMode="numeric" dir="ltr" value={values.distance_m} onChange={(event) => setValues({ ...values, distance_m: event.target.value })} />
        </FormField>
        <Button type="submit" variant="outline" disabled={simulate.isPending}>
          <Radar aria-hidden="true" className="size-4" />
          {t("geo.simulate.run")}
        </Button>
      </form>
      {result && (
        <div className="space-y-2 rounded-card bg-surface-muted p-3">
          <p className="flex flex-wrap items-center gap-2 type-body-sm text-fg">
            <Badge variant={result.in_range ? "success" : "neutral"}>{t(result.in_range ? "geo.simulate.inRange" : "geo.simulate.outOfRange")}</Badge>
            {result.radius_m !== null && t("geo.simulate.radius", { meters: result.radius_m })}
          </p>
          {result.offers.length === 0 ? (
            <p className="type-caption text-fg-secondary">{t("geo.simulate.noOffers")}</p>
          ) : (
            <ol className="list-decimal space-y-1 ps-5 type-body-sm text-fg">
              {result.offers.map((offer) => (
                <li key={offer.id}>
                  <bdi>{language.startsWith("ar") ? offer.title_ar || offer.name : offer.title_en || offer.name}</bdi>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </Section>
  );
}

/*
 * ==========================================
 * GEO OFFERS — /marketing/geo/offers (N2 §5.2)
 * ==========================================
 *
 * What a nearby guest gets: on the phone (in
 * the app), on the wallet pass, or as one paid
 * message. Inactive until switched on.
 */
export function GeoOffersPage() {
  const { t } = useTranslation("restaurant/marketing");
  const language = i18n.resolvedLanguage ?? "en";
  const showError = useGeoErrorToast();
  const canManage = useCan(GEO.manage);
  const { branches } = useBranchContext();
  const [filter, setFilter] = useState<"all" | "active">("all");
  const query = useGeoOffers(filter === "active" ? true : undefined);
  const activate = useActivateGeoOffer();
  const remove = useDeleteGeoOffer();
  const [sheet, setSheet] = useState<{ kind: "edit"; row: GeoOffer | null } | { kind: "delete"; row: GeoOffer } | null>(null);
  const rows = query.data ?? [];
  const today = todayIso();
  const branchName = (id: string | null, fallback?: string | null) => (id ? (branches.find((branch) => branch.id === id)?.name ?? fallback ?? "—") : t("geo.offers.allBranches"));

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("geo.offers.title")}
        description={t("geo.offers.description")}
        actions={
          canManage ? (
            <Button onClick={() => setSheet({ kind: "edit", row: null })}>
              <Plus aria-hidden="true" className="size-4" />
              {t("geo.offers.add")}
            </Button>
          ) : undefined
        }
      />
      <SegmentedControl
        aria-label={t("geo.offers.filter")}
        dir={i18n.dir()}
        size="sm"
        value={filter}
        onValueChange={(value) => setFilter(value === "active" ? "active" : "all")}
        options={[
          { value: "all", label: t("geo.offers.allOffers") },
          { value: "active", label: t("geo.offers.activeOnly") },
        ]}
      />

      {query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !query.data ? (
        <Skeleton className="h-40 w-full" />
      ) : rows.length === 0 ? (
        <EmptyLine>{t("geo.offers.empty")}</EmptyLine>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {rows.map((row) => {
            const expired = isOfferExpired(row.valid_to, today);

            return (
              <li key={row.id} className="space-y-3 rounded-card border border-border bg-surface p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 type-label text-fg">
                      <Gift aria-hidden="true" className="size-4 text-fg-secondary" />
                      <bdi>{row.name}</bdi>
                    </p>
                    <p className="type-caption text-fg-secondary"><bdi>{language.startsWith("ar") ? row.title_ar : row.title_en}</bdi></p>
                  </div>
                  <Badge variant={expired ? "warning" : row.is_active ? "success" : "neutral"}>{t(expired ? "geo.offers.expired" : row.is_active ? "geo.offers.on" : "geo.offers.off")}</Badge>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(row.channels ?? []).map((channel) => (
                    <Badge key={channel} variant="info">{t(`geo.offerChannels.${channel}`)}</Badge>
                  ))}
                  <Badge variant="neutral"><bdi>{branchName(row.branch_id, row.branch_name)}</bdi></Badge>
                  {row.coupon_code && <Badge variant="neutral"><bdi dir="ltr">{row.coupon_code}</bdi></Badge>}
                </div>
                {(row.valid_from || row.valid_to) && (
                  <p className="type-caption text-fg-secondary">
                    {t("geo.offers.validLine", { from: row.valid_from ? formatDate(row.valid_from, language) : "—", to: row.valid_to ? formatDate(row.valid_to, language) : "—" })}
                  </p>
                )}
                {canManage && (
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => setSheet({ kind: "edit", row })}>
                      <Pencil aria-hidden="true" className="size-4" />
                      {t("common.edit")}
                    </Button>
                    <Button
                      size="sm"
                      variant={row.is_active ? "outline" : "primary"}
                      disabled={activate.isPending || (!row.is_active && expired)}
                      onClick={() => {
                        activate
                          .mutateAsync({ id: row.id, active: !row.is_active })
                          .then((next) => toast.success(t(row.is_active ? "geo.offers.deactivated" : "geo.offers.activated"), next?.pass_sync?.apple_marked_for_update ? { description: t("geo.offers.passesUpdated") } : undefined))
                          .catch(showError);
                      }}
                    >
                      <Power aria-hidden="true" className="size-4" />
                      {t(row.is_active ? "geo.offers.deactivate" : "geo.offers.activate")}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setSheet({ kind: "delete", row })}>
                      <Trash2 aria-hidden="true" className="size-4" />
                      {t("common.delete")}
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <SimulatePanel />

      {sheet?.kind === "edit" && <OfferSheet offer={sheet.row} onClose={() => setSheet(null)} />}
      {sheet?.kind === "delete" && (
        <ConfirmDialog
          open
          onOpenChange={() => setSheet(null)}
          title={t("geo.offers.deleteTitle", { name: sheet.row.name })}
          description={t("geo.offers.deleteHint")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("common.delete")}
          confirmLoadingLabel={t("common.working")}
          onConfirm={async () => {
            await remove.mutateAsync(sheet.row.id);
            toast.success(t("geo.offers.deleted"));
          }}
          onConfirmError={showError}
        />
      )}
    </section>
  );
}
