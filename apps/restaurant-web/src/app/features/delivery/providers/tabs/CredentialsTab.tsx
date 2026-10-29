import {
  useState,
} from "react";

import {
  KeyRound,
  ShieldCheck,
} from "lucide-react";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  ConfirmDialog,
  FormField,
  InfoBanner,
  PasswordInput,
  toast,
} from "@onsetway/ui";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  usePutCredentials,
} from "../providers.queries";

import type {
  Provider,
} from "../providers.types";

/*
 * ==========================================
 * CONNECTION KEYS (DLV §4)
 * ==========================================
 *
 * Never shown — only the last 4 characters.
 * Replaced by typing a new one (it's sent
 * once and not kept in the screen), or
 * removed. Needs its own permission for the
 * whole restaurant.
 */
type KeyName = "api_key" | "webhook_secret";

function KeyRow({
  name,
  mask,
  canManage,
  providerId,
}: {
  name: KeyName;
  mask: string | null;
  canManage: boolean;
  providerId: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/delivery",
    );

  const put =
    usePutCredentials(providerId);

  const errorToast =
    useErrorToast();

  const [
    value,
    setValue,
  ] =
    useState<string | null>(null);

  const [
    clearing,
    setClearing,
  ] =
    useState(false);

  return (
    <li className="space-y-2 p-4">
      <div className="flex flex-wrap items-center gap-3">
        <KeyRound
          aria-hidden="true"
          className="size-4 text-brand-primary"
        />
        <span className="min-w-0 flex-1 font-medium text-fg">{t(`credentials.${name}`)}</span>
        <bdi
          dir="ltr"
          className="font-mono type-body-sm text-fg-secondary"
        >
          {mask ?? t("credentials.notSet")}
        </bdi>
        {canManage && value === null && (
          <>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setValue("")}
            >
              {mask ? t("credentials.replace") : t("credentials.set")}
            </Button>
            {mask && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setClearing(true)}
              >
                {t("credentials.clear")}
              </Button>
            )}
          </>
        )}
      </div>
      {value !== null && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <FormField
            id={`credential-${name}`}
            label={t("credentials.newValue")}
            className="flex-1"
          >
            <PasswordInput
              id={`credential-${name}`}
              autoComplete="off"
              value={value}
              onChange={(event) => setValue(event.target.value)}
              showLabel={t("credentials.show")}
              hideLabel={t("credentials.hide")}
            />
          </FormField>
          <div className="flex gap-2">
            <Button
              variant="ghost"
              onClick={() => setValue(null)}
            >
              {t("common.cancel")}
            </Button>
            <Button
              disabled={!value.trim() || put.isPending}
              onClick={() => {
                put
                  .mutateAsync({ [name]: value.trim() })
                  .then(() => {
                    setValue(null);
                    toast.success(t("credentials.saved"));
                  })
                  .catch(errorToast);
              }}
            >
              {put.isPending ? t("common.saving") : t("common.save")}
            </Button>
          </div>
        </div>
      )}
      {clearing && (
        <ConfirmDialog
          open
          onOpenChange={setClearing}
          title={t("credentials.clearTitle", { name: t(`credentials.${name}`) })}
          description={t("credentials.clearDescription")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("credentials.clear")}
          confirmLoadingLabel={t("common.saving")}
          onConfirm={async () => {
            await put.mutateAsync({ [name]: null });
            toast.success(t("credentials.cleared"));
          }}
          onConfirmError={errorToast}
        />
      )}
    </li>
  );
}

export function CredentialsTab({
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

  return (
    <div className="space-y-3">
      <InfoBanner
        tone="info"
        icon={<ShieldCheck />}
        title={t("credentials.hiddenTitle")}
        description={
          provider.rotatedAt
            ? t("credentials.rotatedAt", { at: formatDateTime(provider.rotatedAt, i18n.resolvedLanguage ?? "en") })
            : t("credentials.hiddenHint")
        }
      />
      <ul className="divide-y divide-border rounded-card border border-border bg-surface">
        <KeyRow
          name="api_key"
          mask={provider.apiKeyMask}
          canManage={canManage}
          providerId={provider.id}
        />
        <KeyRow
          name="webhook_secret"
          mask={provider.webhookSecretMask}
          canManage={canManage}
          providerId={provider.id}
        />
      </ul>
      {!canManage && <p className="type-caption text-fg-muted">{t("credentials.noPermission")}</p>}
    </div>
  );
}
