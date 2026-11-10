import {
  Send,
  Star,
  UtensilsCrossed,
} from "lucide-react";

import {
  useSearchParams,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  PageHeader,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@onsetway/ui";

import {
  DLV_PLAT,
} from "../delivery-permissions";

import {
  MenuSyncTab,
} from "./MenuSyncTab";

import {
  useQueueStats,
} from "./platform.queries";

import {
  QueueTab,
} from "./QueueTab";

import {
  RatingsTab,
} from "./RatingsTab";

/*
 * ==========================================
 * DELIVERY PLATFORMS — /delivery/platform
 * ==========================================
 *
 * N5_DLV_PLAT §4, §5, §7: what we send to the
 * platforms (queue), menu and "86" sync, and
 * the ratings they pass on. Each company's
 * connection itself is set up on its page
 * (Integration tab).
 */
const TABS = ["queue", "sync", "ratings"] as const;

type Tab = (typeof TABS)[number];

export function DeliveryPlatformPage() {
  const { t } = useTranslation("restaurant/delivery");
  const [params, setParams] = useSearchParams();
  const canManage = useCan(DLV_PLAT.manage);
  const canRatings = useCan(DLV_PLAT.ratingView);
  const stats = useQueueStats();
  const visible = TABS.filter((tab) => tab !== "ratings" || canRatings);
  const asked = params.get("tab") as Tab | null;
  const tab: Tab = asked && visible.includes(asked) ? asked : "queue";
  const dead = stats.data?.dead_letter ?? 0;

  return (
    <section className="space-y-5">
      <PageHeader title={t("platform.title")} description={t("platform.description")} />

      <Tabs
        dir={i18n.dir()}
        value={tab}
        onValueChange={(value) =>
          setParams(
            (current) => {
              const next = new URLSearchParams(current);

              next.set("tab", value);

              return next;
            },
            { replace: true },
          )
        }
      >
        <TabsList aria-label={t("platform.title")}>
          <TabsTrigger value="queue" icon={<Send />}>
            {t("platform.tabs.queue")}
            {dead > 0 && (
              <Badge variant="danger" className="ms-1.5" aria-label={t("platform.queue.deadCount", { count: dead })}>
                {dead}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="sync" icon={<UtensilsCrossed />}>
            {t("platform.tabs.sync")}
          </TabsTrigger>
          {canRatings && (
            <TabsTrigger value="ratings" icon={<Star />}>
              {t("platform.tabs.ratings")}
            </TabsTrigger>
          )}
        </TabsList>
        <TabsContent value="queue" className="pt-5">
          <QueueTab canManage={canManage} />
        </TabsContent>
        <TabsContent value="sync" className="pt-5">
          <MenuSyncTab canManage={canManage} />
        </TabsContent>
        {canRatings && (
          <TabsContent value="ratings" className="pt-5">
            <RatingsTab canManage={canManage} />
          </TabsContent>
        )}
      </Tabs>
    </section>
  );
}
