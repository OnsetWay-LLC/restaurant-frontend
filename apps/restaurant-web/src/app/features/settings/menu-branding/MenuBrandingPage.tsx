import {
  useCallback,
  useMemo,
  useState,
} from "react";

import {
  CircleAlert,
  CloudCheck,
  CloudOff,
  Contact,
  Eye,
  Languages,
  LayoutList,
  LayoutTemplate,
  Loader2,
  Palette,
  Rocket,
  Type,
  Undo2,
  Wand2,
} from "lucide-react";

import {
  useSearchParams,
} from "react-router-dom";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  pickText,
} from "@onsetway/menu-renderer";

import {
  Badge,
  Button,
  ConfirmDialog,
  ErrorState,
  InfoBanner,
  PageHeader,
  Sheet,
  SheetBody,
  SheetContent,
  Skeleton,
  StepNav,
} from "@onsetway/ui";

import {
  FormAlertBox,
} from "../../../templates/FormAlertBox";

import {
  mapServerError,
} from "../../../lib/server-errors";

import {
  useHeadOfficeCan,
} from "../../../lib/use-head-office-can";

import {
  useRestaurantProfile,
} from "../../organization/restaurant/restaurant.queries";

import {
  BrandingPageContext,
} from "./branding-page-context";

import type {
  BrandingPageValue,
} from "./branding-page-context";

import {
  BrandingPreview,
} from "./components/BrandingPreview";

import type {
  PreviewMedium,
} from "./components/BrandingPreview";

import {
  BRANDING_STEPS,
  brandingStatus,
  isBrandingStep,
  stepStatuses,
} from "./menu-branding-logic";

import type {
  BrandingStep,
} from "./menu-branding-logic";

import {
  MNU_BRANDING,
} from "./menu-branding-permissions";

import {
  ColorsStep,
} from "./steps/ColorsStep";

import {
  ContactStep,
} from "./steps/ContactStep";

import {
  ContentStep,
} from "./steps/ContentStep";

import {
  MotionStep,
} from "./steps/MotionStep";

import {
  DesignStep,
} from "./steps/DesignStep";

import {
  IdentityStep,
} from "./steps/IdentityStep";

import {
  LanguagesStep,
} from "./steps/LanguagesStep";

import {
  ReviewStep,
} from "./steps/ReviewStep";

import {
  useBrandingEditor,
} from "./use-branding-editor";

import {
  apiMediaBase,
} from "../../../lib/media-base";

/*
 * ==========================================
 * SETTINGS — MENU BRANDING (/settings/menu-branding)
 * ==========================================
 *
 * One look for the whole restaurant, used by
 * the QR menu guests order from and by the
 * printed menu. Seven steps on the left, the
 * live menu on the right; every change is a
 * draft until "Approve and publish".
 *
 * Head office only (mnu.branding.configure);
 * others with mnu.branding.view can look.
 */
const STEP_ICONS: Record<BrandingStep, React.ReactNode> = {
  languages: <Languages />,
  design: <LayoutTemplate />,
  colors: <Palette />,
  identity: <Type />,
  content: <LayoutList />,
  motion: <Wand2 />,
  contact: <Contact />,
  review: <Rocket />,
};

const STEP_VIEWS: Record<BrandingStep, () => React.JSX.Element> = {
  languages: LanguagesStep,
  design: DesignStep,
  colors: ColorsStep,
  identity: IdentityStep,
  content: ContentStep,
  motion: MotionStep,
  contact: ContactStep,
  review: ReviewStep,
};

function SaveIndicator({ state }: { state: ReturnType<typeof useBrandingEditor>["saveState"] }) {
  const { t } = useTranslation("restaurant/menu-branding");

  if (state === "saving") {
    return (
      <span className="inline-flex items-center gap-1.5 type-caption text-fg-muted" aria-live="polite">
        <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
        {t("status.saving")}
      </span>
    );
  }

  if (state === "saved") {
    return (
      <span className="inline-flex items-center gap-1.5 type-caption text-success" aria-live="polite">
        <CloudCheck className="size-3.5" aria-hidden="true" />
        {t("status.saved")}
      </span>
    );
  }

  if (state === "error") {
    return (
      <span className="inline-flex items-center gap-1.5 type-caption text-danger" aria-live="polite">
        <CircleAlert className="size-3.5" aria-hidden="true" />
        {t("status.saveFailed")}
      </span>
    );
  }

  return null;
}

export function MenuBrandingPage() {
  const { t } = useTranslation("restaurant/menu-branding");
  const editor = useBrandingEditor();
  const restaurant = useRestaurantProfile();
  const canEdit = useHeadOfficeCan(MNU_BRANDING.configure);
  const canEditLanguages = useHeadOfficeCan("org.restaurant.update");
  const [params, setParams] = useSearchParams();
  const [medium, setMedium] = useState<PreviewMedium>("digital");
  const [previewOpen, setPreviewOpen] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);

  const requested = params.get("step");
  const step: BrandingStep = isBrandingStep(requested) ? requested : "languages";

  const goTo = useCallback(
    (next: BrandingStep) => {
      setParams((current) => {
        const copy = new URLSearchParams(current);

        copy.set("step", next);

        return copy;
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [setParams],
  );

  const languages = useMemo(
    () => (restaurant.data?.menuLanguages.length ? restaurant.data.menuLanguages : (editor.state?.menuLanguages ?? [])),
    [restaurant.data, editor.state],
  );

  const value = useMemo<BrandingPageValue | null>(
    () =>
      editor.branding
        ? {
            editor,
            branding: editor.branding,
            update: editor.update,
            canEdit,
            canEditLanguages,
            languages,
            restaurantName: restaurant.data?.name ?? "",
            displayName: pickText(editor.branding.texts.name, languages[0] ?? "en", languages) || (restaurant.data?.name ?? ""),
            currency: restaurant.data?.currencyCode ?? "JOD",
            mediaBase: apiMediaBase(),
            goTo,
            showPreview: setMedium,
          }
        : null,
    [editor, canEdit, canEditLanguages, languages, restaurant.data, goTo],
  );

  if (editor.query.isError) {
    return <ErrorState title={t("loadError")} retryLabel={t("retry")} onRetry={() => void editor.query.refetch()} />;
  }

  if (!value) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-16 w-full" />
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_24rem]">
          <Skeleton className="h-[32rem]" />
          <Skeleton className="hidden h-[32rem] xl:block" />
        </div>
      </div>
    );
  }

  const status = editor.state ? brandingStatus(editor.state) : { kind: "new" as const };
  const statuses = stepStatuses(value.branding, languages);
  const View = STEP_VIEWS[step];

  return (
    <BrandingPageContext.Provider value={value}>
      <div className="space-y-5">
        <PageHeader
          title={t("title")}
          description={t("description")}
          meta={
            <span className="flex flex-wrap items-center gap-2">
              {status.kind === "new" && <Badge variant="neutral">{t("status.new")}</Badge>}
              {status.kind === "published" && <Badge variant="success">{t("status.published", { version: status.version })}</Badge>}
              {status.kind === "draft" && <Badge variant="warning">{t("status.draft")}</Badge>}
              <SaveIndicator state={editor.saveState} />
            </span>
          }
          actions={
            canEdit && (
              <span className="flex flex-wrap gap-2">
                {editor.state?.draft && editor.state.published && (
                  <Button variant="ghost" onClick={() => setDiscardOpen(true)} disabled={editor.discarding}>
                    <Undo2 aria-hidden="true" />
                    {t("actions.discard")}
                  </Button>
                )}
                {step !== "review" && (
                  <Button onClick={() => goTo("review")}>
                    <Rocket aria-hidden="true" />
                    {t("actions.toReview")}
                  </Button>
                )}
              </span>
            )
          }
        />

        {!canEdit && <InfoBanner tone="neutral" title={t("readOnly")} />}
        {editor.state && !editor.state.connected && (
          <InfoBanner tone="warning" icon={<CloudOff />} title={t("notConnected.title")} description={t("notConnected.body")} />
        )}
        <FormAlertBox alert={editor.saveError ? (mapServerError(editor.saveError).alert ?? null) : null} />

        <StepNav
          orientation="row"
          label={t("steps.label")}
          value={step}
          onValueChange={(id) => goTo(id as BrandingStep)}
          steps={BRANDING_STEPS.map((id) => ({
            id,
            label: t(`steps.${id}.short`),
            icon: STEP_ICONS[id],
            state: statuses[id] === "todo" ? undefined : statuses[id],
          }))}
        />

        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 xl:grid-cols-[minmax(0,1fr)_24rem]">
          <div key={step} className="min-w-0 motion-safe:animate-[mr-rise_420ms_cubic-bezier(0.2,0.7,0.2,1)_both]">
            <View />
          </div>

          <aside aria-label={t("preview.title")} className="sticky top-4 hidden xl:block">
            <BrandingPreview medium={medium} onMediumChange={setMedium} />
          </aside>
        </div>

        <Button className="fixed end-5 bottom-5 z-30 shadow-lg xl:hidden" size="lg" onClick={() => setPreviewOpen(true)}>
          <Eye aria-hidden="true" />
          {t("preview.open")}
        </Button>

        <Sheet open={previewOpen} onOpenChange={setPreviewOpen}>
          <SheetContent size="md" title={t("preview.title")} closeLabel={t("preview.close")}>
            <SheetBody>
              <BrandingPreview medium={medium} onMediumChange={setMedium} />
            </SheetBody>
          </SheetContent>
        </Sheet>

        <ConfirmDialog
          open={discardOpen}
          onOpenChange={setDiscardOpen}
          title={t("discard.title")}
          description={t("discard.body")}
          cancelLabel={t("discard.keep")}
          confirmLabel={t("actions.discard")}
          confirmVariant="destructive"
          onConfirm={() => editor.discardNow()}
        />
      </div>
    </BrandingPageContext.Provider>
  );
}
