import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  History,
  RefreshCw,
} from "lucide-react";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  EmptyState,
  FormField,
  InfoBanner,
  Input,
  Spinner,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@onsetway/ui";

import {
  errorMessage,
} from "./errors";

import {
  listArchive,
  quantityText,
  type ArchiveRow,
  type Station,
} from "./kds-api";
import {
  tableLabel,
} from "./table-label";

const EVENT_TONE: Record<string, "success" | "info" | "danger" | "neutral"> = {
  ready: "success",
  served: "info",
  voided: "danger",
  void: "danger",
  auto_archived: "neutral",
};

function today(): string {
  const date = new Date();
  const two = (value: number) => String(value).padStart(2, "0");

  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

/*
 * ==========================================
 * KITCHEN ARCHIVE (POS gaps appendix §5)
 * ==========================================
 *
 * What the kitchen finished: a snapshot each
 * time a line turned ready, was served or was
 * voided, plus old lines archived by the night
 * job. Filtered by date; when one station is
 * chosen, only its lines.
 */
export function KitchenArchive({
  branchId,
  stationId,
  stations,
}: {
  branchId: string;
  stationId: string;
  stations: readonly Station[];
}) {
  const { t } = useTranslation("kds/kds");
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [result, setResult] = useState<{ key: string; rows: ArchiveRow[] } | null>(null);
  const [failure, setFailure] = useState<{ key: string; message: string } | null>(null);
  const [reload, setReload] = useState(0);
  const key = `${branchId}|${from}|${to}|${reload}`;
  const badRange = Boolean(from && to && from > to);

  useEffect(() => {
    if (!branchId || badRange) return;

    let stop = false;

    listArchive(branchId, from, to)
      .then((rows) => !stop && setResult({ key, rows }))
      .catch((error: unknown) => !stop && setFailure({ key, message: errorMessage(error, "errors.load") }));

    return () => {
      stop = true;
    };
  }, [branchId, from, to, key, badRange]);

  const names = useMemo(() => new Map(stations.map((station) => [station.id, station.name])), [stations]);
  const loaded = result?.key === key ? result.rows : null;
  const error = failure?.key === key ? failure.message : null;

  const rows = useMemo(
    () => (loaded ?? []).filter((row) => !stationId || row.station_id === stationId).sort((a, b) => (b.at ?? "").localeCompare(a.at ?? "")),
    [loaded, stationId],
  );

  const eventLabel = (row: ArchiveRow) => {
    const name = row.event ?? row.kitchen_status ?? "";

    return name && i18n.exists(`kds/kds:archive.events.${name}`) ? t(`archive.events.${name}`) : t("archive.events.other");
  };

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3 rounded-card border border-border bg-surface p-4">
        <FormField id="kds-archive-from" label={t("archive.from")}>
          <Input id="kds-archive-from" type="date" value={from} max={to || undefined} onChange={(event) => setFrom(event.target.value)} />
        </FormField>
        <FormField id="kds-archive-to" label={t("archive.to")}>
          <Input id="kds-archive-to" type="date" value={to} min={from || undefined} onChange={(event) => setTo(event.target.value)} />
        </FormField>
        <Button variant="outline" onClick={() => setReload((value) => value + 1)}>
          <RefreshCw aria-hidden="true" className="size-4" />
          {t("refresh")}
        </Button>
      </div>

      {badRange && <InfoBanner tone="warning" title={t("archive.badRange")} />}
      {error && <InfoBanner tone="danger" title={error} />}

      {!badRange && !error && loaded === null ? (
        <div className="flex justify-center py-16">
          <Spinner label={t("loading")} />
        </div>
      ) : !badRange && !error && rows.length === 0 ? (
        <div className="rounded-card border border-border bg-surface py-12">
          <EmptyState icon={<History aria-hidden="true" className="size-6" />} title={t("archive.empty")} description={t("archive.emptyHint")} />
        </div>
      ) : (
        rows.length > 0 && (
          <div className="overflow-x-auto rounded-card border border-border bg-surface">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("archive.time")}</TableHead>
                  <TableHead>{t("archive.order")}</TableHead>
                  <TableHead>{t("archive.item")}</TableHead>
                  <TableHead>{t("archive.event")}</TableHead>
                  {!stationId && <TableHead>{t("archive.station")}</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row, index) => (
                  <TableRow key={row.id ?? `${row.line_id ?? "line"}-${row.event ?? ""}-${row.at ?? ""}-${index}`}>
                    <TableCell className="whitespace-nowrap type-body tabular-nums">{row.at ? formatDateTime(row.at, i18n.language) : "—"}</TableCell>
                    <TableCell className="type-body">
                      <bdi className="font-semibold">#{row.daily_no ?? "—"}</bdi>
                      {row.table_code && <span className="ms-2 text-fg-secondary">{tableLabel(row.table_code, t)}</span>}
                    </TableCell>
                    <TableCell className="type-body">
                      <bdi>{`${quantityText(row.quantity)} × ${row.name ?? t("archive.unknownItem")}`}</bdi>
                    </TableCell>
                    <TableCell>
                      <Badge variant={EVENT_TONE[row.event ?? row.kitchen_status ?? ""] ?? "neutral"}>{eventLabel(row)}</Badge>
                    </TableCell>
                    {!stationId && <TableCell className="type-body-sm text-fg-secondary">{row.station_id ? (names.get(row.station_id) ?? "—") : t("noStation")}</TableCell>}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )
      )}
    </div>
  );
}
