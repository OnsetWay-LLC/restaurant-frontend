import {
  useState,
} from "react";

import {
  CloudOff,
  Lock,
  MonitorSmartphone,
  Plus,
  Printer,
  RefreshCw,
  Trash2,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  PrinterSetupWizard,
  usePrinterDeviceSettings,
} from "@onsetway/self-service";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  ConfirmDialog,
  DescriptionItem,
  DescriptionList,
  DevicePrinterCard,
  EmptyState,
  InfoBanner,
  PRINTER_CONNECTIONS,
  DEVICE_PAPER_SIZES,
  testPageHtml,
  type DevicePaper,
  type DevicePrinterCardLabels,
  type DevicePrinterSettings,
} from "@onsetway/ui";

import {
  countByStatus,
} from "./offline/outbox";

import {
  discardItem,
  replay,
  retryItem,
  useSync,
} from "./offline/sync-store";

import {
  usePos,
} from "./pos-context";

import {
  printHtml,
} from "./print";

import {
  POS_PRINTER_KEY,
} from "./printer-settings";

import {
  forgetDevice,
  lockOperator,
  usePosDevice,
} from "./terminal-store";

/*
 * ==========================================
 * DEVICE & SYNC
 * ==========================================
 *
 * This terminal, who is signed in, and the
 * offline queue: what is waiting and what the
 * server refused ("needs attention").
 */
export function DeviceView() {
  const { t } = useTranslation("pos/pos");
  const pos = usePos();
  const device = usePosDevice();
  const [forgetting, setForgetting] = useState(false);
  const [addingPrinter, setAddingPrinter] = useState(false);

  /*
   * "Add printer": the same setup wizard as the
   * admin app (cashier receipts, this terminal
   * ticked), in place of this page.
   */
  if (addingPrinter) {
    return (
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col p-4">
        <PrinterSetupWizard
          compact
          branchId={pos.branchId}
          purpose="customer_receipts"
          preset={{ terminalIds: [pos.terminal.id] }}
          draftKey="onsetway:pos:printer-setup"
          onDone={() => setAddingPrinter(false)}
          onCancel={() => setAddingPrinter(false)}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-5 p-4">
      <h1 className="type-page-title text-fg">{t("device.title")}</h1>

      <DescriptionList icon={<MonitorSmartphone className="size-5" />} title={t("device.thisDevice")} columns={2}>
        <DescriptionItem label={t("device.terminal")} value={pos.terminal.name} />
        <DescriptionItem label={t("device.operator")} value={pos.operator.fullName} />
        <DescriptionItem label={t("device.mode")} value={pos.operator.mode === "pin" ? t("device.modePin") : t("device.modeAccount")} />
        <DescriptionItem label={t("device.registered")} value={device.deviceToken ? t("device.yes") : t("device.no")} />
      </DescriptionList>

      <div className="flex flex-wrap gap-2">
        <Button variant="outline" className="rounded-xl" onClick={lockOperator}>
          <Lock aria-hidden="true" className="size-4" />
          {t("nav.lock")}
        </Button>
        {device.deviceToken && (
          <Button variant="ghost" className="rounded-xl text-danger" onClick={() => setForgetting(true)}>
            {t("device.forget")}
          </Button>
        )}
      </div>

      <PrinterCard />

      <BranchPrinters branchId={pos.branchId} onAdd={() => setAddingPrinter(true)} />

      <SyncPanel />

      <ConfirmDialog
        open={forgetting}
        onOpenChange={setForgetting}
        title={t("device.forget")}
        description={t("device.forgetHint")}
        cancelLabel={t("common.cancel")}
        confirmLabel={t("device.forget")}
        confirmVariant="destructive"
        onConfirm={() => {
          forgetDevice();
          setForgetting(false);
        }}
      />
    </div>
  );
}

/*
 * The branch's printers (server side): "Add
 * printer" shows only for staff who manage
 * printers, and only while the owner allows the
 * cashier to add printers (Settings → Printers →
 * adding from devices).
 */
function BranchPrinters({ branchId, onAdd }: { branchId: string; onAdd: () => void }) {
  const { t } = useTranslation("pos/pos");
  const canManage = useCan("kds.printer.manage");
  const settings = usePrinterDeviceSettings(branchId);

  if (!canManage || settings.data?.allow_add_from_pos === false || settings.isPending) return null;

  return (
    <section className="flex flex-wrap items-center gap-3 rounded-card border border-border bg-surface p-4">
      <Printer aria-hidden="true" className="size-5 text-fg-secondary" />
      <div className="min-w-0 flex-1">
        <h2 className="type-section-title text-fg">{t("device.branchPrinters")}</h2>
        <p className="type-body-sm text-fg-secondary">{t("device.branchPrintersHint")}</p>
      </div>
      <Button className="rounded-xl" onClick={onAdd}>
        <Plus aria-hidden="true" className="size-4" />
        {t("device.addPrinter")}
      </Button>
    </section>
  );
}

/*
 * This device's printer and paper (kept on the
 * device). Receipts, invoices and the Z report
 * use them.
 */
function PrinterCard() {
  const { t } = useTranslation("pos/pos");
  const pos = usePos();
  const dir = i18n.dir(i18n.language) === "rtl" ? "rtl" : "ltr";
  const labels: DevicePrinterCardLabels = {
    title: t("printer.title"),
    hint: t("printer.hint"),
    connection: t("printer.connection"),
    connections: Object.fromEntries(PRINTER_CONNECTIONS.map((value) => [value, { title: t(`printer.connections.${value}`), description: t(`printer.connections.${value}Hint`) }])) as DevicePrinterCardLabels["connections"],
    unsupported: t("printer.unsupported"),
    unsupportedNotice: t("printer.unsupportedNotice"),
    directNotice: t("printer.directNotice"),
    networkNotice: t("printer.networkNotice"),
    host: t("printer.host"),
    hostHint: t("printer.hostHint"),
    hostError: t("printer.hostError"),
    port: t("printer.port"),
    portError: t("printer.portError"),
    paper: t("printer.paper"),
    papers: Object.fromEntries(DEVICE_PAPER_SIZES.map((value) => [value, t(`printer.papers.${value}`)])) as Record<DevicePaper, string>,
    paperHint: (paper) => t(`printer.paperHints.${paper}`),
    copies: t("printer.copies"),
    fewer: t("printer.fewer"),
    more: t("printer.more"),
    autoPrint: t("printer.autoPrint"),
    autoPrintHint: t("printer.autoPrintHint"),
    test: t("printer.test"),
    storedHere: t("printer.storedHere"),
  };
  const testPrint = (settings: DevicePrinterSettings) =>
    printHtml(
      testPageHtml({
        title: t("printer.testTitle"),
        lines: [t("printer.testDevice", { name: pos.terminal.name }), t("printer.testPaper", { paper: t(`printer.papers.${settings.paper}`) }), t("printer.testCopies", { count: settings.copies }), new Date().toLocaleString(i18n.language)],
        language: i18n.language,
        dir,
      }),
    );

  return <DevicePrinterCard storageKey={POS_PRINTER_KEY} labels={labels} dir={dir} onTestPrint={testPrint} />;
}

function SyncPanel() {
  const { t } = useTranslation("pos/pos");
  const sync = useSync();
  const pending = sync.queue.filter((row) => row.status === "pending");
  const attention = sync.queue.filter((row) => row.status !== "pending");
  const label = (row: (typeof sync.queue)[number]) => {
    const values = { ...(row.label.values ?? {}) };

    if (typeof values.method === "string") {
      values.method = t(`method.${values.method}`);
    }

    return t(row.label.key, values);
  };

  return (
    <section className="space-y-4 rounded-2xl border border-border bg-surface p-4 shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="me-auto flex items-center gap-2 type-section-title text-fg">
          <CloudOff aria-hidden="true" className="size-5" />
          {t("sync.title")}
        </h2>
        <Badge variant={sync.online ? "success" : "warning"}>{sync.online ? t("sync.online") : t("sync.offline")}</Badge>
        <Button size="sm" variant="outline" disabled={!sync.online || sync.syncing || !pending.length} isLoading={sync.syncing} onClick={() => void replay()}>
          <RefreshCw aria-hidden="true" className="size-4" />
          {t("sync.now")}
        </Button>
      </div>

      {pending.length === 0 && attention.length === 0 ? (
        <EmptyState title={t("sync.empty")} description={t("sync.emptyHint")} />
      ) : (
        <>
          {pending.length > 0 && (
            <div className="space-y-2">
              <h3 className="type-label text-fg">{t("sync.pending", { count: countByStatus(sync.queue, "pending") })}</h3>
              <ul className="space-y-1">
                {pending.map((row) => (
                  <li key={row.id} className="flex items-center justify-between gap-2 rounded-xl bg-surface-muted px-3 py-2 type-body-sm text-fg">
                    <span>{label(row)}</span>
                    <bdi className="type-caption text-fg-secondary">{new Date(row.createdAt).toLocaleTimeString(i18n.language)}</bdi>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {attention.length > 0 && (
            <div className="space-y-2">
              <InfoBanner tone="danger" title={t("sync.attention", { count: attention.length })} description={t("sync.attentionHint")} />
              <ul className="space-y-2">
                {attention.map((row) => (
                  <li key={row.id} className="space-y-2 rounded-xl border border-danger/30 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="type-body-sm font-semibold text-fg">{label(row)}</span>
                      <Badge variant={row.status === "failed" ? "danger" : "neutral"}>{t(`sync.status.${row.status}`)}</Badge>
                    </div>
                    {row.error && <p className="type-body-sm text-fg-secondary">{row.error}</p>}
                    {row.status === "failed" && (
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" onClick={() => retryItem(row.id)}>
                          <RefreshCw aria-hidden="true" className="size-4" />
                          {t("sync.retry")}
                        </Button>
                        <Button size="sm" variant="ghost" className="text-danger" onClick={() => discardItem(row.id)}>
                          <Trash2 aria-hidden="true" className="size-4" />
                          {t("sync.discard")}
                        </Button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </section>
  );
}
