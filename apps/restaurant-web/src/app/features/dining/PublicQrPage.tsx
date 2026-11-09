import {
  useRef,
} from "react";

import {
  Copy,
  ExternalLink,
  Printer,
} from "lucide-react";

import {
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
  IconButton,
  PageHeader,
  Select,
  toast,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../branch/branch-context";

import {
  apiMediaBase,
} from "../../lib/media-base";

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
  kioskUrl,
  publicMenuUrl,
  usePageBranch,
} from "./dining-common";

function LinkRow({
  url,
}: {
  url: string;
}) {
  const { t } = useTranslation("restaurant/dining");

  return (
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
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        aria-label={t("public.open")}
        className="inline-flex size-9 items-center justify-center rounded-control text-fg-secondary hover:bg-surface-muted"
      >
        <ExternalLink aria-hidden="true" className="size-4" />
      </a>
    </div>
  );
}

/*
 * ==========================================
 * PUBLIC QR AND KIOSK — /dining/public
 * ==========================================
 *
 * A QR for anywhere outside the tables (door,
 * window, flyer, social media): it opens the
 * menu to read only, no waiter calls. And the
 * link a touch-screen kiosk opens.
 */
export function PublicQrPage() {
  const { t } = useTranslation("restaurant/dining");
  const { branches } = useBranchContext();
  const [branchId, setBranchId] = usePageBranch();
  const languages = useMenuLanguages();
  const branding = useMenuBranding();
  const restaurant = useRestaurantProfile();
  const posterRef = useRef<HTMLDivElement>(null);
  const branch = branches.find((row) => row.id === branchId);
  const menuUrl = branch ? publicMenuUrl(branch.code) : "";
  const design = branding.data?.published?.branding;
  const logo = mediaUrl(design?.logoUrl, apiMediaBase());
  const primary = design?.colors.primary ?? "#111111";

  return (
    <section className="space-y-5">
      <PageHeader title={t("public.title")} description={t("public.description")} />

      <div className="max-w-xs">
        <Select aria-label={t("common.branch")} dir={i18n.dir()} value={branchId} onValueChange={setBranchId} options={branches.map((row) => ({ value: row.id, label: row.name }))} />
      </div>

      {branch && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Section
            title={t("public.menuTitle")}
            description={t("public.menuHint")}
          >
            <div className="mx-auto w-56 rounded-card border border-border bg-white p-3">
              <QrCode value={menuUrl} label={t("public.menuTitle")} className="w-full" />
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
            aside={<Badge variant="neutral">{t("common.notConnected")}</Badge>}
          >
            <ol className="list-decimal space-y-1 ps-5 type-body-sm text-fg-secondary">
              <li>{t("public.kioskStep1")}</li>
              <li>{t("public.kioskStep2")}</li>
              <li>{t("public.kioskStep3")}</li>
            </ol>
            <LinkRow url={kioskUrl(branch.code)} />
          </Section>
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
            {menuUrl && <QrCode value={menuUrl} label={t("public.menuTitle")} className="h-[110mm] w-[110mm]" />}
            <div style={{ fontSize: "16pt" }}>
              {languages.map((code) => (
                <div key={code}>{i18n.getFixedT(code, "restaurant/dining")("print.scanMenu")}</div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
