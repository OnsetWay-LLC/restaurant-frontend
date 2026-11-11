import {
  useState,
} from "react";

import {
  ExternalLink,
  MonitorSmartphone,
  Pencil,
  Plus,
  Printer as PrinterIcon,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  QueryErrorState,
  useErrorToast,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  buttonVariants,
  EmptyState,
  FormField,
  InfoBanner,
  Input,
  PageHeader,
  Select,
  Sheet,
  SheetBody,
  SheetContent,
  SheetFooter,
  Skeleton,
  Switch,
  toast,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  usePageBranch,
} from "../../dining/dining-common";

import {
  usePrinters,
  useSavePrinter,
  useTestPrinter,
} from "./printers.api";

import {
  PRINTERS,
  joinAddress,
  printerProblems,
  splitAddress,
  type KitchenPrinter,
} from "./printers-logic";

/*
 * ==========================================
 * PRINTERS — /settings/printers (K1 §printers)
 * ==========================================
 *
 * The branch's printers on the server (kitchen
 * tickets go through its print queue): name,
 * network address, a test print. Connection type,
 * paper and purpose aren't server fields yet:
 * shown as "not connected yet", never sent.
 * Each POS / kitchen screen picks its own printer
 * and paper under Device.
 */
export function PrintersPage() {
  const { t } = useTranslation("restaurant/settings");
  const showError = useErrorToast();
  const { branches } = useBranchContext();
  const [branchId, setBranchId] = usePageBranch();
  const canManage = useCan(PRINTERS.manage);
  const printers = usePrinters(branchId);
  const test = useTestPrinter();
  const [editing, setEditing] = useState<KitchenPrinter | "new" | null>(null);
  const [testing, setTesting] = useState<string | null>(null);

  const runTest = (row: KitchenPrinter) => {
    setTesting(row.id);
    void test
      .mutateAsync(row.id)
      .then(() => toast.success(t("printers.tested", { name: row.name })))
      .catch(showError)
      .finally(() => setTesting(null));
  };

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("printers.title")}
        description={t("printers.description")}
        actions={
          canManage && branchId ? (
            <Button onClick={() => setEditing("new")}>
              <Plus aria-hidden="true" className="size-4" />
              {t("printers.add")}
            </Button>
          ) : undefined
        }
      />

      {branches.length > 1 && (
        <div className="max-w-xs">
          <Select aria-label={t("printers.branch")} dir={i18n.dir()} value={branchId} onValueChange={setBranchId} options={branches.map((row) => ({ value: row.id, label: row.name }))} />
        </div>
      )}

      <DevicesExplainer />

      {printers.isPending ? (
        <Skeleton className="h-40 w-full" />
      ) : printers.isError ? (
        <QueryErrorState error={printers.error} onRetry={() => void printers.refetch()} />
      ) : printers.data.length === 0 ? (
        <div className="rounded-card border border-border bg-surface py-10">
          <EmptyState icon={<PrinterIcon aria-hidden="true" className="size-6" />} title={t("printers.empty")} description={t("printers.emptyHint")} />
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {printers.data.map((row) => (
            <li key={row.id} className="flex flex-col gap-3 rounded-card border border-border bg-surface p-4">
              <div className="flex items-start gap-3">
                <span aria-hidden="true" className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-primary">
                  <PrinterIcon className="size-5" />
                </span>
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="type-body font-semibold text-fg">
                    <bdi>{row.name}</bdi>
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant="primary">{t("printers.purposeKitchen")}</Badge>
                    {!row.is_active && <Badge variant="neutral">{t("printers.inactive")}</Badge>}
                  </div>
                </div>
              </div>
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 type-body-sm">
                <dt className="text-fg-secondary">{t("printers.address")}</dt>
                <dd className="text-fg">{row.address ? <bdi dir="ltr" className="tabular-nums">{row.address}</bdi> : <span className="text-fg-secondary">{t("printers.noAddress")}</span>}</dd>
              </dl>
              <div className="mt-auto flex flex-wrap justify-end gap-2">
                <Button size="sm" variant="outline" isLoading={testing === row.id} disabled={!row.is_active || (testing !== null && testing !== row.id)} onClick={() => runTest(row)}>
                  {t("printers.test")}
                </Button>
                {canManage && (
                  <Button size="sm" variant="ghost" onClick={() => setEditing(row)}>
                    <Pencil aria-hidden="true" className="size-4" />
                    {t("printers.edit")}
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <Sheet open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        {editing && (
          <SheetContent size="sm" title={editing === "new" ? t("printers.addTitle") : t("printers.editTitle", { name: editing.name })} closeLabel={t("printers.close")}>
            <PrinterForm key={editing === "new" ? "new" : editing.id} branchId={branchId} printer={editing === "new" ? null : editing} onSaved={() => setEditing(null)} />
          </SheetContent>
        )}
      </Sheet>
    </section>
  );
}

/*
 * Printing from the devices: each POS / kitchen
 * screen keeps its own printer and paper.
 */
function DevicesExplainer() {
  const { t } = useTranslation("restaurant/settings");

  return (
    <section className="space-y-3 rounded-card border border-border bg-surface p-4">
      <h2 className="flex items-center gap-2 type-body font-semibold text-fg">
        <MonitorSmartphone aria-hidden="true" className="size-5 text-brand-primary" />
        {t("printers.devicesTitle")}
      </h2>
      <ol className="list-decimal space-y-1 ps-5 type-body-sm text-fg-secondary">
        <li>{t("printers.devicesStep1")}</li>
        <li>{t("printers.devicesStep2")}</li>
        <li>{t("printers.devicesStep3")}</li>
      </ol>
      <div className="flex flex-wrap gap-2">
        <a href="/apps/pos/" target="_blank" rel="noreferrer" className={buttonVariants({ size: "sm", variant: "outline" })}>
          <ExternalLink aria-hidden="true" className="size-4" />
          {t("printers.openPos")}
        </a>
        <a href="/apps/kds/" target="_blank" rel="noreferrer" className={buttonVariants({ size: "sm", variant: "outline" })}>
          <ExternalLink aria-hidden="true" className="size-4" />
          {t("printers.openKds")}
        </a>
      </div>
    </section>
  );
}

/*
 * A field the server can't store yet: shown,
 * disabled, with a badge and one line why.
 */
function PendingField({ id, label, value }: { id: string; label: string; value: string }) {
  const { t } = useTranslation("restaurant/settings");

  return (
    <FormField
      id={id}
      label={
        <span className="inline-flex flex-wrap items-center gap-2">
          {label}
          <Badge variant="warning">{t("printers.notConnected")}</Badge>
        </span>
      }
    >
      <Select aria-label={label} dir={i18n.dir()} disabled value="x" options={[{ value: "x", label: value }]} />
    </FormField>
  );
}

function PrinterForm({ branchId, printer, onSaved }: { branchId: string; printer: KitchenPrinter | null; onSaved: () => void }) {
  const { t } = useTranslation("restaurant/settings");
  const showError = useErrorToast();
  const save = useSavePrinter();
  const start = splitAddress(printer?.address);
  const [name, setName] = useState(printer?.name ?? "");
  const [host, setHost] = useState(start.host);
  const [port, setPort] = useState(start.port || (printer ? "" : "9100"));
  const [active, setActive] = useState(printer?.is_active ?? true);
  const problems = printerProblems({ name, host, port });
  const dirty = !printer || name.trim() !== printer.name || joinAddress(host, port) !== (printer.address ?? null) || active !== printer.is_active;

  const submit = () => {
    void save
      .mutateAsync({ id: printer?.id, branchId, body: { name: name.trim(), address: joinAddress(host, port), ...(printer ? { is_active: active } : {}) } })
      .then(() => {
        toast.success(t("printers.saved"));
        onSaved();
      })
      .catch(showError);
  };

  return (
    <>
      <SheetBody className="space-y-4">
        <FormField id="printer-name" label={t("printers.name")} description={t("printers.nameHint")} error={problems.name && name ? t("printers.nameError") : undefined} required>
          <Input id="printer-name" maxLength={100} value={name} onChange={(event) => setName(event.target.value)} />
        </FormField>
        <div className="grid gap-3 sm:grid-cols-[1fr_7rem]">
          <FormField id="printer-host" label={t("printers.host")} description={t("printers.hostHint")} error={problems.host ? t("printers.hostError") : undefined}>
            <Input id="printer-host" dir="ltr" inputMode="url" maxLength={120} placeholder="192.168.1.50" value={host} onChange={(event) => setHost(event.target.value.trim())} />
          </FormField>
          <FormField id="printer-port" label={t("printers.port")} error={problems.port ? t("printers.portError") : undefined}>
            <Input id="printer-port" dir="ltr" inputMode="numeric" maxLength={5} value={port} onChange={(event) => setPort(event.target.value.replace(/\D/g, ""))} />
          </FormField>
        </div>
        {printer && (
          <label className="flex items-center justify-between gap-3 rounded-control bg-surface-muted p-3">
            <span className="type-body-sm font-semibold text-fg">{t("printers.active")}</span>
            <Switch checked={active} onCheckedChange={setActive} aria-label={t("printers.active")} />
          </label>
        )}

        <fieldset className="space-y-3 rounded-card border border-dashed border-border p-3">
          <legend className="px-1 type-label text-fg">{t("printers.pendingTitle")}</legend>
          <InfoBanner tone="neutral" title={t("printers.pendingHint")} />
          <PendingField id="printer-purpose" label={t("printers.purpose")} value={t("printers.purposeKitchen")} />
          <PendingField id="printer-connection" label={t("printers.connection")} value={t("printers.connectionNetwork")} />
          <PendingField id="printer-paper" label={t("printers.paper")} value={t("printers.paper80")} />
        </fieldset>
      </SheetBody>
      <SheetFooter>
        <Button size="lg" isLoading={save.isPending} disabled={!dirty || Object.keys(problems).length > 0} onClick={submit}>
          {t("printers.save")}
        </Button>
      </SheetFooter>
    </>
  );
}
