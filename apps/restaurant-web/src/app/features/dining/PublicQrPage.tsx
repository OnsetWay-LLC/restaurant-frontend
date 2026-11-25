import {
  useMemo,
  useRef,
  useState,
} from "react";

import {
  Copy,
  CreditCard,
  ExternalLink,
  Link2,
  MonitorSmartphone,
  Plus,
  Printer,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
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
  FormField,
  IconButton,
  InfoBanner,
  Input,
  PageHeader,
  Select,
  Skeleton,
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
  Section,
} from "../menu/menu-ui";

import {
  useMenuLanguages,
} from "../menu/use-menu-languages";

import {
  bookingUrl,
  guestUrl,
  MENU_QR_SOURCES,
  publicQrUrl,
  useMenuVisits,
  usePageBranch,
  type MenuQrSource,
  type PublicQrTarget,
} from "./dining-common";

import {
  BrandingHint,
} from "./BrandingHint";

import {
  KSK,
  kioskPairUrl,
  useCreateKiosk,
  useKioskDevices,
  useRotateKiosk,
  useSetCardReader,
  type KioskDevice,
} from "./kiosk-common";

function LinkRow({
  url,
  secret = false,
}: {
  url: string;
  secret?: boolean;
}) {
  const { t } = useTranslation("restaurant/dining");

  return (
    <div className="flex items-center gap-2 rounded-control border border-border p-2">
      <bdi dir="ltr" className={`min-w-0 flex-1 type-caption text-fg-secondary ${secret ? "break-all font-mono" : "truncate"}`}>{url}</bdi>
      <IconButton
        variant="ghost"
        aria-label={t("qr.copy")}
        icon={<Copy />}
        onClick={() => {
          void navigator.clipboard?.writeText(url).then(() => toast.success(t("qr.copied")));
        }}
      />
      {!secret && (
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          aria-label={t("public.open")}
          className="inline-flex size-9 items-center justify-center rounded-control text-fg-secondary hover:bg-surface-muted"
        >
          <ExternalLink aria-hidden="true" className="size-4" />
        </a>
      )}
    </div>
  );
}

/*
 * A new kiosk (a POS terminal of kind "kiosk").
 * Its token shows once, as a pairing link the
 * kiosk opens one time.
 */
function NewKioskSheet({
  branchId,
  onClose,
}: {
  branchId: string;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/dining");
  const showError = useErrorToast();
  const create = useCreateKiosk();
  const [name, setName] = useState("");
  const [tried, setTried] = useState(false);
  const [made, setMade] = useState<KioskDevice | null>(null);

  if (made) {
    return <PairSheet device={made} onClose={onClose} />;
  }

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("kiosk.add")}
      description={t("kiosk.addHint")}
      submitLabel={t("kiosk.create")}
      isSubmitting={create.isPending}
      isDirty={Boolean(name)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (!name.trim()) return;

        try {
          setMade(await create.mutateAsync({ branch_id: branchId, name: name.trim() }));
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="kiosk-name" label={t("kiosk.name")} description={t("kiosk.nameHint")} required error={tried && !name.trim() ? t("kiosk.errors.name") : undefined}>
        <Input id="kiosk-name" maxLength={100} value={name} onChange={(event) => setName(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}

/*
 * The kiosk's link and QR, right after a token
 * was made (new kiosk or a new link).
 */
function PairSheet({
  device,
  onClose,
}: {
  device: KioskDevice;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/dining");

  return (
    <FormSheet open onOpenChange={onClose} title={t("kiosk.pairTitle", { name: device.name })} submitLabel={t("kiosk.pairDone")} isSubmitting={false} isDirty={false} size="sm" onSubmit={async () => onClose()}>
      <InfoBanner tone="warning" title={t("kiosk.pairOnce")} description={t("kiosk.pairAgainHint")} />
      {device.device_token ? (
        <>
          <div className="mx-auto w-48 rounded-card border border-border bg-white p-3">
            <QrCode value={kioskPairUrl(device.device_token)} label={t("kiosk.pairQr")} className="w-full" />
          </div>
          <LinkRow url={kioskPairUrl(device.device_token)} secret />
          <ol className="list-decimal space-y-1 ps-5 type-body-sm text-fg-secondary">
            <li>{t("kiosk.pairStep1")}</li>
            <li>{t("kiosk.pairStep2")}</li>
            <li>{t("kiosk.pairStep3")}</li>
          </ol>
        </>
      ) : (
        <p className="type-body-sm text-fg-secondary">{t("kiosk.pairMissing")}</p>
      )}
    </FormSheet>
  );
}

/*
 * "Kiosk link" for an existing kiosk: confirm,
 * then a NEW link (the server never shows an
 * old one again).
 */
function NewLinkSheet({
  device,
  onClose,
}: {
  device: KioskDevice;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/dining");
  const showError = useErrorToast();
  const rotate = useRotateKiosk();
  const [made, setMade] = useState<KioskDevice | null>(null);

  if (made) {
    return <PairSheet device={{ ...device, ...made }} onClose={onClose} />;
  }

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("kiosk.linkTitle", { name: device.name })}
      description={t("kiosk.linkHint")}
      submitLabel={t("kiosk.linkMake")}
      isSubmitting={rotate.isPending}
      isDirty={false}
      size="sm"
      onSubmit={async () => {
        try {
          setMade(await rotate.mutateAsync(device.id));
        } catch (error) {
          showError(error);
        }
      }}
    >
      <InfoBanner tone="info" title={t("kiosk.linkWhy")} description={t("kiosk.linkWhyHint")} />
    </FormSheet>
  );
}

/*
 * Which card reader stands beside the kiosk
 * (Q1 §4.5 `card_device_ref`).
 */
function CardReaderSheet({
  device,
  onClose,
}: {
  device: KioskDevice;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/dining");
  const showError = useErrorToast();
  const save = useSetCardReader();
  const [value, setValue] = useState(device.card_device_ref ?? "");

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("kiosk.readerTitle", { name: device.name })}
      description={t("kiosk.readerHint")}
      submitLabel={t("common.save")}
      isSubmitting={save.isPending}
      isDirty={value !== (device.card_device_ref ?? "")}
      size="sm"
      onSubmit={async () => {
        try {
          await save.mutateAsync({ id: device.id, ref: value.trim() || null });
          toast.success(t("kiosk.readerSaved"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="kiosk-reader" label={t("kiosk.reader")} description={t("kiosk.readerFieldHint")}>
        <Input id="kiosk-reader" dir="ltr" maxLength={100} value={value} onChange={(event) => setValue(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}

function KioskDevices({
  branchId,
}: {
  branchId: string;
}) {
  const { t } = useTranslation("restaurant/dining");
  const language = i18n.resolvedLanguage ?? "en";
  const canView = useCan(KSK.view);
  const canManage = useCan(KSK.manage);
  const canAdd = useCan("pos.terminal.manage");
  const devices = useKioskDevices(branchId, canView);
  const [adding, setAdding] = useState(false);
  const [reader, setReader] = useState<KioskDevice | null>(null);
  const [linking, setLinking] = useState<KioskDevice | null>(null);
  const rows = devices.data ?? [];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="type-body-sm font-semibold text-fg">{t("kiosk.devices")}</p>
        {canAdd && (
          <Button size="sm" variant="outline" onClick={() => setAdding(true)}>
            <Plus aria-hidden="true" className="size-4" />
            {t("kiosk.add")}
          </Button>
        )}
      </div>
      {!canView ? null : devices.isPending ? (
        <Skeleton className="h-16 w-full" />
      ) : rows.length === 0 ? (
        <p className="type-body-sm text-fg-secondary">{t("kiosk.noDevices")}</p>
      ) : (
        <ul className="divide-y divide-border rounded-card border border-border">
          {rows.map((device) => (
            <li key={device.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
              <span className="flex min-w-0 items-center gap-2">
                <MonitorSmartphone aria-hidden="true" className="size-4 shrink-0 text-fg-secondary" />
                <span className="min-w-0">
                  <bdi className="block truncate type-body-sm font-semibold text-fg">{device.name}</bdi>
                  <span className="type-caption text-fg-secondary">{device.last_seen_at ? t("kiosk.lastSeen", { at: formatDateTime(device.last_seen_at, language) }) : t("kiosk.neverSeen")}</span>
                </span>
              </span>
              <span className="flex items-center gap-2">
                <Badge variant={device.card_device_ref ? "success" : "neutral"}>{device.card_device_ref ? t("kiosk.readerLinked") : t("kiosk.readerNone")}</Badge>
                {canAdd && (
                  <Button size="sm" variant="outline" onClick={() => setLinking(device)}>
                    <Link2 aria-hidden="true" className="size-4" />
                    {t("kiosk.link")}
                  </Button>
                )}
                {canManage && <IconButton variant="ghost" aria-label={t("kiosk.readerTitle", { name: device.name })} icon={<CreditCard />} onClick={() => setReader(device)} />}
              </span>
            </li>
          ))}
        </ul>
      )}
      {adding && <NewKioskSheet branchId={branchId} onClose={() => setAdding(false)} />}
      {reader && <CardReaderSheet device={reader} onClose={() => setReader(null)} />}
      {linking && <NewLinkSheet device={linking} onClose={() => setLinking(null)} />}
    </div>
  );
}

const isoDay = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/*
 * Visits to the printed menu QRs, last 30 days
 * (Q1 §3): requests, not unique people.
 */
function MenuVisitsCard({
  branchId,
}: {
  branchId: string;
}) {
  const { t } = useTranslation("restaurant/dining");
  const canReport = useCan("pos.qr.report");
  const [from, to] = useMemo(() => {
    const today = new Date();

    return [isoDay(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 29)), isoDay(today)];
  }, []);
  const visits = useMenuVisits(branchId, from, to, canReport);

  if (!canReport) return null;

  const rows = visits.data?.by_source ?? [];
  const top = Math.max(1, ...rows.map((row) => row.visits));

  return (
    <Section title={t("visits.title")} description={t("visits.hint")}>
      {visits.isPending ? (
        <Skeleton className="h-24 w-full" />
      ) : rows.length === 0 ? (
        <p className="type-body-sm text-fg-secondary">{t("visits.none")}</p>
      ) : (
        <ul className="space-y-2">
          {rows.map((row) => (
            <li key={row.src} className="space-y-1">
              <div className="flex justify-between gap-2 type-body-sm text-fg">
                <span>{t(`visits.sources.${row.src}`, { defaultValue: t("visits.sources.other") })}</span>
                <span className="font-semibold tabular-nums">{row.visits}</span>
              </div>
              <div className="h-2 rounded-full bg-surface-muted">
                <div className="h-2 rounded-full bg-brand-primary" style={{ width: `${(row.visits / top) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

/*
 * ==========================================
 * PUBLIC QR AND KIOSK — /dining/public
 * ==========================================
 *
 * A QR for anywhere outside the tables (door,
 * window, flyer, social media) that opens the
 * online store to order (C1 DRC), or the menu
 * to read only (Q1 §3); `src` counts where it
 * was scanned. The table booking link (C1 §9),
 * the kiosk devices (Q1 §4) and the order-ready
 * TV link (QR §1.4).
 */
export function PublicQrPage() {
  const { t } = useTranslation("restaurant/dining");
  const { branches } = useBranchContext();
  const [branchId, setBranchId] = usePageBranch();
  const languages = useMenuLanguages();
  const branding = useMenuBranding();
  const restaurant = useRestaurantProfile();
  const posterRef = useRef<HTMLDivElement>(null);
  const [source, setSource] = useState<MenuQrSource>("door");
  const [target, setTarget] = useState<PublicQrTarget>("order");
  const branch = branches.find((row) => row.id === branchId);
  const menuUrl = branch ? publicQrUrl(target, branch.code, source) : "";
  const qrTitle = target === "order" ? t("public.orderTitle") : t("public.menuTitle");
  const design = branding.data?.published?.branding;
  const logo = mediaUrl(design?.logoUrl, apiMediaBase());
  const primary = design?.colors.primary ?? "#111111";

  return (
    <section className="space-y-5">
      <PageHeader title={t("public.title")} description={t("public.description")} />
      <BrandingHint />

      <div className="max-w-xs">
        <Select aria-label={t("common.branch")} dir={i18n.dir()} value={branchId} onValueChange={setBranchId} options={branches.map((row) => ({ value: row.id, label: row.name }))} />
      </div>

      {branch && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Section
            title={t("public.qrTitle")}
            description={target === "order" ? t("public.orderHint") : t("public.menuHint")}
          >
            <FormField id="public-qr-target" label={t("public.target")} description={t("public.targetHint")}>
              <Select
                aria-label={t("public.target")}
                dir={i18n.dir()}
                value={target}
                onValueChange={(value) => setTarget(value as PublicQrTarget)}
                options={[
                  { value: "order", label: t("public.targetOrder") },
                  { value: "menu", label: t("public.targetMenu") },
                ]}
              />
            </FormField>
            <FormField id="menu-qr-source" label={t("public.source")} description={t("public.sourceHint")}>
              <Select
                aria-label={t("public.source")}
                dir={i18n.dir()}
                value={source}
                onValueChange={(value) => setSource(value as MenuQrSource)}
                options={MENU_QR_SOURCES.map((value) => ({ value, label: t(`visits.sources.${value}`) }))}
              />
            </FormField>
            <div className="mx-auto w-56 rounded-card border border-border bg-white p-3">
              <QrCode value={menuUrl} label={qrTitle} className="w-full" />
            </div>
            <LinkRow url={menuUrl} />
            <Button
              variant="outline"
              onClick={() => {
                void printMenu(posterRef.current, { pageSize: "a4" });
              }}
            >
              <Printer aria-hidden="true" className="size-4" />
              {t("public.printPoster")}
            </Button>
          </Section>

          <Section
            title={t("public.kioskTitle")}
            description={t("public.kioskHint")}
          >
            <ol className="list-decimal space-y-1 ps-5 type-body-sm text-fg-secondary">
              <li>{t("kiosk.step1")}</li>
              <li>{t("kiosk.step2")}</li>
              <li>{t("public.kioskStep3")}</li>
            </ol>
            <KioskDevices branchId={branch.id} />
          </Section>

          <Section title={t("public.bookingTitle")} description={t("public.bookingHint")}>
            <div className="mx-auto w-40 rounded-card border border-border bg-white p-3">
              <QrCode value={bookingUrl(branch.code)} label={t("public.bookingTitle")} className="w-full" />
            </div>
            <LinkRow url={bookingUrl(branch.code)} />
          </Section>

          {/* The order-ready TV (QR §1.4): kiosk and takeaway numbers. */}
          <Section title={t("public.boardTitle")} description={t("public.boardHint")}>
            <ol className="list-decimal space-y-1 ps-5 type-body-sm text-fg-secondary">
              <li>{t("public.boardStep1")}</li>
              <li>{t("public.boardStep2")}</li>
            </ol>
            <LinkRow url={guestUrl(`/board/${encodeURIComponent(branch.code)}`)} />
          </Section>

          <MenuVisitsCard branchId={branch.id} />
        </div>
      )}

      {/*
        * The poster to print: logo, name, the QR
        * and a line in each menu language.
        */}
      <div ref={posterRef} className="pointer-events-none fixed -start-[10000px] top-0" aria-hidden="true">
        <div className="mr-print-root">
          <div
            className="mr-print-page"
            style={{ width: "210mm", height: "297mm", padding: "25mm", boxSizing: "border-box", background: "#fff", color: "#111", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "12mm", fontFamily: "system-ui, sans-serif", textAlign: "center" }}
          >
            {logo && <img src={logo} alt="" style={{ height: "30mm", width: "auto", objectFit: "contain" }} />}
            <strong style={{ fontSize: "28pt", color: primary }}>{restaurant.data?.name}</strong>
            {menuUrl && <QrCode value={menuUrl} label={qrTitle} className="h-[110mm] w-[110mm]" />}
            <div style={{ fontSize: "16pt" }}>
              {languages.map((code) => (
                <div key={code}>{i18n.getFixedT(code, "restaurant/dining")(target === "order" ? "print.scanOrder" : "print.scanMenu")}</div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
