import {
  useRef,
  useState,
} from "react";

import {
  Copy,
  Pencil,
  Plus,
  Printer,
  QrCode as QrIcon,
  Sparkles,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  QueryErrorState,
  useErrorToast,
} from "@onsetway/app-kit";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  mediaUrl,
  printMenu,
  QrCode,
} from "@onsetway/menu-renderer";

import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  FormField,
  IconButton,
  Input,
  PageHeader,
  Select,
  Skeleton,
  Switch,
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
  apiMediaBase,
} from "../../lib/media-base";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  useRestaurantProfile,
} from "../organization/restaurant/restaurant.queries";

import {
  useMenuBranding,
} from "../settings/menu-branding/menu-branding.queries";

import {
  Section as Card,
} from "../menu/menu-ui";

import {
  useMenuLanguages,
} from "../menu/use-menu-languages";

import {
  DIN,
  holdStart,
  tableProblems,
  tableQrUrl,
  useFloor,
  useGenerateAll,
  useSaveSection,
  useSaveTable,
  useSheet,
  usePageBranch,
  useTableToken,
  type DiningTable,
  type Section,
  type SheetRow,
  type TokenAction,
} from "./dining-common";

const STATUS_TONE = { available: "success", occupied: "warning", cleaning: "info", blocked: "neutral" } as const;

function SectionSheet({
  branchId,
  section,
  onOpenChange,
}: {
  branchId: string;
  section: Section | null;
  onOpenChange: () => void;
}) {
  const { t } = useTranslation("restaurant/dining");
  const showError = useErrorToast();
  const save = useSaveSection();
  const [name, setName] = useState(section?.name ?? "");
  const [active, setActive] = useState(section?.is_active ?? true);

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={section ? t("sections.edit") : t("sections.add")}
      submitLabel={t("common.save")}
      submitDisabled={!name.trim()}
      isSubmitting={save.isPending}
      isDirty={name !== (section?.name ?? "")}
      size="sm"
      onSubmit={async () => {
        try {
          await save.mutateAsync({ id: section?.id, body: section ? { name: name.trim(), is_active: active } : { branch_id: branchId, name: name.trim() } });
          toast.success(t("sections.saved"));
          onOpenChange();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="section-name" label={t("sections.name")} required>
        <Input id="section-name" maxLength={100} value={name} onChange={(event) => setName(event.target.value)} />
      </FormField>
      {section && (
        <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3 type-body-sm text-fg">
          {t("sections.active")}
          <Switch checked={active} onCheckedChange={setActive} />
        </label>
      )}
    </FormSheet>
  );
}

function TableSheet({
  sections,
  sectionId,
  table,
  onOpenChange,
}: {
  sections: Section[];
  sectionId: string;
  table: DiningTable | null;
  onOpenChange: () => void;
}) {
  const { t } = useTranslation("restaurant/dining");
  const showError = useErrorToast();
  const save = useSaveTable();
  const [code, setCode] = useState(table?.code ?? "");
  const [seats, setSeats] = useState(String(table?.seats ?? 4));
  const [section, setSection] = useState(table?.section_id ?? sectionId);
  const [active, setActive] = useState(table?.is_active ?? true);
  const [tried, setTried] = useState(false);
  const problems = tableProblems({ code, seats, sectionId: section });
  const shown = (key: keyof typeof problems) => (tried && problems[key] ? t(problems[key]) : undefined);

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={table ? t("tables.edit", { code: table.code }) : t("tables.add")}
      submitLabel={t("common.save")}
      isSubmitting={save.isPending}
      isDirty
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          await save.mutateAsync({ id: table?.id, body: { section_id: section, code: code.trim(), seats: Number(seats), ...(table ? { is_active: active } : {}) } });
          toast.success(t("tables.saved"));
          onOpenChange();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="table-code" label={t("tables.code")} description={t("tables.codeHint")} required error={shown("code")}>
        <Input id="table-code" maxLength={20} value={code} onChange={(event) => setCode(event.target.value)} />
      </FormField>
      <FormField id="table-seats" label={t("tables.seats")} required error={shown("seats")}>
        <Input id="table-seats" inputMode="numeric" dir="ltr" value={seats} onChange={(event) => setSeats(event.target.value.replace(/\D/g, ""))} />
      </FormField>
      <FormField id="table-section" label={t("sections.name")} required error={shown("section")}>
        <Select aria-label={t("sections.name")} dir={i18n.dir()} value={section} onValueChange={setSection} options={sections.map((row) => ({ value: row.id, label: row.name }))} />
      </FormField>
      {table && (
        <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3 type-body-sm text-fg">
          {t("tables.active")}
          <Switch checked={active} onCheckedChange={setActive} />
        </label>
      )}
    </FormSheet>
  );
}

/*
 * One table's QR: show it, copy its link, make
 * a new one (the printed one stops working),
 * or switch the printed one off and on.
 */
function QrSheet({
  table,
  row,
  canManage,
  onOpenChange,
}: {
  table: DiningTable;
  row: SheetRow | undefined;
  canManage: boolean;
  onOpenChange: () => void;
}) {
  const { t } = useTranslation("restaurant/dining");
  const showError = useErrorToast();
  const token = useTableToken();
  const [confirm, setConfirm] = useState(false);
  const url = row ? tableQrUrl(row) : null;
  const bound = row?.bound !== false;

  const run = (action: TokenAction) =>
    void token
      .mutateAsync({ tableId: table.id, action })
      .then(() => toast.success(t(`qr.done.${action}`)))
      .catch(showError);

  return (
    <>
      <FormSheet
        open
        onOpenChange={onOpenChange}
        title={t("qr.title", { code: table.code })}
        description={t("qr.hint")}
        submitLabel={t("common.close")}
        isSubmitting={false}
        isDirty={false}
        size="sm"
        onSubmit={async () => onOpenChange()}
      >
        {url ? (
          <div className="space-y-4">
            <div className={`mx-auto w-56 rounded-card border border-border bg-white p-3 ${bound ? "" : "opacity-40"}`}>
              <QrCode value={url} label={t("qr.alt", { code: table.code })} className="w-full" />
            </div>
            {!bound && <p className="text-center type-body-sm font-semibold text-warning">{t("qr.off")}</p>}
            <div className="flex items-center gap-2 rounded-control border border-border p-2">
              <bdi dir="ltr" className="min-w-0 flex-1 truncate type-caption text-fg-secondary">{url}</bdi>
              <IconButton
                variant="ghost"
                aria-label={t("qr.copy")}
                icon={<Copy />}
                onClick={() => {
                  void navigator.clipboard?.writeText(url).then(() => toast.success(t("qr.copied")));
                }}
              />
            </div>
            {canManage && (
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" disabled={token.isPending} onClick={() => run(bound ? "unbind" : "bind")}>
                  {t(bound ? "qr.turnOff" : "qr.turnOn")}
                </Button>
                <Button variant="destructive-outline" size="sm" disabled={token.isPending} onClick={() => setConfirm(true)}>
                  {t("qr.regenerate")}
                </Button>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3 text-center">
            <p className="type-body-sm text-fg-secondary">{t("qr.none")}</p>
            {canManage && (
              <Button disabled={token.isPending} onClick={() => run("create")}>
                {t("qr.create")}
              </Button>
            )}
          </div>
        )}
      </FormSheet>

      {confirm && (
        <ConfirmDialog
          open
          onOpenChange={() => setConfirm(false)}
          title={t("qr.regenerateTitle", { code: table.code })}
          description={t("qr.regenerateHint")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("qr.regenerate")}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await token.mutateAsync({ tableId: table.id, action: "regenerate" });
            toast.success(t("qr.done.regenerate"));
          }}
          onConfirmError={showError}
        />
      )}
    </>
  );
}

/*
 * The cards to print: six on an A4 page, each
 * with the logo, the table and its QR, and a
 * line in each menu language.
 */
function PrintSheet({
  rows,
}: {
  rows: SheetRow[];
}) {
  const languages = useMenuLanguages();
  const branding = useMenuBranding();
  const restaurant = useRestaurantProfile();
  const design = branding.data?.published?.branding;
  const logo = mediaUrl(design?.logoUrl, apiMediaBase());
  const primary = design?.colors.primary ?? "#111111";
  const lines = languages.map((code) => i18n.getFixedT(code, "restaurant/dining")("print.scan"));
  const printable = rows.filter((row) => tableQrUrl(row) && row.bound !== false);
  const pages = Array.from({ length: Math.ceil(printable.length / 6) }, (_, index) => printable.slice(index * 6, index * 6 + 6));

  return (
    <div className="mr-print-root" aria-hidden="true">
      {pages.map((page, index) => (
        <div
          key={index}
          className="mr-print-page"
          style={{ width: "210mm", height: "297mm", padding: "10mm", display: "grid", gridTemplateColumns: "1fr 1fr", gridTemplateRows: "repeat(3, 1fr)", gap: "6mm", boxSizing: "border-box", background: "#fff" }}
        >
          {page.map((row) => (
            <div key={row.table_id} style={{ border: `2px solid ${primary}`, borderRadius: "6mm", padding: "5mm", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between", color: "#111", fontFamily: "system-ui, sans-serif", textAlign: "center" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "3mm", minHeight: "12mm" }}>
                {logo && <img src={logo} alt="" style={{ height: "12mm", width: "auto", objectFit: "contain" }} />}
                <strong style={{ fontSize: "13pt" }}>{restaurant.data?.name}</strong>
              </div>
              <QrCode value={tableQrUrl(row) ?? ""} label={row.code} className="h-[45mm] w-[45mm]" />
              <div>
                <div style={{ fontSize: "20pt", fontWeight: 800, color: primary }}>{row.code}</div>
                {lines.map((line, at) => (
                  <div key={at} style={{ fontSize: "9pt" }}>{line}</div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/*
 * ==========================================
 * TABLES AND QR — /dining/tables
 * ==========================================
 *
 * Sections and tables of a branch, and a QR on
 * every table: guests scan it to call the
 * waiter or order from the menu.
 */
export function TablesPage() {
  const { t } = useTranslation("restaurant/dining");
  const showError = useErrorToast();
  const { branches } = useBranchContext();
  const [branchId, setBranchId] = usePageBranch();
  const canManage = useCan(DIN.tableManage);
  const canQr = useCan(DIN.qrManage);
  const floor = useFloor(branchId);
  const sheet = useSheet(branchId, canQr);
  const generate = useGenerateAll();
  const printRef = useRef<HTMLDivElement>(null);
  const [sectionSheet, setSectionSheet] = useState<Section | "new" | null>(null);
  const [tableSheet, setTableSheet] = useState<{ sectionId: string; table: DiningTable | null } | null>(null);
  const [qrFor, setQrFor] = useState<DiningTable | null>(null);
  const sections = floor.data?.sections ?? [];
  const rows = sheet.data ?? [];
  const missing = sections.flatMap((section) => section.tables).filter((table) => table.is_active && !rows.find((row) => row.table_id === table.id)?.token).length;

  const qrState = (table: DiningTable) => {
    const row = rows.find((other) => other.table_id === table.id);

    if (!row?.token) return <Badge variant="neutral">{t("qr.states.none")}</Badge>;

    return row.bound === false ? <Badge variant="warning">{t("qr.states.off")}</Badge> : <Badge variant="success">{t("qr.states.on")}</Badge>;
  };

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("tables.title")}
        description={t("tables.description")}
        actions={
          <div className="flex flex-wrap gap-2">
            {canManage && (
              <Button variant="outline" onClick={() => setSectionSheet("new")}>
                <Plus aria-hidden="true" className="size-4" />
                {t("sections.add")}
              </Button>
            )}
            {canQr && missing > 0 && (
              <Button
                variant="outline"
                disabled={generate.isPending}
                onClick={() => {
                  void generate
                    .mutateAsync(branchId)
                    .then(() => toast.success(t("qr.generated")))
                    .catch(showError);
                }}
              >
                <Sparkles aria-hidden="true" className="size-4" />
                {t("qr.generateAll", { count: missing })}
              </Button>
            )}
            {canQr && (
              <Button
                disabled={!rows.some((row) => row.token)}
                onClick={() => {
                  void printMenu(printRef.current, { pageSize: "a4" });
                }}
              >
                <Printer aria-hidden="true" className="size-4" />
                {t("qr.print")}
              </Button>
            )}
          </div>
        }
      />

      <div className="max-w-xs">
        <Select aria-label={t("common.branch")} dir={i18n.dir()} value={branchId} onValueChange={setBranchId} options={branches.map((branch) => ({ value: branch.id, label: branch.name }))} />
      </div>

      {floor.isPending ? (
        <Skeleton className="h-64 w-full" />
      ) : floor.isError ? (
        <QueryErrorState
          error={floor.error}
          onRetry={() => {
            void floor.refetch();
          }}
        />
      ) : sections.length === 0 ? (
        <div className="rounded-card border border-border bg-surface py-10">
          <EmptyState icon={<QrIcon aria-hidden="true" className="size-6" />} title={t("tables.empty")} description={t("tables.emptyHint")} />
        </div>
      ) : (
        sections.map((section) => (
          <Card
            key={section.id}
            title={section.is_active ? section.name : t("sections.inactiveName", { name: section.name })}
            aside={
              canManage ? (
                <span className="flex gap-1">
                  <IconButton variant="ghost" aria-label={t("sections.editNamed", { name: section.name })} icon={<Pencil />} onClick={() => setSectionSheet(section)} />
                  <Button size="sm" variant="outline" onClick={() => setTableSheet({ sectionId: section.id, table: null })}>
                    <Plus aria-hidden="true" className="size-4" />
                    {t("tables.add")}
                  </Button>
                </span>
              ) : undefined
            }
          >
            {section.tables.length === 0 ? (
              <p className="type-body-sm text-fg-secondary">{t("tables.none")}</p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("tables.code")}</TableHead>
                      <TableHead>{t("tables.seats")}</TableHead>
                      <TableHead>{t("tables.status")}</TableHead>
                      <TableHead>{t("qr.column")}</TableHead>
                      <TableHead>{t("common.actions")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {section.tables.map((table) => (
                      <TableRow key={table.id}>
                        <TableCell>
                          <bdi className="font-semibold text-fg">{table.code}</bdi>
                          {!table.is_active && <Badge variant="neutral" className="ms-2">{t("tables.inactive")}</Badge>}
                        </TableCell>
                        <TableCell>{table.seats}</TableCell>
                        <TableCell>
                          <Badge variant={STATUS_TONE[table.status]}>{t(`tables.statuses.${table.status}`)}</Badge>
                          {table.order && <span className="ms-2 type-caption text-fg-secondary">{t("tables.order", { no: table.order.daily_no })}</span>}
                          {!table.order && holdStart(table.reservation_hold) !== null && (
                            <span className="ms-2 type-caption text-warning">
                              {holdStart(table.reservation_hold) ? t("tables.bookedFrom", { time: formatDateTime(holdStart(table.reservation_hold) ?? "", i18n.resolvedLanguage ?? "en", { timeStyle: "short" }) }) : t("tables.booked")}
                            </span>
                          )}
                        </TableCell>
                        <TableCell>{canQr ? qrState(table) : "—"}</TableCell>
                        <TableCell>
                          <span className="flex gap-1">
                            {canQr && <IconButton variant="ghost" aria-label={t("qr.open", { code: table.code })} icon={<QrIcon />} onClick={() => setQrFor(table)} />}
                            {canManage && <IconButton variant="ghost" aria-label={t("tables.edit", { code: table.code })} icon={<Pencil />} onClick={() => setTableSheet({ sectionId: section.id, table })} />}
                          </span>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </Card>
        ))
      )}

      <div ref={printRef} className="pointer-events-none fixed -start-[10000px] top-0" aria-hidden="true">
        {canQr && <PrintSheet rows={rows} />}
      </div>

      {sectionSheet && <SectionSheet branchId={branchId} section={sectionSheet === "new" ? null : sectionSheet} onOpenChange={() => setSectionSheet(null)} />}
      {tableSheet && <TableSheet sections={sections} sectionId={tableSheet.sectionId} table={tableSheet.table} onOpenChange={() => setTableSheet(null)} />}
      {qrFor && <QrSheet table={qrFor} row={rows.find((row) => row.table_id === qrFor.id)} canManage={canQr} onOpenChange={() => setQrFor(null)} />}
    </section>
  );
}
