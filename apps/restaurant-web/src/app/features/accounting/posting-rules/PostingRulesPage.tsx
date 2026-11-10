import {
  useState,
} from "react";

import {
  Pencil,
  Plus,
  Route,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  IconButton,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@onsetway/ui";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  BookPicker,
} from "../components/book-picker";

import {
  useBookParam,
} from "../components/use-book-param";

import {
  N7,
} from "../n7-common";

import {
  useN7ErrorToast,
} from "../n7-errors";

import {
  FilterBox,
  ToneBadge,
} from "../n7-ui";

import {
  usePostingEvents,
  usePostingRules,
  useRuleActivation,
} from "./posting-rules.api";

import {
  eventLabel,
  isRuleActive,
} from "./posting-rules.logic";

import type {
  PostingRule,
} from "./posting-rules.types";

import {
  PostingRuleSheet,
} from "./PostingRuleSheet";

/*
 * ==========================================
 * POSTING RULES — /accounting/posting-rules
 * ==========================================
 *
 * N7 §3: which accounts an event's entry
 * hits, by condition. A matching active rule
 * wins; with none the fixed system accounts
 * stay in use (nothing changes there).
 * Activating a rule turns off the older one
 * for the same event, book and condition.
 * Events marked "not applied yet" save rules
 * that take effect once wired by the server.
 */
export function PostingRulesPage() {
  const { t } = useTranslation("restaurant/accounting");
  const language = i18n.resolvedLanguage ?? "en";
  const canConfigure = useCan(N7.rulesConfigure);
  const showError = useN7ErrorToast();
  const { book, openBooks, setBook, bookId } = useBookParam();
  const events = usePostingEvents();
  const activation = useRuleActivation();
  const [eventKey, setEventKey] = useState("");
  const [active, setActive] = useState("all");
  const [editing, setEditing] = useState<PostingRule | "new" | null>(null);
  const query = usePostingRules({ book_branch_id: bookId ?? undefined, event_key: eventKey || undefined, active: active === "all" ? undefined : active === "active" }, Boolean(bookId));
  const rows = query.data ?? [];
  const eventList = events.data ?? [];
  const eventOf = (key: string) => eventList.find((row) => row.event_key === key);

  return (
    <>
      <ListPageTemplate
        title={t("postingRules.title")}
        description={t("postingRules.description")}
        total={rows.length}
        primaryAction={canConfigure ? <Button onClick={() => setEditing("new")}><Plus aria-hidden="true" className="size-4" />{t("postingRules.add")}</Button> : undefined}
        filters={
          <div className="flex w-full flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-end">
            <BookPicker id="pr-book" books={openBooks} value={book} onChange={setBook} />
            <FilterBox wide>
              <Select aria-label={t("postingRules.event")} dir={i18n.dir()} value={eventKey || "all"} onValueChange={(next) => setEventKey(next === "all" ? "" : next)} options={[{ value: "all", label: t("postingRules.allEvents") }, ...eventList.map((row) => ({ value: row.event_key, label: eventLabel(row, row.event_key, language) }))]} />
            </FilterBox>
            <FilterBox>
              <Select aria-label={t("n7.status")} dir={i18n.dir()} value={active} onValueChange={setActive} options={[{ value: "all", label: t("n7.allStatuses") }, { value: "active", label: t("postingRules.active") }, { value: "inactive", label: t("postingRules.inactive") }]} />
            </FilterBox>
          </div>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isFiltered={Boolean(eventKey) || active !== "all"}
        onClearFilters={() => { setEventKey(""); setActive("all"); }}
        isEmpty={rows.length === 0}
        empty={{ icon: <Route aria-hidden="true" className="size-6" />, title: t("postingRules.empty"), description: t("postingRules.emptyHint") }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("postingRules.name")}</TableHead>
                <TableHead>{t("postingRules.event")}</TableHead>
                <TableHead>{t("postingRules.scope")}</TableHead>
                <TableHead>{t("postingRules.lines")}</TableHead>
                <TableHead>{t("n7.status")}</TableHead>
                {canConfigure && <TableHead><span className="sr-only">{t("n7.actions")}</span></TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const on = isRuleActive(row);
                const event = eventOf(row.event_key);

                return (
                  <TableRow key={row.id}>
                    <TableCell>
                      <span className="font-semibold text-fg"><bdi>{row.name}</bdi></span>
                      {row.description && <p className="type-caption text-fg-secondary"><bdi>{row.description}</bdi></p>}
                      {row.condition_json && Object.keys(row.condition_json).length > 0 && <Badge variant="info">{t("postingRules.hasCondition")}</Badge>}
                    </TableCell>
                    <TableCell>
                      <bdi>{eventLabel(event, row.event_key, language)}</bdi>
                      {event && !event.wired && <p><Badge variant="warning">{t("postingRules.notWired")}</Badge></p>}
                    </TableCell>
                    <TableCell>{row.book_branch_id ? t("postingRules.scopes.book") : t("postingRules.scopes.all")}</TableCell>
                    <TableCell className="tabular-nums type-body-sm">{t("postingRules.linesCount", { debit: row.debit_lines?.length ?? 0, credit: row.credit_lines?.length ?? 0 })}</TableCell>
                    <TableCell><ToneBadge tone={on ? "success" : "neutral"}>{on ? t("postingRules.active") : t("postingRules.inactive")}</ToneBadge></TableCell>
                    {canConfigure && (
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <IconButton variant="ghost" aria-label={t("postingRules.edit")} icon={<Pencil />} onClick={() => setEditing(row)} />
                          <Button
                            size="sm"
                            variant={on ? "ghost" : "outline"}
                            disabled={activation.isPending}
                            onClick={async () => {
                              try {
                                await activation.mutateAsync({ id: row.id, active: !on });
                                toast.success(on ? t("postingRules.deactivated") : t("postingRules.activated"));
                              } catch (failure) {
                                showError(failure);
                              }
                            }}
                          >
                            {on ? t("postingRules.deactivate") : t("postingRules.activate")}
                          </Button>
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {editing && <PostingRuleSheet rule={editing === "new" ? null : editing} bookId={bookId} events={eventList} onClose={() => setEditing(null)} />}
    </>
  );
}
