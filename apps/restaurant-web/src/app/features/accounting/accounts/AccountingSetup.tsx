import {
  useState,
  type ReactNode,
} from "react";

import {
  BookPlus,
  CalendarRange,
  CheckCircle2,
  Circle,
  Lock,
  Sparkles,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  buttonVariants,
} from "@onsetway/ui";

import {
  useHeadOfficeCan,
} from "../../../lib/use-head-office-can";

import {
  ACC,
} from "../accounting-permissions";

import {
  useAccountingSettings,
} from "../accounting.queries";

import type {
  Book,
} from "../accounting.types";

import {
  InitializeBookSheet,
} from "../books/InitializeBookSheet";

/*
 * ==========================================
 * ACCOUNTING — FIRST-TIME SETUP (§3, §6)
 * ==========================================
 *
 *   1  Head office book
 *      [Open the chart] → pick its mode
 *      (acc.coa-mode.choose)
 *   2  Fiscal year
 *      → accounting settings (start month,
 *      locked once saved)
 *
 * Shown on the chart page while either isn't
 * done. Without the right permission a step
 * says who can do it.
 */
export function AccountingSetup({
  mother,
}: {
  mother: Book | null;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  const canChoose =
    useHeadOfficeCan(ACC.modeChoose);

  const canViewSettings =
    useCan(ACC.periodView);

  const settings =
    useAccountingSettings(canViewSettings);

  const [
    opening,
    setOpening,
  ] =
    useState(false);

  const bookReady =
    Boolean(mother?.initialized);

  const yearReady =
    settings.data?.isConfigured ?? false;

  return (
    <section
      aria-labelledby="accounting-setup"
      className="space-y-5 rounded-card border border-brand-primary/25 bg-surface p-5 shadow-sm sm:p-6 dark:shadow-none"
    >
      <header className="flex items-start gap-3">
        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-primary">
          <Sparkles
            aria-hidden="true"
            className="size-5"
          />
        </span>
        <div>
          <h2
            id="accounting-setup"
            className="type-body font-semibold text-fg"
          >
            {t("setup.title")}
          </h2>
          <p className="type-body-sm text-fg-secondary">{t("setup.description")}</p>
        </div>
      </header>

      <ol className="space-y-4">
        <li className="rounded-card border border-border p-4">
          <StepTitle
            done={bookReady}
            number={1}
            icon={<BookPlus />}
            title={t("setup.book.title")}
          />
          {!bookReady && (
            <div className="mt-3 space-y-3">
              <p className="type-body-sm text-fg-secondary">{t("setup.book.hint")}</p>
              {canChoose && mother ? (
                <Button onClick={() => setOpening(true)}>{t("books.open")}</Button>
              ) : (
                <NoPermission text={t("books.noPermission")} />
              )}
            </div>
          )}
        </li>

        <li className={`rounded-card border border-border p-4 ${bookReady ? "" : "opacity-60"}`}>
          <StepTitle
            done={yearReady}
            number={2}
            icon={<CalendarRange />}
            title={t("setup.year.title")}
          />
          {bookReady && !yearReady && (
            <div className="mt-3 space-y-3">
              <p className="type-body-sm text-fg-secondary">{t("setup.year.hint")}</p>
              <Link
                to="/accounting/settings"
                className={buttonVariants({ size: "sm" })}
              >
                {t("setup.year.action")}
              </Link>
            </div>
          )}
        </li>
      </ol>

      {opening && mother && (
        <InitializeBookSheet
          book={mother}
          mother={mother}
          onOpenChange={setOpening}
        />
      )}
    </section>
  );
}

function StepTitle({
  done,
  number,
  icon,
  title,
}: {
  done: boolean;
  number: number;
  icon: ReactNode;
  title: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  return (
    <h3 className="flex items-center gap-2.5 type-body-sm font-semibold text-fg [&>svg]:size-4">
      {done ? (
        <CheckCircle2
          aria-hidden="true"
          className="size-5 text-success"
        />
      ) : (
        <Circle
          aria-hidden="true"
          className="size-5 text-fg-muted"
        />
      )}
      <span className="sr-only">{done ? t("setup.done") : t("setup.todo")}</span>
      <span className="text-brand-primary">{icon}</span>
      {number}. {title}
    </h3>
  );
}

function NoPermission({
  text,
}: {
  text: string;
}) {
  return (
    <p className="flex items-center gap-2 type-body-sm text-fg-secondary">
      <Lock
        aria-hidden="true"
        className="size-4"
      />
      {text}
    </p>
  );
}
