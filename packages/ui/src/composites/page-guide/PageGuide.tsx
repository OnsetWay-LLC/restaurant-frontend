import {
  createContext,
  useState,
  type ReactNode,
} from "react";

import {
  ChevronDown,
  CircleCheck,
  CircleHelp,
  Lightbulb,
  NotebookPen,
  UserRound,
} from "lucide-react";

import {
  IconButton,
} from "../../components/icon-button";

import {
  Sheet,
  SheetBody,
  SheetContent,
} from "../../components/sheet";

import {
  Tooltip,
} from "../../components/tooltip";

export interface PageGuideFlow {
  id: string;

  title: ReactNode;

  /*
   * In order: 1, 2, 3…
   */
  steps: readonly ReactNode[];

  /*
   * A short worked example with real-looking
   * values ("Fresh Farms, 30 days…").
   */
  example?: ReactNode;

  /*
   * What the user has when the steps are done.
   */
  result?: ReactNode;
}

export interface PageGuideProps {
  title: ReactNode;

  /*
   * What the screen is for, in a sentence or
   * two.
   */
  intro?: ReactNode;

  /*
   * The user story: who uses this screen and
   * what for («As a kitchen manager I want …
   * so that …»).
   */
  story?: ReactNode;

  flows: readonly PageGuideFlow[];

  tips?: readonly ReactNode[];

  labels: {
    /*
     * The button's name and tooltip.
     */
    open: string;
    close: string;
    flows: ReactNode;
    tips: ReactNode;
    result: ReactNode;
    example: ReactNode;
    story?: ReactNode;
  };
}

/*
 * The guide button the app gives every page
 * header (chosen by route); a header's own
 * `guide` prop wins.
 */
export const PageGuideContext =
  createContext<ReactNode>(null);

/*
 * ==========================================
 * PAGE GUIDE
 * ==========================================
 *
 * A (?) button for the page header. It opens a
 * side panel: what the screen is for, then
 * each task ("Add a supplier") as numbered
 * steps with what you get at the end, then
 * tips. The first task starts open.
 */
export function PageGuide({
  title,
  intro,
  story,
  flows,
  tips = [],
  labels,
}: PageGuideProps) {
  const [
    open,
    setOpen,
  ] =
    useState(false);

  return (
    <>
      <Tooltip content={labels.open}>
        <IconButton
          icon={<CircleHelp />}
          aria-label={labels.open}
          variant="ghost"
          size="sm"
          onClick={() => setOpen(true)}
        />
      </Tooltip>

      <Sheet
        open={open}
        onOpenChange={setOpen}
      >
        <SheetContent
          title={title}
          description={intro}
          closeLabel={labels.close}
          size="md"
        >
          <SheetBody className="space-y-6">
            {story && (
              <section className="flex gap-3 rounded-card border border-brand-primary/30 bg-brand-soft p-4">
                <UserRound
                  aria-hidden="true"
                  className="mt-0.5 size-5 shrink-0 text-brand-primary"
                />
                <div className="space-y-1">
                  {labels.story && <h3 className="type-label font-semibold uppercase tracking-wide text-brand-secondary">{labels.story}</h3>}
                  <p className="type-body-sm text-fg">{story}</p>
                </div>
              </section>
            )}

            {flows.length > 0 && (
              <section className="space-y-3">
                <h3 className="type-label font-semibold uppercase tracking-wide text-fg-muted">{labels.flows}</h3>

                {flows.map((flow, index) => (
                  <details
                    key={flow.id}
                    open={index === 0}
                    className="group rounded-card border border-border bg-surface"
                  >
                    <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
                      <span
                        aria-hidden="true"
                        className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-soft type-label font-semibold text-brand-secondary"
                      >
                        {index + 1}
                      </span>
                      <span className="min-w-0 flex-1 type-body-sm font-semibold text-fg">{flow.title}</span>
                      <ChevronDown
                        aria-hidden="true"
                        className="size-4 shrink-0 text-fg-muted transition-transform group-open:rotate-180"
                      />
                    </summary>

                    <div className="space-y-3 border-t border-border px-4 py-3">
                      <ol className="space-y-2.5">
                        {flow.steps.map((step, at) => (
                          <li
                            key={at}
                            className="flex gap-3"
                          >
                            <span
                              aria-hidden="true"
                              className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-brand-primary type-caption font-semibold text-white"
                            >
                              {at + 1}
                            </span>
                            <span className="type-body-sm text-fg">{step}</span>
                          </li>
                        ))}
                      </ol>

                      {flow.example && (
                        <p className="flex gap-2 rounded-input bg-info/10 px-3 py-2 type-body-sm text-fg">
                          <NotebookPen
                            aria-hidden="true"
                            className="mt-0.5 size-4 shrink-0 text-info"
                          />
                          <span>
                            <span className="font-semibold">{labels.example} </span>
                            {flow.example}
                          </span>
                        </p>
                      )}

                      {flow.result && (
                        <p className="flex gap-2 rounded-input bg-success/10 px-3 py-2 type-body-sm text-fg">
                          <CircleCheck
                            aria-hidden="true"
                            className="mt-0.5 size-4 shrink-0 text-success"
                          />
                          <span>
                            <span className="font-semibold">{labels.result} </span>
                            {flow.result}
                          </span>
                        </p>
                      )}
                    </div>
                  </details>
                ))}
              </section>
            )}

            {tips.length > 0 && (
              <section className="space-y-2">
                <h3 className="type-label font-semibold uppercase tracking-wide text-fg-muted">{labels.tips}</h3>
                <ul className="space-y-2">
                  {tips.map((tip, at) => (
                    <li
                      key={at}
                      className="flex gap-2 type-body-sm text-fg-secondary"
                    >
                      <Lightbulb
                        aria-hidden="true"
                        className="mt-0.5 size-4 shrink-0 text-warning"
                      />
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </SheetBody>
        </SheetContent>
      </Sheet>
    </>
  );
}
