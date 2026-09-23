import {
  useTranslation,
} from "@onsetway/i18n";

import {
  PageHeader,
} from "@onsetway/ui";

interface RoutePlaceholderPageProps {
  titleKey: string;
}

export function RoutePlaceholderPage({
  titleKey,
}: RoutePlaceholderPageProps) {
  const { t } =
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
          min-h-52
          rounded-card
          border
          border-border
          bg-surface
          p-6
        "
      />
    </section>
  );
}