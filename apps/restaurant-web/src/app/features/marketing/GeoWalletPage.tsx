import {
  useState,
} from "react";

import {
  Apple,
  Eye,
  ImageUp,
  KeyRound,
  Pencil,
  RefreshCw,
  Smartphone,
  Trash2,
  Wallet,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  ConfirmDialog,
  FileDropzone,
  FormField,
  InfoBanner,
  Input,
  PageHeader,
  PasswordInput,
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
  downloadApplePreview,
  GEO,
  googlePreview,
  useDeleteAsset,
  useGeoOffers,
  useGeoWallet,
  useSaveWallet,
  useUploadAsset,
  useWalletAssets,
  useWalletReadiness,
} from "./geo-common";

import {
  useGeoErrorToast,
} from "./geo-errors";

import {
  APPLE_FIELDS,
  APPLE_SECRETS,
  ASSET_KINDS,
  ASSET_MAX_BYTES,
  ASSET_SIZES,
  GOOGLE_FIELDS,
  GOOGLE_SECRETS,
  readWallet,
  readWalletReadiness,
  walletBody,
  type AssetKind,
  type Platform,
  type WalletKind,
} from "./geo-logic";

import {
  CheckList,
  ModeBadge,
  SwitchRow,
} from "./geo-ui";

const text = (value: unknown) => (value === null || value === undefined ? "" : Array.isArray(value) ? value.join("\n") : String(value));

const PEM_SECRETS = new Set(["certificate_pem", "private_key_pem", "wwdr_pem"]);

/*
 * ------------------------------------------
 * Apple / Google credentials (#31–32 + G1 §1).
 * Secrets are write-only: empty = keep.
 * ------------------------------------------
 */
function WalletSheet({
  row,
  onClose,
}: {
  row: WalletKind;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/marketing");
  const showError = useGeoErrorToast();
  const save = useSaveWallet();
  const fieldKeys: readonly string[] = row.kind === "apple" ? APPLE_FIELDS : GOOGLE_FIELDS;
  const secretKeys: readonly string[] = row.kind === "apple" ? APPLE_SECRETS : GOOGLE_SECRETS;
  const before = {
    is_enabled: row.is_enabled,
    fields: Object.fromEntries(fieldKeys.map((key) => [key, text(row.settings[key])])),
    origins: row.kind === "google" ? text(row.settings.origins) : undefined,
  };
  const [enabled, setEnabled] = useState(before.is_enabled);
  const [fields, setFields] = useState<Record<string, string>>(before.fields);
  const [secrets, setSecrets] = useState<Record<string, string>>(Object.fromEntries(secretKeys.map((key) => [key, ""])));
  const [origins, setOrigins] = useState(before.origins ?? "");
  const body = walletBody({ is_enabled: enabled, fields, secrets, origins: row.kind === "google" ? origins : undefined }, before);
  const dirty = Object.keys(body).length > 0;

  return (
    <FormSheet
      open
      onOpenChange={() => onClose()}
      title={t(`geo.wallet.${row.kind}Title`)}
      description={t(`geo.wallet.${row.kind}Hint`)}
      submitLabel={t("common.save")}
      submitDisabled={!dirty}
      isSubmitting={save.isPending}
      isDirty={dirty}
      size="lg"
      onSubmit={async () => {
        try {
          await save.mutateAsync({ kind: row.kind, body });
          toast.success(t("geo.wallet.saved"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <SwitchRow label={t("geo.wallet.enabled")} hint={t("geo.wallet.enabledHint")} checked={enabled} onChange={setEnabled} />
      <div className="grid gap-4 sm:grid-cols-2">
        {fieldKeys.map((key) => (
          <FormField key={key} id={`geo-wallet-${key}`} label={t(`geo.fields.${key}`)} description={t(`geo.fields.${key}Hint`)}>
            <Input id={`geo-wallet-${key}`} dir="ltr" autoComplete="off" spellCheck={false} value={fields[key] ?? ""} onChange={(event) => setFields({ ...fields, [key]: event.target.value })} />
          </FormField>
        ))}
      </div>
      {row.kind === "google" && (
        <FormField id="geo-wallet-origins" label={t("geo.fields.origins")} description={t("geo.fields.originsHint")}>
          <Textarea id="geo-wallet-origins" dir="ltr" rows={2} value={origins} onChange={(event) => setOrigins(event.target.value)} />
        </FormField>
      )}

      <section className="space-y-4 rounded-card border border-border p-3 sm:p-4">
        <div className="flex items-start gap-2">
          <KeyRound aria-hidden="true" className="mt-0.5 size-4 text-fg-secondary" />
          <div>
            <h3 className="type-label text-fg">{t("geo.wallet.secrets")}</h3>
            <p className="type-caption text-fg-secondary">{t("geo.wallet.secretsHint")}</p>
          </div>
        </div>
        {secretKeys.map((key) => {
          const state = row.secrets[key];
          const hint = state?.set ? (state.hint ? t("geo.wallet.savedHint", { hint: state.hint }) : t("geo.wallet.savedKeep")) : t("geo.wallet.notSet");

          return (
            <FormField key={key} id={`geo-wallet-${key}`} label={t(`geo.fields.${key}`)} description={hint}>
              {PEM_SECRETS.has(key) ? (
                <Textarea
                  id={`geo-wallet-${key}`}
                  dir="ltr"
                  rows={3}
                  autoComplete="off"
                  spellCheck={false}
                  className="font-mono [-webkit-text-security:disc]"
                  placeholder="-----BEGIN …-----"
                  value={secrets[key] ?? ""}
                  onChange={(event) => setSecrets({ ...secrets, [key]: event.target.value })}
                />
              ) : (
                <PasswordInput
                  id={`geo-wallet-${key}`}
                  showLabel={t("providers.show")}
                  hideLabel={t("providers.hide")}
                  dir="ltr"
                  autoComplete="new-password"
                  value={secrets[key] ?? ""}
                  onChange={(event) => setSecrets({ ...secrets, [key]: event.target.value })}
                />
              )}
            </FormField>
          );
        })}
      </section>
    </FormSheet>
  );
}

function WalletCard({
  row,
  onEdit,
}: {
  row: WalletKind;
  onEdit?: () => void;
}) {
  const { t } = useTranslation("restaurant/marketing");
  const expires = row.certificate ? text(row.certificate.not_after ?? row.certificate.expires_at ?? row.certificate.valid_to) : "";

  return (
    <li className="space-y-3 rounded-card border border-border bg-surface p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="flex items-center gap-2 type-label text-fg">
          {row.kind === "apple" ? <Apple aria-hidden="true" className="size-4" /> : <Smartphone aria-hidden="true" className="size-4" />}
          {t(`geo.wallet.kinds.${row.kind}`)}
        </p>
        <ModeBadge mode={row.mode} />
      </div>
      <div className="flex flex-wrap gap-1.5">
        <Badge variant={row.is_enabled ? "success" : "neutral"}>{t(row.is_enabled ? "geo.wallet.on" : "geo.wallet.off")}</Badge>
        <Badge variant={row.configured ? "info" : "warning"}>{t(row.configured ? "geo.wallet.configured" : "geo.wallet.notConfigured")}</Badge>
        {expires && <Badge variant="neutral">{t("geo.wallet.certExpires", { date: expires.slice(0, 10) })}</Badge>}
      </div>
      {onEdit && (
        <Button size="sm" variant="outline" onClick={onEdit}>
          <Pencil aria-hidden="true" className="size-4" />
          {t("geo.wallet.setUp")}
        </Button>
      )}
    </li>
  );
}

/*
 * ------------------------------------------
 * Pass images (G1 §2): PNG only, up to 1 MB,
 * not resized by the server.
 * ------------------------------------------
 */
function AssetsSection() {
  const { t } = useTranslation("restaurant/marketing");
  const language = i18n.resolvedLanguage ?? "en";
  const showError = useGeoErrorToast();
  const canManage = useCan(GEO.manage);
  const query = useWalletAssets();
  const upload = useUploadAsset();
  const remove = useDeleteAsset();
  const [picked, setPicked] = useState<{ kind: AssetKind; file: File | null; problem: string | null } | null>(null);
  const [deleting, setDeleting] = useState<AssetKind | null>(null);
  const rows = query.data ?? [];

  return (
    <Section title={t("geo.assets.title")} description={t("geo.assets.description")}>
      {query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !query.data ? (
        <Skeleton className="h-32 w-full" />
      ) : (
        <ul className="grid gap-3 md:grid-cols-3">
          {ASSET_KINDS.map((kind) => {
            const row = rows.find((asset) => asset.kind === kind);
            const size = ASSET_SIZES[kind];

            return (
              <li key={kind} className="space-y-3 rounded-card border border-border bg-surface p-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="type-label text-fg">{t(`geo.assets.kinds.${kind}`)}</p>
                    <p className="type-caption text-fg-secondary">{t("geo.assets.size", { width: size.width, height: size.height })}</p>
                  </div>
                  <Badge variant={row?.url ? "success" : "neutral"}>{t(row?.url ? "geo.assets.uploaded" : "geo.assets.missing")}</Badge>
                </div>
                {row?.url && (
                  <div className="flex h-24 items-center justify-center rounded-control bg-surface-muted p-2">
                    <img src={row.url} alt={t(`geo.assets.kinds.${kind}`)} className="max-h-full max-w-full object-contain" />
                  </div>
                )}
                {row?.width && row.height && (row.width !== size.width || row.height !== size.height) && <p className="type-caption text-warning">{t("geo.assets.sizeMismatch", { width: row.width, height: row.height })}</p>}
                {canManage && (
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => setPicked({ kind, file: null, problem: null })}>
                      <ImageUp aria-hidden="true" className="size-4" />
                      {t(row?.url ? "geo.assets.replace" : "geo.assets.upload")}
                    </Button>
                    {row?.url && (
                      <Button size="sm" variant="ghost" onClick={() => setDeleting(kind)}>
                        <Trash2 aria-hidden="true" className="size-4" />
                        {t("common.delete")}
                      </Button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <p className="type-caption text-fg-secondary">{t("geo.assets.googleHttps")}</p>

      {picked && (
        <FormSheet
          open
          onOpenChange={() => setPicked(null)}
          title={t("geo.assets.uploadTitle", { kind: t(`geo.assets.kinds.${picked.kind}`) })}
          description={t("geo.assets.size", ASSET_SIZES[picked.kind])}
          submitLabel={t("geo.assets.upload")}
          submitDisabled={!picked.file || Boolean(picked.problem)}
          isSubmitting={upload.isPending}
          isDirty={Boolean(picked.file)}
          size="md"
          onSubmit={async () => {
            if (!picked.file || picked.problem) return;

            try {
              await upload.mutateAsync({ kind: picked.kind, file: picked.file });
              toast.success(t("geo.assets.saved"));
              setPicked(null);
            } catch (error) {
              showError(error);
            }
          }}
        >
          <FileDropzone
            id="geo-asset-file"
            accept="image/png"
            file={picked.file}
            locale={language}
            title={t("geo.assets.drop")}
            hint={t("geo.assets.dropHint")}
            removeLabel={t("common.delete")}
            error={picked.problem ? t(picked.problem) : undefined}
            onFileChange={(file) => setPicked({ ...picked, file, problem: !file ? null : file.type !== "image/png" ? "geo.assets.notPng" : file.size > ASSET_MAX_BYTES ? "geo.assets.tooBig" : null })}
          />
        </FormSheet>
      )}
      {deleting && (
        <ConfirmDialog
          open
          onOpenChange={() => setDeleting(null)}
          title={t("geo.assets.deleteTitle", { kind: t(`geo.assets.kinds.${deleting}`) })}
          description={t("geo.assets.deleteHint")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("common.delete")}
          confirmLoadingLabel={t("common.working")}
          onConfirm={async () => {
            await remove.mutateAsync(deleting);
            toast.success(t("geo.assets.deleted"));
          }}
          onConfirmError={showError}
        />
      )}
    </Section>
  );
}

/*
 * ------------------------------------------
 * Readiness (G1 §3, manage only). "Live" makes
 * a real call to Google.
 * ------------------------------------------
 */
function ReadinessSection() {
  const { t } = useTranslation("restaurant/marketing");
  const language = i18n.resolvedLanguage ?? "en";
  const [live, setLive] = useState(false);
  const query = useWalletReadiness(live);
  const rows = readWalletReadiness(query.data, language);

  return (
    <Section
      title={t("geo.wallet.readinessTitle")}
      description={t("geo.wallet.readinessHint")}
      aside={
        <Button size="sm" variant="outline" disabled={query.isFetching} onClick={() => (live ? void query.refetch() : setLive(true))}>
          <RefreshCw aria-hidden="true" className={`size-4 ${query.isFetching ? "animate-spin" : ""}`} />
          {t("geo.wallet.liveCheck")}
        </Button>
      }
    >
      {query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !query.data ? (
        <Skeleton className="h-32 w-full" />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {rows.map((row) => (
            <div key={row.kind} className="space-y-2 rounded-card border border-border p-3">
              <p className="flex flex-wrap items-center gap-2 type-label text-fg">
                {t(`geo.wallet.kinds.${row.kind}`)}
                <Badge variant={row.ready ? "success" : row.enabled ? "warning" : "neutral"}>{t(row.ready ? "geo.readiness.ready" : row.enabled ? "geo.readiness.notReady" : "geo.wallet.off")}</Badge>
              </p>
              <CheckList items={row.items} />
            </div>
          ))}
        </div>
      )}
    </Section>
  );
}

/*
 * ------------------------------------------
 * Preview (#33–34): a test pass for one branch.
 * ------------------------------------------
 */
function PreviewSection() {
  const { t } = useTranslation("restaurant/marketing");
  const language = i18n.resolvedLanguage ?? "en";
  const showError = useGeoErrorToast();
  const { branches } = useBranchContext();
  const offers = useGeoOffers();
  const [branchId, setBranchId] = useState("");
  const [offerId, setOfferId] = useState("none");
  const [busy, setBusy] = useState<Platform | null>(null);
  const params = { branch_id: branchId, ...(offerId !== "none" ? { offer_id: offerId } : {}) };

  const run = async (kind: Platform) => {
    setBusy(kind);

    try {
      if (kind === "apple") await downloadApplePreview(params);
      else {
        const data = await googlePreview(params);

        if (data?.save_url) window.open(data.save_url, "_blank", "noopener,noreferrer");
      }
    } catch (error) {
      showError(error);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Section title={t("geo.wallet.previewTitle")} description={t("geo.wallet.previewHint")}>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="geo-preview-branch" label={t("geo.offers.branch")} required>
          <Select
            aria-label={t("geo.offers.branch")}
            dir={i18n.dir()}
            value={branchId || undefined}
            placeholder={t("geo.simulate.chooseBranch")}
            onValueChange={setBranchId}
            options={branches.map((branch) => ({ value: branch.id, label: branch.name }))}
          />
        </FormField>
        <FormField id="geo-preview-offer" label={t("geo.wallet.previewOffer")}>
          <Select
            aria-label={t("geo.wallet.previewOffer")}
            dir={i18n.dir()}
            value={offerId}
            onValueChange={setOfferId}
            options={[{ value: "none", label: t("geo.wallet.noOffer") }, ...(offers.data ?? []).map((offer) => ({ value: offer.id, label: (language.startsWith("ar") ? offer.title_ar : offer.title_en) || offer.name }))]}
          />
        </FormField>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" disabled={!branchId || busy !== null} onClick={() => void run("apple")}>
          <Eye aria-hidden="true" className="size-4" />
          {t("geo.wallet.previewApple")}
        </Button>
        <Button variant="outline" disabled={!branchId || busy !== null} onClick={() => void run("google")}>
          <Eye aria-hidden="true" className="size-4" />
          {t("geo.wallet.previewGoogle")}
        </Button>
      </div>
    </Section>
  );
}

/*
 * ==========================================
 * WALLET PASSES — /marketing/geo/wallet (N2 §5.3 + G1)
 * ==========================================
 *
 * The phone shows the pass on the lock screen
 * near the branch; the restaurant never learns
 * where the guest is.
 */
export function GeoWalletPage() {
  const { t } = useTranslation("restaurant/marketing");
  const canManage = useCan(GEO.manage);
  const query = useGeoWallet();
  const [editing, setEditing] = useState<WalletKind | null>(null);
  const rows = readWallet(query.data);

  return (
    <section className="space-y-5">
      <PageHeader title={t("geo.wallet.title")} description={t("geo.wallet.description")} />
      <InfoBanner tone="info" title={t("geo.wallet.lockScreen")} description={t("geo.wallet.needs")} />

      <Section title={t("geo.wallet.accounts")} description={t("geo.wallet.accountsHint")}>
        {query.isError ? (
          <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
        ) : !query.data ? (
          <Skeleton className="h-32 w-full" />
        ) : rows.length === 0 ? (
          <p className="flex items-center gap-2 type-body-sm text-fg-secondary">
            <Wallet aria-hidden="true" className="size-4" />
            {t("geo.wallet.empty")}
          </p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {rows.map((row) => (
              <WalletCard key={row.kind} row={row} onEdit={canManage ? () => setEditing(row) : undefined} />
            ))}
          </ul>
        )}
      </Section>

      <AssetsSection />
      {canManage && <ReadinessSection />}
      <PreviewSection />

      {editing && <WalletSheet row={editing} onClose={() => setEditing(null)} />}
    </section>
  );
}
