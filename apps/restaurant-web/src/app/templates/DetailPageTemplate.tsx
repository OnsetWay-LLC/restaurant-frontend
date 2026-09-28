import type {
  ReactNode,
} from "react";

import {
  FileQuestion,
} from "lucide-react";

import {
  Link,
  useSearchParams,
} from "react-router-dom";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  DetailHeader,
  EmptyState,
  ErrorState,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  buttonVariants,
  type DetailHeaderProps,
} from "@onsetway/ui";

export interface DetailTab {
  value: string;

  label: ReactNode;

  icon?: ReactNode;

  count?: number;

  /*
   * e.g. no permission for this section.
   */
  hidden?: boolean;

  content: ReactNode;
}

export interface DetailPageTemplateProps {
  status:
    | "loading"
    | "error"
    | "notFound"
    | "ready";

  onRetry?: () => void;

  /*
   * Where "back" goes, e.g. the list.
   */
  back: {
    to: string;
    label: ReactNode;
  };

  header: Omit<DetailHeaderProps, "back" | "isLoading">;

  /*
   * Shown under the header on every tab
   * (e.g. "email not verified", "locked").
   */
  notices?: ReactNode;

  tabs: DetailTab[];

  tabsLabel: string;
}

/*
 * ==========================================
 * DETAIL PAGE TEMPLATE
 * ==========================================
 *
 * DetailHeader + tabs kept in the URL
 * (?tab=roles), so refresh / share / Back
 * open the same tab. Tab content mounts only
 * when opened. Handles loading, not found
 * and error.
 */
export function DetailPageTemplate({
  status,
  onRetry,
  back,
  header,
  notices,
  tabs,
  tabsLabel,
}: DetailPageTemplateProps) {
  const {
    t,
  } =
    useTranslation(
      "common",
    );

  const {
    t: tRestaurant,
  } =
    useTranslation(
      "restaurant/common",
    );

  const [params, setParams] =
    useSearchParams();

  const visibleTabs =
    tabs.filter(
      (tab) =>
        !tab.hidden,
    );

  const requested =
    params.get("tab");

  const activeTab =
    visibleTabs.some(
      (tab) =>
        tab.value ===
        requested,
    )
      ? requested!
      : visibleTabs[0]?.value;

  const backLink = (
    <Link to={back.to}>
      {back.label}
    </Link>
  );

  if (
    status ===
    "notFound"
  ) {
    return (
      <div className="rounded-card border border-border bg-surface py-10">
        <EmptyState
          icon={
            <FileQuestion
              aria-hidden="true"
              className="size-6"
            />
          }
          title={tRestaurant("detail.notFound.title")}
          description={tRestaurant(
            "detail.notFound.description",
          )}
          action={
            <Link
              to={back.to}
              className={buttonVariants({
                variant: "secondary",
              })}
            >
              {back.label}
            </Link>
          }
        />
      </div>
    );
  }

  if (
    status ===
    "error"
  ) {
    return (
      <div className="rounded-card border border-border bg-surface py-10">
        <ErrorState
          title={t("composite.errorTitle")}
          description={t("composite.errorDescription")}
          retryLabel={t("composite.retry")}
          onRetry={onRetry}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <DetailHeader
        {...header}
        back={backLink}
        isLoading={
          status ===
          "loading"
        }
      />

      {status === "ready" &&
        notices}

      {status === "ready" &&
        activeTab && (
          <Tabs
            value={activeTab}
            onValueChange={(value) => {
              setParams(
                (current) => {
                  const next =
                    new URLSearchParams(
                      current,
                    );

                  next.set(
                    "tab",
                    value,
                  );

                  return next;
                },
                {
                  replace: true,
                },
              );
            }}
            dir={i18n.dir()}
          >
            <TabsList aria-label={tabsLabel}>
              {visibleTabs.map(
                (tab) => (
                  <TabsTrigger
                    key={tab.value}
                    value={tab.value}
                    icon={tab.icon}
                    count={tab.count}
                  >
                    {tab.label}
                  </TabsTrigger>
                ),
              )}
            </TabsList>

            {visibleTabs.map(
              (tab) => (
                <TabsContent
                  key={tab.value}
                  value={tab.value}
                >
                  {tab.content}
                </TabsContent>
              ),
            )}
          </Tabs>
        )}
    </div>
  );
}
