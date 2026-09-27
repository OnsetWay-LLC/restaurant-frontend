import {
  Hammer,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  EmptyState,
  PageHeader,
} from "@onsetway/ui";

/*
 * ==========================================
 * COMING SOON
 * ==========================================
 *
 * A real screen whose Backend contract is not
 * implemented yet. Honest, friendly, and in
 * the same layout as every other page.
 */
export function ComingSoonPage({
  titleKey,
}: {
  titleKey:
    string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/common",
    );

  return (
    <section className="space-y-6">
      <PageHeader
        title={t(titleKey)}
      />

      <div
        className="
          rounded-card
          border
          border-dashed
          border-border-strong
          bg-surface
        "
      >
        <EmptyState
          icon={
            <Hammer
              aria-hidden="true"
              className="size-6"
            />
          }
          title={t(
            "comingSoon.title",
          )}
          description={t(
            "comingSoon.description",
          )}
        />
      </div>
    </section>
  );
}
