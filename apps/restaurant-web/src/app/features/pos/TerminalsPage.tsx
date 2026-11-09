import {
  useState,
} from "react";

import {
  Ban,
  MonitorSmartphone,
  Plus,
  RotateCw,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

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
  IconButton,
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
  useBranchContext,
} from "../../branch/branch-context";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  usePageBranch,
} from "../dining/dining-common";

import {
  POS,
  useCreateTerminal,
  useRevokeTerminal,
  useRotateToken,
  useTerminals,
} from "./pos-common";

import {
  usePosErrorToast,
} from "./pos-errors";

import {
  pageCount,
} from "./pos-logic";

import type {
  Terminal,
} from "./pos-types";

import {
  BranchSelect,
  PosHowItWorks,
  OneTimeSecret,
  ReasonSheet,
} from "./pos-ui";

function NewTerminalSheet({
  branchId,
  onCreated,
  onClose,
}: {
  branchId: string;
  onCreated: (terminal: Terminal) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/pos");
  const showError = usePosErrorToast();
  const { branches } = useBranchContext();
  const create = useCreateTerminal();
  const [branch, setBranch] = useState(branchId);
  const [name, setName] = useState("");
  const [tried, setTried] = useState(false);
  const problem = !name.trim() ? "errors.name" : !branch ? "errors.branch" : null;

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("terminals.add")}
      description={t("terminals.addHint")}
      submitLabel={t("terminals.create")}
      isSubmitting={create.isPending}
      isDirty={Boolean(name)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (problem) return;

        try {
          const terminal = await create.mutateAsync({ branch_id: branch, name: name.trim() });

          onCreated(terminal);
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="terminal-branch" label={t("common.branch")} required error={tried && problem === "errors.branch" ? t(problem) : undefined}>
        <Select aria-label={t("common.branch")} dir={i18n.dir()} value={branch} onValueChange={setBranch} options={branches.map((row) => ({ value: row.id, label: row.name }))} />
      </FormField>
      <FormField id="terminal-name" label={t("terminals.name")} description={t("terminals.nameHint")} required error={tried && problem === "errors.name" ? t(problem) : undefined}>
        <Input id="terminal-name" maxLength={100} value={name} onChange={(event) => setName(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}

/*
 * The device token, shown once: it is pasted on
 * the POS device and can't be read again.
 */
function TokenSheet({
  terminal,
  onClose,
}: {
  terminal: Terminal;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/pos");

  return (
    <FormSheet open onOpenChange={onClose} title={t("terminals.tokenTitle", { name: terminal.name })} submitLabel={t("terminals.tokenDone")} isSubmitting={false} isDirty={false} size="sm" onSubmit={async () => onClose()}>
      <InfoBanner tone="warning" title={t("terminals.tokenOnce")} description={t("terminals.tokenHint")} />
      {terminal.device_token ? <OneTimeSecret value={terminal.device_token} /> : <p className="type-body-sm text-fg-secondary">{t("terminals.tokenMissing")}</p>}
      <ol className="list-decimal space-y-1 ps-5 type-body-sm text-fg-secondary">
        <li>{t("terminals.tokenStep1")}</li>
        <li>{t("terminals.tokenStep2")}</li>
        <li>{t("terminals.tokenStep3")}</li>
      </ol>
    </FormSheet>
  );
}

/*
 * ==========================================
 * POS DEVICES — /pos/terminals (POS §1.2)
 * ==========================================
 */
export function TerminalsPage() {
  const { t } = useTranslation("restaurant/pos");
  const language = i18n.resolvedLanguage ?? "en";
  const showError = usePosErrorToast();
  const canManage = useCan(POS.terminalManage);
  const [branchId, setBranchId] = usePageBranch();
  const [status, setStatus] = useState("active");
  const [page, setPage] = useState(1);
  const query = useTerminals({ branch_id: branchId || undefined, status: status === "all" ? undefined : status, page, limit: 50 });
  const rotate = useRotateToken();
  const revoke = useRevokeTerminal();
  const [creating, setCreating] = useState(false);
  const [token, setToken] = useState<Terminal | null>(null);
  const [rotating, setRotating] = useState<Terminal | null>(null);
  const [revoking, setRevoking] = useState<Terminal | null>(null);
  const rows = query.data?.items ?? [];

  return (
    <>
      <ListPageTemplate
        title={t("terminals.title")}
        description={t("terminals.description")}
        total={query.data?.total}
        summary={<PosHowItWorks />}
        primaryAction={
          canManage ? (
            <Button onClick={() => setCreating(true)}>
              <Plus aria-hidden="true" className="size-4" />
              {t("terminals.add")}
            </Button>
          ) : undefined
        }
        filters={
          <div className="flex w-full flex-col gap-2 sm:flex-row">
            <BranchSelect value={branchId} onChange={(id) => { setBranchId(id); setPage(1); }} />
            <div className="w-full sm:max-w-[12rem]">
              <Select
                aria-label={t("common.status")}
                dir={i18n.dir()}
                value={status}
                onValueChange={(value) => { setStatus(value); setPage(1); }}
                options={[{ value: "all", label: t("common.all") }, { value: "active", label: t("terminals.statuses.active") }, { value: "revoked", label: t("terminals.statuses.revoked") }]}
              />
            </div>
          </div>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isFiltered={status !== "all"}
        onClearFilters={() => setStatus("all")}
        isEmpty={rows.length === 0}
        empty={{ icon: <MonitorSmartphone aria-hidden="true" className="size-6" />, title: t("terminals.empty"), description: t("terminals.emptyHint") }}
        pagination={{ page, pageCount: pageCount(query.data?.total ?? 0, 50), onPageChange: setPage }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("terminals.name")}</TableHead>
                <TableHead>{t("common.branch")}</TableHead>
                <TableHead>{t("common.status")}</TableHead>
                <TableHead>{t("terminals.lastSeen")}</TableHead>
                <TableHead>{t("terminals.rotatedAt")}</TableHead>
                {canManage && <TableHead>{t("common.actions")}</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <bdi className="font-semibold text-fg">{row.name}</bdi>
                    {row.status === "revoked" && row.revoked_reason && <p className="type-caption text-fg-secondary"><bdi>{row.revoked_reason}</bdi></p>}
                  </TableCell>
                  <TableCell><bdi>{row.branch_name ?? "—"}</bdi></TableCell>
                  <TableCell><Badge variant={row.status === "active" ? "success" : "neutral"}>{t(`terminals.statuses.${row.status}`)}</Badge></TableCell>
                  <TableCell>{row.last_seen_at ? formatDateTime(row.last_seen_at, language) : t("terminals.never")}</TableCell>
                  <TableCell>{row.token_rotated_at ? formatDateTime(row.token_rotated_at, language) : "—"}</TableCell>
                  {canManage && (
                    <TableCell>
                      {row.status === "active" && (
                        <span className="flex gap-1">
                          <IconButton variant="ghost" aria-label={t("terminals.rotateNamed", { name: row.name })} icon={<RotateCw />} onClick={() => setRotating(row)} />
                          <IconButton variant="ghost" aria-label={t("terminals.revokeNamed", { name: row.name })} icon={<Ban />} onClick={() => setRevoking(row)} />
                        </span>
                      )}
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {creating && (
        <NewTerminalSheet
          branchId={branchId}
          onClose={() => setCreating(false)}
          onCreated={(terminal) => {
            setCreating(false);
            setToken(terminal);
            toast.success(t("terminals.created"));
          }}
        />
      )}
      {token && <TokenSheet terminal={token} onClose={() => setToken(null)} />}
      {rotating && (
        <ConfirmDialog
          open
          onOpenChange={() => setRotating(null)}
          title={t("terminals.rotateTitle", { name: rotating.name })}
          description={t("terminals.rotateHint")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("terminals.rotate")}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant="destructive"
          onConfirm={async () => {
            const terminal = await rotate.mutateAsync(rotating.id);

            setToken(terminal);
          }}
          onConfirmError={showError}
        />
      )}
      {revoking && (
        <ReasonSheet
          title={t("terminals.revokeTitle", { name: revoking.name })}
          description={t("terminals.revokeHint")}
          label={t("common.reason")}
          submitLabel={t("terminals.revoke")}
          destructive
          onClose={() => setRevoking(null)}
          onSubmit={async (reason) => {
            await revoke.mutateAsync({ id: revoking.id, reason });
            toast.success(t("terminals.revoked"));
          }}
        />
      )}
    </>
  );
}
