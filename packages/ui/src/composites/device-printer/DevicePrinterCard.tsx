import type {
  ReactNode,
} from "react";

import {
  Bluetooth,
  Network,
  Printer,
  Usb,
} from "lucide-react";

import {
  Badge,
} from "../../components/badge";

import {
  Button,
} from "../../components/button";

import {
  InfoBanner,
} from "../../components/info-banner";

import {
  Input,
} from "../../components/input";

import {
  SegmentedControl,
} from "../../components/segmented-control";

import {
  SelectableCardGroup,
} from "../../components/selectable-card";

import {
  Stepper,
} from "../../components/stepper";

import {
  Switch,
} from "../../components/switch";

import {
  FormField,
} from "../form-field";

import {
  PRINTER_CONNECTIONS,
  MAX_PRINT_COPIES,
  DEVICE_PAPER_SIZES,
  directSupport,
  networkProblem,
  type PrinterConnection,
  type DevicePrinterSettings,
  type DevicePaper,
} from "./device-printer";

import {
  useDevicePrinter,
} from "./device-printer-store";

/*
 * ==========================================
 * DEVICE PRINTER — CARD
 * ==========================================
 */
export interface DevicePrinterCardLabels {
  title: string;
  hint: string;
  connection: string;
  connections: Record<PrinterConnection, { title: string; description: string }>;
  unsupported: string;
  unsupportedNotice: string;
  directNotice: string;
  networkNotice: string;
  host: string;
  hostHint: string;
  hostError: string;
  port: string;
  portError: string;
  paper: string;
  papers: Record<DevicePaper, string>;
  paperHint: (paper: DevicePaper) => string;
  copies: string;
  fewer: string;
  more: string;
  autoPrint?: string;
  autoPrintHint?: string;
  test: string;
  storedHere: string;
}

const ICONS: Record<PrinterConnection, ReactNode> = {
  system: <Printer aria-hidden="true" className="size-4" />,
  network: <Network aria-hidden="true" className="size-4" />,
  bluetooth: <Bluetooth aria-hidden="true" className="size-4" />,
  usb: <Usb aria-hidden="true" className="size-4" />,
};

export interface DevicePrinterCardProps {
  storageKey: string;
  labels: DevicePrinterCardLabels;
  onTestPrint: (settings: DevicePrinterSettings) => void;
  dir?: "ltr" | "rtl";
  className?: string;
}

export function DevicePrinterCard({ storageKey, labels, onTestPrint, dir, className }: DevicePrinterCardProps) {
  const [settings, update] = useDevicePrinter(storageKey);
  const supported = directSupport(settings.connection);
  const problem = settings.connection === "network" ? networkProblem(settings) : null;

  return (
    <section className={`space-y-4 rounded-2xl border border-border bg-surface p-4 shadow-sm dark:shadow-none ${className ?? ""}`}>
      <div className="space-y-1">
        <h2 className="flex items-center gap-2 type-section-title text-fg">
          <Printer aria-hidden="true" className="size-5" />
          {labels.title}
        </h2>
        <p className="type-body-sm text-fg-secondary">{labels.hint}</p>
      </div>

      <div className="space-y-2">
        <p className="type-label text-fg">{labels.connection}</p>
        <SelectableCardGroup
          aria-label={labels.connection}
          dir={dir}
          value={settings.connection}
          onValueChange={(value) => update({ connection: value as PrinterConnection })}
          className="sm:grid-cols-2"
          options={PRINTER_CONNECTIONS.map((value) => ({
            value,
            title: (
              <span className="inline-flex items-center gap-2">
                {ICONS[value]}
                {labels.connections[value].title}
              </span>
            ),
            description: labels.connections[value].description,
            meta: directSupport(value) ? undefined : <Badge variant="warning">{labels.unsupported}</Badge>,
          }))}
        />
      </div>

      {settings.connection === "network" && (
        <>
          <div className="grid gap-3 sm:grid-cols-[1fr_8rem]">
            <FormField id={`${storageKey}-host`} label={labels.host} description={labels.hostHint} error={problem === "host" && settings.host ? labels.hostError : undefined}>
              <Input dir="ltr" inputMode="url" maxLength={120} placeholder="192.168.1.50" value={settings.host} onChange={(event) => update({ host: event.target.value.trim() })} />
            </FormField>
            <FormField id={`${storageKey}-port`} label={labels.port} error={problem === "port" ? labels.portError : undefined}>
              <Input dir="ltr" inputMode="numeric" maxLength={5} value={settings.port} onChange={(event) => update({ port: event.target.value.replace(/\D/g, "") })} />
            </FormField>
          </div>
          <InfoBanner tone="info" title={labels.networkNotice} />
        </>
      )}

      {(settings.connection === "bluetooth" || settings.connection === "usb") && <InfoBanner tone={supported ? "info" : "warning"} title={supported ? labels.directNotice : labels.unsupportedNotice} />}

      <div className="space-y-2">
        <p className="type-label text-fg">{labels.paper}</p>
        <SegmentedControl aria-label={labels.paper} dir={dir} value={settings.paper} onValueChange={(value) => update({ paper: value as DevicePaper })} options={DEVICE_PAPER_SIZES.map((value) => ({ value, label: labels.papers[value] }))} />
        <p className="type-caption text-fg-secondary">{labels.paperHint(settings.paper)}</p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-surface-muted p-3">
        <span className="type-body-sm font-semibold text-fg">{labels.copies}</span>
        <Stepper aria-label={labels.copies} value={settings.copies} min={1} max={MAX_PRINT_COPIES} decreaseLabel={labels.fewer} increaseLabel={labels.more} onValueChange={(copies) => update({ copies })} />
      </div>

      {labels.autoPrint && (
        <label className="flex items-center justify-between gap-3 rounded-xl bg-surface-muted p-3">
          <span>
            <span className="block type-body-sm font-semibold text-fg">{labels.autoPrint}</span>
            {labels.autoPrintHint && <span className="block type-caption text-fg-secondary">{labels.autoPrintHint}</span>}
          </span>
          <Switch checked={settings.autoPrint} onCheckedChange={(autoPrint) => update({ autoPrint })} aria-label={labels.autoPrint} />
        </label>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="type-caption text-fg-secondary">{labels.storedHere}</p>
        <Button variant="outline" className="rounded-xl" onClick={() => onTestPrint(settings)}>
          <Printer aria-hidden="true" className="size-4" />
          {labels.test}
        </Button>
      </div>
    </section>
  );
}
