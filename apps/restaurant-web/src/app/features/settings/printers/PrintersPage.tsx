import {
  useState,
} from "react";

import {
  ExternalLink,
  MonitorSmartphone,
  Pencil,
  Plus,
  Printer as PrinterIcon,
  Wrench,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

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
  usePrinterAssignments,
  usePrinterDeviceSettings,
  usePrinterStationSettings,
  useSavePrinterDeviceSettings,
  type PrinterDeviceSettings,
} from "@onsetway/self-service";

import {
  Badge,
  Button,
  buttonVariants,
  EmptyState,
  PageHeader,
  Select,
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
  useTestPrinter,
} from "./printers.api";

import {
  PRINTERS,
  type KitchenPrinter,
} from "./printers-logic";

/*
 * ==========================================
 * PRINTERS — /settings/printers (K1 §printers)
 * ==========================================
 *
 * The branch's printers: what each prints,
 * how it is connected, the paper, who uses it
 * and whether its paper layout is set up.
 * "Add printer" opens the setup wizard
 * (/settings/printers/new), "Edit" the same
 * sections as tabs (/settings/printers/:id).
 * The owner also decides whether kitchen
 * screens and cashier devices may add printers
 * themselves.
 */
export function PrintersPage() {
  const { t } = useTranslation("printer-setup");
  const { t: tSettings } = useTranslation("restaurant/settings");
  const showError = useErrorToast();
  const { branches } = useBranchContext();
  const [branchId, setBranchId] = usePageBranch();
  const canManage = useCan(PRINTERS.manage);
  const printers = usePrinters(branchId);
  const test = useTestPrinter();
  const [testing, setTesting] = useState<string | null>(null);

  const runTest = (row: KitchenPrinter) => {
    setTesting(row.id);
    void test
      .mutateAsync(row.id)
      .then(() => toast.success(tSettings("printers.tested", { name: row.name })))
      .catch(showError)
      .finally(() => setTesting(null));
  };

  return (
    <section className="space-y-5">
      <PageHeader
        title={tSettings("printers.title")}
        description={t("list.description")}
        actions={
          canManage && branchId ? (
            <Link to={`/settings/printers/new?branch=${encodeURIComponent(branchId)}`} className={buttonVariants()}>
              <Plus aria-hidden="true" className="size-4" />
              {tSettings("printers.add")}
            </Link>
          ) : undefined
        }
      />

      {branches.length > 1 && (
        <div className="max-w-xs">
          <Select aria-label={tSettings("printers.branch")} dir={i18n.dir()} value={branchId} onValueChange={setBranchId} options={branches.map((row) => ({ value: row.id, label: row.name }))} />
        </div>
      )}

      {printers.isPending ? (
        <Skeleton className="h-40 w-full" />
      ) : printers.isError ? (
        <QueryErrorState error={printers.error} onRetry={() => void printers.refetch()} />
      ) : printers.data.length === 0 ? (
        <div className="rounded-card border border-border bg-surface py-10">
          <EmptyState
            icon={<PrinterIcon aria-hidden="true" className="size-6" />}
            title={tSettings("printers.empty")}
            description={t("list.emptyHint")}
            action={
              canManage && branchId ? (
                <Link to={`/settings/printers/new?branch=${encodeURIComponent(branchId)}`} className={buttonVariants({ variant: "outline" })}>
                  <Plus aria-hidden="true" className="size-4" />
                  {tSettings("printers.add")}
                </Link>
              ) : undefined
            }
          />
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {printers.data.map((row) => (
            <PrinterCard key={row.id} row={row} branchId={branchId} canManage={canManage} testing={testing} onTest={() => runTest(row)} />
          ))}
        </ul>
      )}

      {branchId && <DeviceAddSettings key={branchId} branchId={branchId} canManage={canManage} />}

      <DevicesExplainer />
    </section>
  );
}

function PrinterCard({ row, branchId, canManage, testing, onTest }: { row: KitchenPrinter; branchId: string; canManage: boolean; testing: string | null; onTest: () => void }) {
  const { t } = useTranslation("printer-setup");
  const { t: tSettings } = useTranslation("restaurant/settings");
  const notSetUp = row.layout_configured === false;
  const editPath = `/settings/printers/${encodeURIComponent(row.id)}?branch=${encodeURIComponent(branchId)}`;

  return (
    <li className="flex flex-col gap-3 rounded-card border border-border bg-surface p-4">
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-primary">
          <PrinterIcon className="size-5" />
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          <p className="type-body font-semibold text-fg">
            <bdi>{row.name}</bdi>
          </p>
          <div className="flex flex-wrap gap-1.5">
            <Badge variant="primary">{t(`purposes.${row.purpose}.title`)}</Badge>
            {row.is_default_for_purpose && <Badge variant="success">{t("printer.defaultBadge")}</Badge>}
            {!row.is_active && <Badge variant="neutral">{t("list.off")}</Badge>}
            {row.layout_configured === true && <Badge variant="success">{t("list.setUp")}</Badge>}
            {notSetUp && <Badge variant="warning">{t("list.notSetUp")}</Badge>}
          </div>
        </div>
      </div>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 type-body-sm">
        <dt className="text-fg-secondary">{t("list.connection")}</dt>
        <dd className="min-w-0 text-fg">
          {t(`printer.connections.${row.connection_type}.title`)}
          {row.connection_type === "network" && row.address && (
            <>
              {" · "}
              <bdi dir="ltr" className="tabular-nums">
                {row.address}
              </bdi>
            </>
          )}
        </dd>
        <dt className="text-fg-secondary">{t("list.paper")}</dt>
        <dd className="text-fg">
          {t(`paper.sizes.${row.paper_width}.title`)} · {t("paper.copiesCount", { count: row.copies })}
        </dd>
        <dt className="text-fg-secondary">{t("list.usedBy")}</dt>
        <dd className="min-w-0 text-fg">
          <UsedBy row={row} branchId={branchId} />
        </dd>
      </dl>
      <div className="mt-auto flex flex-wrap justify-end gap-2">
        <Button size="sm" variant="outline" isLoading={testing === row.id} disabled={!row.is_active || (testing !== null && testing !== row.id)} onClick={onTest}>
          {tSettings("printers.test")}
        </Button>
        {canManage &&
          (notSetUp ? (
            <Link to={editPath} className={buttonVariants({ size: "sm" })}>
              <Wrench aria-hidden="true" className="size-4" />
              {t("list.finish")}
            </Link>
          ) : (
            <Link to={editPath} className={buttonVariants({ size: "sm", variant: "ghost" })}>
              <Pencil aria-hidden="true" className="size-4" />
              {t("list.edit")}
            </Link>
          ))}
      </div>
    </li>
  );
}

/*
 * Who uses the printer, in words: the kiosks
 * (all / how many), the POS devices, the
 * kitchen stations by name; reports and labels
 * print from any screen.
 */
function UsedBy({ row, branchId }: { row: KitchenPrinter; branchId: string }) {
  const { t } = useTranslation("printer-setup");
  const kiosk = row.purpose === "kiosk_receipts";
  const terminals = row.purpose === "customer_receipts";
  const kitchen = row.purpose === "kitchen_tickets";
  const assignments = usePrinterAssignments(kiosk || terminals ? row.id : null);
  const stations = usePrinterStationSettings(branchId, kitchen);

  if (kitchen) {
    const names = (stations.data ?? []).filter((station) => station.printer_id === row.id).map((station) => station.name);

    if (stations.isPending) return <span className="text-fg-muted">…</span>;

    return names.length ? <bdi>{new Intl.ListFormat(i18n.language).format(names)}</bdi> : <span className="text-fg-secondary">{row.is_default_for_purpose ? t("list.stationsDefault") : t("list.noStations")}</span>;
  }

  if (kiosk || terminals) {
    if (assignments.isPending) return <span className="text-fg-muted">…</span>;
    if (assignments.isError) return <span className="text-fg-muted">—</span>;

    const data = assignments.data;

    if (kiosk) return <>{data.kiosk_scope === "all" ? t("review.allKiosks") : t("list.kiosksCount", { count: data.kiosk_device_ids.length })}</>;

    return <>{data.terminal_ids.length ? t("list.terminalsCount", { count: data.terminal_ids.length }) : t("review.anyTerminal")}</>;
  }

  return <span className="text-fg-secondary">{t("list.anyScreen")}</span>;
}

/*
 * May the kitchen screens / cashier devices add
 * printers themselves (their "Add printer")?
 * Saved on each switch.
 */
function DeviceAddSettings({ branchId, canManage }: { branchId: string; canManage: boolean }) {
  const { t } = useTranslation("printer-setup");
  const showError = useErrorToast();
  const settings = usePrinterDeviceSettings(branchId);
  const save = useSavePrinterDeviceSettings();

  const change = (patch: Partial<PrinterDeviceSettings>) => {
    if (!settings.data) return;

    void save
      .mutateAsync({ branchId, settings: { ...settings.data, ...patch } })
      .then(() => toast.success(t("devices.saved")))
      .catch(showError);
  };

  const row = (key: keyof PrinterDeviceSettings, label: string, hint: string) => (
    <label className="flex items-start justify-between gap-3 rounded-control bg-surface-muted p-3">
      <span className="min-w-0 space-y-0.5">
        <span className="block type-body-sm font-semibold text-fg">{label}</span>
        <span className="block type-caption text-fg-secondary">{hint}</span>
      </span>
      <Switch checked={settings.data?.[key] ?? true} disabled={!canManage || !settings.data || save.isPending} onCheckedChange={(value) => change({ [key]: value })} aria-label={label} />
    </label>
  );

  return (
    <section className="space-y-3 rounded-card border border-border bg-surface p-4">
      <div className="space-y-1">
        <h2 className="type-body font-semibold text-fg">{t("devices.title")}</h2>
        <p className="type-body-sm text-fg-secondary">{t("devices.hint")}</p>
      </div>
      {settings.isPending ? (
        <Skeleton className="h-28 w-full" />
      ) : settings.isError ? (
        <QueryErrorState error={settings.error} onRetry={() => void settings.refetch()} />
      ) : (
        <div className="grid gap-2 md:grid-cols-2">
          {row("allow_add_from_kds", t("devices.kds"), t("devices.kdsHint"))}
          {row("allow_add_from_pos", t("devices.pos"), t("devices.posHint"))}
        </div>
      )}
    </section>
  );
}

/*
 * Printing from the devices: each POS / kitchen
 * screen keeps its own printer and paper.
 */
function DevicesExplainer() {
  const { t: tSettings } = useTranslation("restaurant/settings");

  return (
    <section className="space-y-3 rounded-card border border-border bg-surface p-4">
      <h2 className="flex items-center gap-2 type-body font-semibold text-fg">
        <MonitorSmartphone aria-hidden="true" className="size-5 text-brand-primary" />
        {tSettings("printers.devicesTitle")}
      </h2>
      <ol className="list-decimal space-y-1 ps-5 type-body-sm text-fg-secondary">
        <li>{tSettings("printers.devicesStep1")}</li>
        <li>{tSettings("printers.devicesStep2")}</li>
        <li>{tSettings("printers.devicesStep3")}</li>
      </ol>
      <div className="flex flex-wrap gap-2">
        <a href="/apps/pos/" target="_blank" rel="noreferrer" className={buttonVariants({ size: "sm", variant: "outline" })}>
          <ExternalLink aria-hidden="true" className="size-4" />
          {tSettings("printers.openPos")}
        </a>
        <a href="/apps/kds/" target="_blank" rel="noreferrer" className={buttonVariants({ size: "sm", variant: "outline" })}>
          <ExternalLink aria-hidden="true" className="size-4" />
          {tSettings("printers.openKds")}
        </a>
      </div>
    </section>
  );
}
