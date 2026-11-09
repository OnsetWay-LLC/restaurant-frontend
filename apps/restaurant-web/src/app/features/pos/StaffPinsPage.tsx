import {
  useState,
} from "react";

import {
  Eraser,
  KeyRound,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  ConfirmDialog,
  FormField,
  InfoBanner,
  PasswordInput,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@onsetway/ui";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  useUsersList,
} from "../security/users/users.queries";

import type {
  UserListItem,
} from "../security/users/users.types";

import {
  useClearPin,
  useSetPin,
} from "./pos-common";

import {
  usePosErrorToast,
} from "./pos-errors";

import {
  pageCount,
  pinProblem,
} from "./pos-logic";

import {
  PosHowItWorks,
} from "./pos-ui";

function PinSheet({
  user,
  onClose,
}: {
  user: UserListItem;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/pos");
  const showError = usePosErrorToast();
  const save = useSetPin();
  const [pin, setPin] = useState("");
  const [again, setAgain] = useState("");
  const [tried, setTried] = useState(false);
  const problem = pinProblem(pin);
  const mismatch = !problem && pin !== again;

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("pins.setTitle", { name: user.fullName || user.username })}
      description={t("pins.setHint")}
      submitLabel={t("pins.save")}
      isSubmitting={save.isPending}
      isDirty={Boolean(pin || again)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (problem || mismatch) return;

        try {
          await save.mutateAsync({ userId: user.id, pin });
          toast.success(t("pins.saved"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <InfoBanner tone="info" title={t("pins.rulesTitle")} description={t("pins.rules")} />
      <FormField id="pin-new" label={t("pins.pin")} required error={tried && problem ? t(`errors.pin_${problem}`) : undefined}>
        <PasswordInput showLabel={t("pins.show")} hideLabel={t("pins.hide")} id="pin-new" inputMode="numeric" autoComplete="new-password" dir="ltr" maxLength={8} value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, ""))} />
      </FormField>
      <FormField id="pin-again" label={t("pins.again")} required error={tried && mismatch ? t("errors.pinMismatch") : undefined}>
        <PasswordInput showLabel={t("pins.show")} hideLabel={t("pins.hide")} id="pin-again" inputMode="numeric" autoComplete="new-password" dir="ltr" maxLength={8} value={again} onChange={(event) => setAgain(event.target.value.replace(/\D/g, ""))} />
      </FormField>
    </FormSheet>
  );
}

/*
 * ==========================================
 * STAFF PINS — /pos/pins (POS §1.2)
 * ==========================================
 *
 * A manager sets or clears the PIN a member of
 * staff signs in with on the POS devices.
 */
export function StaffPinsPage() {
  const { t } = useTranslation("restaurant/pos");
  const showError = usePosErrorToast();
  const clear = useClearPin();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const query = useUsersList({ page, limit: 20, search: search || undefined, status: "active" });
  const [editing, setEditing] = useState<UserListItem | null>(null);
  const [clearing, setClearing] = useState<UserListItem | null>(null);
  const rows = query.data?.items ?? [];

  return (
    <>
      <ListPageTemplate
        title={t("pins.title")}
        description={t("pins.description")}
        total={query.data?.total}
        summary={
          <div className="space-y-2">
            <PosHowItWorks />
            <p className="type-body-sm text-fg-secondary">
              {t("pins.selfHint")}{" "}
              <Link to="/pos/my-pin" className="font-medium text-brand-primary underline-offset-4 hover:underline focus-visible:underline">{t("pins.selfLink")}</Link>
            </p>
          </div>
        }
        search={{ value: search, onChange: (value) => { setSearch(value); setPage(1); }, placeholder: t("pins.search") }}
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isFiltered={Boolean(search)}
        onClearFilters={() => setSearch("")}
        isEmpty={rows.length === 0}
        empty={{ icon: <KeyRound aria-hidden="true" className="size-6" />, title: t("pins.empty") }}
        pagination={{ page, pageCount: pageCount(query.data?.total ?? 0, 20), onPageChange: setPage }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("common.staff")}</TableHead>
                <TableHead>{t("pins.mfa")}</TableHead>
                <TableHead>{t("common.actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((user) => (
                <TableRow key={user.id}>
                  <TableCell><bdi className="font-semibold text-fg">{user.fullName || user.username}</bdi></TableCell>
                  <TableCell>{user.mfaEnabled ? <Badge variant="info">{t("pins.approverOnly")}</Badge> : "—"}</TableCell>
                  <TableCell>
                    <span className="flex flex-wrap gap-2">
                      <Button size="sm" variant="outline" onClick={() => setEditing(user)}>
                        <KeyRound aria-hidden="true" className="size-4" />
                        {t("pins.set")}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setClearing(user)}>
                        <Eraser aria-hidden="true" className="size-4" />
                        {t("pins.clear")}
                      </Button>
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {editing && <PinSheet user={editing} onClose={() => setEditing(null)} />}
      {clearing && (
        <ConfirmDialog
          open
          onOpenChange={() => setClearing(null)}
          title={t("pins.clearTitle", { name: clearing.fullName || clearing.username })}
          description={t("pins.clearHint")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("pins.clear")}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await clear.mutateAsync(clearing.id);
            toast.success(t("pins.cleared"));
          }}
          onConfirmError={showError}
        />
      )}
    </>
  );
}
