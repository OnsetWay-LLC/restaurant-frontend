import {
  useState,
} from "react";

import {
  Ban,
  Check,
  FileSpreadsheet,
  Link2,
  Sparkles,
  TriangleAlert,
  Upload,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  Collapsible,
  ConfirmDialog,
  EmptyState,
  FileDropzone,
  FormField,
  InfoBanner,
  SectionCard,
  Select,
  Skeleton,
  StatTile,
  Switch,
  toast,
} from "@onsetway/ui";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import type {
  Provider,
} from "../providers/providers.types";

import {
  parseCatalogCsv,
  scorePercent,
  type CsvResult,
} from "./catalog-logic";

import {
  useCatalog,
  useCoverage,
  useCreateMapping,
  useImportCatalog,
  useMappings,
  useSuggestions,
  useVoidMapping,
} from "./catalog.queries";

import type {
  CatalogEntry,
  Mapping,
  SuggestionDto,
} from "./catalog.types";

import {
  MappingSheet,
} from "./MappingSheet";

/*
 * ==========================================
 * PLATFORM ITEM MATCHING (DLV §7)
 * ==========================================
 *
 * 1. The platform's catalogue: imported from
 *    a CSV (code, name, price) — new codes
 *    added, known ones updated, and with
 *    "replace" the missing ones removed.
 * 2. Suggestions (≥ 85% alike, in every
 *    language of our menu names): accept the
 *    best or an alternative, or skip.
 * 3. Matches by hand (one-to-one or a meal of
 *    several), cancelled — never edited.
 * 4. Coverage: what's unmatched, broken
 *    (our item went off) and ours that the
 *    platform doesn't sell.
 *
 * A match without a branch applies to all;
 * a branch's own wins.
 */
const ALL = "__all__";

function CatalogImport({
  providerId,
  branchId,
  canManage,
}: {
  providerId: string;
  branchId: string;
  canManage: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/delivery",
    );

  const run =
    useImportCatalog(providerId);

  const errorToast =
    useErrorToast();

  const [
    file,
    setFile,
  ] =
    useState<File | null>(null);

  const [
    parsed,
    setParsed,
  ] =
    useState<CsvResult | null>(null);

  const [
    replace,
    setReplace,
  ] =
    useState(false);

  if (!canManage) {
    return null;
  }

  return (
    <SectionCard
      title={t("matching.import.title")}
      icon={<FileSpreadsheet />}
    >
      <p className="mb-3 type-caption text-fg-muted">{t("matching.import.hint")}</p>
      <FileDropzone
        id="catalog-csv"
        file={file}
        accept=".csv,text/csv"
        title={t("matching.import.drop")}
        hint={t("matching.import.format")}
        removeLabel={t("matching.import.remove")}
        locale={i18n.resolvedLanguage}
        onFileChange={(next) => {
          setFile(next);
          setParsed(null);

          if (next) {
            void next.text().then((text) => setParsed(parseCatalogCsv(text)));
          }
        }}
      />
      {parsed && (
        <div className="mt-3 space-y-2">
          <p className="type-body-sm text-fg">{t("matching.import.read", { count: parsed.entries.length })}</p>
          {parsed.errors.length > 0 && (
            <InfoBanner
              tone="warning"
              icon={<TriangleAlert />}
              title={t("matching.import.skipped", { count: parsed.errors.length })}
              description={parsed.errors
                .slice(0, 5)
                .map((error) => t(`matching.import.errors.${error.reason}`, { line: error.line }))
                .join(" · ")}
            />
          )}
          <label className="flex items-center gap-2 type-body-sm text-fg-secondary">
            <Switch
              checked={replace}
              onCheckedChange={setReplace}
            />
            {t("matching.import.replace")}
          </label>
          <Button
            disabled={parsed.entries.length === 0 || run.isPending}
            onClick={() => {
              run
                .mutateAsync({ ...(branchId ? { branch_id: branchId } : {}), kind: "item", replace, entries: parsed.entries })
                .then((result) => {
                  toast.success(t("matching.import.done", { added: result.added, updated: result.updated, removed: result.removed }));
                  setFile(null);
                  setParsed(null);
                })
                .catch(errorToast);
            }}
          >
            <Upload className="size-4" />
            {run.isPending ? t("common.saving") : t("matching.import.run")}
          </Button>
        </div>
      )}
    </SectionCard>
  );
}

function Suggestions({
  providerId,
  branchId,
  canManage,
}: {
  providerId: string;
  branchId: string;
  canManage: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/delivery",
    );

  const suggest =
    useSuggestions(providerId);

  const create =
    useCreateMapping(providerId);

  const errorToast =
    useErrorToast();

  const [
    picked,
    setPicked,
  ] =
    useState<Record<string, string>>({});

  const [
    hidden,
    setHidden,
  ] =
    useState<Set<string>>(new Set());

  const list =
    (suggest.data ?? []).filter((entry) => !hidden.has(entry.catalog_id));

  const accept =
    (entry: SuggestionDto) => {
      const options = [entry.best, ...entry.alternatives].filter(Boolean) as NonNullable<SuggestionDto["best"]>[];
      const choice = options.find((option) => option.target_id === picked[entry.catalog_id]) ?? options[0];

      if (!choice) {
        return;
      }

      create
        .mutateAsync({
          ...(branchId ? { branch_id: branchId } : {}),
          kind: choice.target_type === "modifier_option" ? "modifier" : "item",
          provider_code: entry.provider_code,
          provider_name: entry.provider_name,
          mapping_type: "one_to_one",
          ...(choice.target_type === "modifier_option"
            ? { modifier_option_id: choice.target_id }
            : { components: [{ ...(choice.target_type === "combo" ? { combo_id: choice.target_id } : { menu_item_id: choice.target_id }), quantity: 1 }] }),
          similarity_score: choice.score,
        })
        .then(() => {
          setHidden(new Set([...hidden, entry.catalog_id]));
          toast.success(t("matching.created", { code: entry.provider_code }));
        })
        .catch(errorToast);
    };

  return (
    <SectionCard
      title={t("matching.suggest.title")}
      icon={<Sparkles />}
      actions={
        <Button
          size="sm"
          variant="outline"
          disabled={suggest.isPending}
          onClick={() => {
            setHidden(new Set());
            suggest.mutate({ ...(branchId ? { branch_id: branchId } : {}), kind: "item" });
          }}
        >
          <Sparkles className="size-4" />
          {suggest.isPending ? t("matching.suggest.running") : suggest.data ? t("matching.suggest.again") : t("matching.suggest.run")}
        </Button>
      }
    >
      <p className="mb-3 type-caption text-fg-muted">{t("matching.suggest.hint")}</p>
      {suggest.data && list.length === 0 ? (
        <p className="type-caption text-fg-muted">{t("matching.suggest.none")}</p>
      ) : (
        <ul className="divide-y divide-border">
          {list.map((entry) => {
            const options = [entry.best, ...entry.alternatives].filter(Boolean) as NonNullable<SuggestionDto["best"]>[];

            return (
              <li
                key={entry.catalog_id}
                className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-fg">
                    <bdi
                      dir="ltr"
                      className="font-mono type-caption text-fg-muted"
                    >
                      {entry.provider_code}
                    </bdi>{" "}
                    {entry.provider_name}
                  </p>
                  {options.length > 0 ? (
                    <Select
                      aria-label={t("matching.suggest.choiceFor", { code: entry.provider_code })}
                      dir={i18n.dir()}
                      value={picked[entry.catalog_id] ?? options[0]!.target_id}
                      onValueChange={(value) => setPicked({ ...picked, [entry.catalog_id]: value })}
                      disabled={!canManage}
                      options={options.map((option) => ({
                        value: option.target_id,
                        label: `${option.name} · ${t(`matching.target.${option.target_type}`)} · ${scorePercent(option.score)}%`,
                      }))}
                    />
                  ) : (
                    <p className="type-caption text-fg-muted">{t("matching.suggest.noCandidate")}</p>
                  )}
                </div>
                {canManage && options.length > 0 && (
                  <div className="flex shrink-0 gap-2">
                    <Button
                      size="sm"
                      disabled={create.isPending}
                      onClick={() => accept(entry)}
                    >
                      <Check className="size-4" />
                      {t("matching.suggest.accept")}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setHidden(new Set([...hidden, entry.catalog_id]))}
                    >
                      {t("matching.suggest.skip")}
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </SectionCard>
  );
}

function MappingRow({
  mapping,
  canManage,
  onVoid,
}: {
  mapping: Mapping;
  canManage: boolean;
  onVoid: () => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/delivery",
    );

  return (
    <li className={`flex flex-col gap-2 py-3 sm:flex-row sm:items-center ${mapping.isActive ? "" : "opacity-60"}`}>
      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="flex flex-wrap items-center gap-2">
          <bdi
            dir="ltr"
            className="font-mono type-caption text-fg-muted"
          >
            {mapping.code}
          </bdi>
          <span className="font-medium text-fg">{mapping.providerName ?? "—"}</span>
          <Badge variant="neutral">{t(`matching.type.${mapping.type}`)}</Badge>
          {mapping.source === "suggested_confirmed" && <Badge variant="info">{t("matching.fromSuggestion", { score: scorePercent(mapping.score) ?? "—" })}</Badge>}
          {mapping.broken && <Badge variant="danger">{t("matching.broken")}</Badge>}
          {!mapping.isActive && <Badge variant="neutral">{t("matching.void")}</Badge>}
        </p>
        <p className="type-caption text-fg-secondary">
          ←{" "}
          {mapping.modifierName ??
            mapping.components.map((component) => (component.quantity !== 1 ? `${component.quantity} × ${component.name}` : component.name)).join(" + ")}
          {mapping.branchName && <span className="text-fg-muted"> · {mapping.branchName}</span>}
        </p>
      </div>
      {canManage && mapping.isActive && (
        <Button
          size="sm"
          variant="ghost"
          onClick={onVoid}
        >
          <Ban className="size-4" />
          {t("matching.cancel")}
        </Button>
      )}
    </li>
  );
}

export function MatchingTab({
  provider,
  canManage,
}: {
  provider: Provider;
  canManage: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/delivery",
    );

  const [
    branchId,
    setBranchId,
  ] =
    useState("");

  const [
    showVoid,
    setShowVoid,
  ] =
    useState(false);

  const coverage =
    useCoverage(provider.id, branchId);

  const catalog =
    useCatalog(provider.id, branchId, "item");

  const mappings =
    useMappings(provider.id, branchId, showVoid ? "all" : "active");

  const voidOne =
    useVoidMapping(provider.id);

  const errorToast =
    useErrorToast();

  const [
    sheet,
    setSheet,
  ] =
    useState<{ preset: CatalogEntry | null } | null>(null);

  const [
    voiding,
    setVoiding,
  ] =
    useState<Mapping | null>(null);

  const unmapped =
    (catalog.data ?? []).filter((entry) => !entry.mapped);

  const data =
    coverage.data;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <FormField
          id="matching-branch"
          label={t("matching.branch")}
          description={t("matching.branchHint")}
          className="gap-1 sm:w-72"
        >
          <Select
            aria-label={t("matching.branch")}
            dir={i18n.dir()}
            value={branchId || ALL}
            onValueChange={(value) => setBranchId(value === ALL ? "" : value)}
            options={[{ value: ALL, label: t("matching.allBranches") }, ...provider.branches.map((branch) => ({ value: branch.branchId, label: branch.branchName ?? branch.branchId }))]}
          />
        </FormField>
        {canManage && (
          <Button
            className="sm:ms-auto"
            disabled={unmapped.length === 0}
            onClick={() => setSheet({ preset: null })}
          >
            <Link2 className="size-4" />
            {t("matching.manual")}
          </Button>
        )}
      </div>

      {coverage.isPending ? (
        <Skeleton className="h-24 w-full" />
      ) : data ? (
        <div className="space-y-2">
          <div className="grid gap-3 sm:grid-cols-4">
            <StatTile
              label={t("matching.coverage.total")}
              icon={<FileSpreadsheet />}
              value={String(data.catalog_total)}
            />
            <StatTile
              label={t("matching.coverage.mapped")}
              icon={<Link2 />}
              value={String(data.mapped)}
            />
            <StatTile
              label={t("matching.coverage.unmapped")}
              icon={<Sparkles />}
              value={String(data.catalog_unmapped.length)}
            />
            <StatTile
              label={t("matching.coverage.broken")}
              icon={<TriangleAlert />}
              value={String(data.broken.length)}
            />
          </div>
          {data.catalog_unmapped.length > 0 && (
            <Collapsible title={t("matching.coverage.unmappedList", { count: data.catalog_unmapped.length })}>
              <ul className="space-y-1 type-body-sm">
                {data.catalog_unmapped.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex items-center justify-between gap-2"
                  >
                    <span>
                      <bdi
                        dir="ltr"
                        className="font-mono type-caption text-fg-muted"
                      >
                        {entry.code}
                      </bdi>{" "}
                      {entry.name}
                    </span>
                    {canManage && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setSheet({ preset: { id: entry.id, code: entry.code, name: entry.name, price: null, mapped: false } })}
                      >
                        {t("matching.matchThis")}
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            </Collapsible>
          )}
          {data.system_not_on_platform.length > 0 && (
            <Collapsible title={t("matching.coverage.notOnPlatform", { count: data.system_not_on_platform.length })}>
              <p className="type-body-sm text-fg-secondary">{data.system_not_on_platform.map((entry) => entry.name).join("، ")}</p>
            </Collapsible>
          )}
        </div>
      ) : null}

      <CatalogImport
        providerId={provider.id}
        branchId={branchId}
        canManage={canManage}
      />

      <Suggestions
        providerId={provider.id}
        branchId={branchId}
        canManage={canManage}
      />

      <SectionCard
        title={t("matching.list.title")}
        icon={<Link2 />}
        actions={
          <label className="flex items-center gap-2 type-caption text-fg-secondary">
            {t("matching.list.showVoid")}
            <Switch
              checked={showVoid}
              onCheckedChange={setShowVoid}
            />
          </label>
        }
      >
        {mappings.isPending ? (
          <Skeleton className="h-24 w-full" />
        ) : (mappings.data ?? []).length === 0 ? (
          <EmptyState
            icon={<Link2 className="size-6" />}
            title={t("matching.list.empty")}
            description={t("matching.list.emptyHint")}
          />
        ) : (
          <ul className="divide-y divide-border">
            {(mappings.data ?? []).map((mapping) => (
              <MappingRow
                key={mapping.id}
                mapping={mapping}
                canManage={canManage}
                onVoid={() => setVoiding(mapping)}
              />
            ))}
          </ul>
        )}
      </SectionCard>

      {sheet && (
        <MappingSheet
          providerId={provider.id}
          branchId={branchId}
          unmapped={sheet.preset && !unmapped.some((entry) => entry.code === sheet.preset!.code) ? [sheet.preset, ...unmapped] : unmapped}
          preset={sheet.preset}
          onOpenChange={(open) => !open && setSheet(null)}
        />
      )}

      {voiding && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setVoiding(null)}
          title={t("matching.cancelTitle", { code: voiding.code })}
          description={t("matching.cancelDescription")}
          cancelLabel={t("common.close")}
          confirmLabel={t("matching.cancel")}
          confirmLoadingLabel={t("common.saving")}
          onConfirm={async () => {
            await voidOne.mutateAsync(voiding.id);
            toast.success(t("matching.cancelled", { code: voiding.code }));
          }}
          onConfirmError={errorToast}
        />
      )}
    </div>
  );
}
