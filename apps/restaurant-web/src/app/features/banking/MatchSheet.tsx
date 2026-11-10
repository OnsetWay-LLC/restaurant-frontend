import {
  useState,
} from "react";

import {
  QueryErrorState,
  formatDay,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  RadioGroup,
  RadioGroupItem,
  Skeleton,
  toast,
} from "@onsetway/ui";

import {
  useMoney,
} from "../../lib/money";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  useCandidates,
  useManualMatch,
} from "./banking-api";

import {
  useBankingErrorToast,
} from "./banking-errors";

import {
  scoreOf,
} from "./banking.logic";

/*
 * ==========================================
 * MATCH A STATEMENT LINE BY HAND (W1 §5)
 * ==========================================
 *
 * Ledger lines of the bank account with the
 * same amount, best score first.
 */
export function MatchSheet({
  lineId,
  amount,
  description,
  onClose,
}: {
  lineId: string;
  amount: string;
  description?: string | null;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/banking");
  const language = i18n.resolvedLanguage ?? "en";
  const { format } = useMoney();
  const showError = useBankingErrorToast();
  const candidates = useCandidates(lineId);
  const match = useManualMatch();
  const [picked, setPicked] = useState("");
  const [tried, setTried] = useState(false);
  const rows = [...(candidates.data ?? [])].sort((a, b) => (scoreOf(b.score) ?? 0) - (scoreOf(a.score) ?? 0));

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("matches.manual")}
      description={t("matches.manualHint", { amount: format(amount, { signed: true }) })}
      submitLabel={t("matches.match")}
      isSubmitting={match.isPending}
      isDirty={Boolean(picked)}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (!picked) return;

        try {
          await match.mutateAsync({ statement_line_id: lineId, journal_line_id: picked });
          toast.success(t("matches.matched"));
          onClose();
        } catch (failure) {
          showError(failure);
        }
      }}
    >
      {description && <p className="type-body-sm text-fg-secondary"><bdi>{description}</bdi></p>}
      {candidates.isPending ? (
        <Skeleton className="h-32 w-full" />
      ) : candidates.isError ? (
        <QueryErrorState error={candidates.error} onRetry={() => void candidates.refetch()} />
      ) : rows.length === 0 ? (
        <p className="type-body-sm text-fg-secondary">{t("matches.noCandidates")}</p>
      ) : (
        <RadioGroup value={picked} onValueChange={setPicked} aria-label={t("matches.candidates")} className="space-y-2">
          {rows.map((row) => {
            const score = scoreOf(row.score);

            return (
              <label key={row.journal_line_id} className="flex cursor-pointer items-start gap-3 rounded-control border border-border p-3 has-[[data-state=checked]]:border-primary">
                <RadioGroupItem value={row.journal_line_id} aria-label={row.entry_number ?? row.description ?? t("matches.candidate")} />
                <span className="min-w-0 flex-1 space-y-1">
                  <span className="flex flex-wrap items-center gap-2 type-body-sm font-medium text-fg">
                    {row.entry_number && <bdi dir="ltr">{row.entry_number}</bdi>}
                    {row.entry_date && <span className="text-fg-secondary">{formatDay(row.entry_date, language)}</span>}
                    {score !== null && <Badge variant={score >= 85 ? "success" : "info"}>{t("matches.score", { score })}</Badge>}
                  </span>
                  {row.description && <span className="block type-caption text-fg-secondary"><bdi>{row.description}</bdi></span>}
                  {row.amount && <span className="block type-caption tabular-nums text-fg">{format(row.amount, { signed: true })}</span>}
                </span>
              </label>
            );
          })}
        </RadioGroup>
      )}
      {tried && !picked && rows.length > 0 && <p className="type-caption text-danger">{t("errors.candidate")}</p>}
    </FormSheet>
  );
}
