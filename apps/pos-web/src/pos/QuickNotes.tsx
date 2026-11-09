import {
  Zap,
} from "lucide-react";

import {
  useQuery,
} from "@tanstack/react-query";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  listQuickNotes,
} from "./pos-api";

import {
  usePos,
} from "./pos-context";

/*
 * ==========================================
 * QUICK NOTES (W2 §7)
 * ==========================================
 *
 * The branch's ready-made notes ("no onion",
 * "well done"…) as chips under a line's note:
 * a tap adds it to the text, which is then
 * sent as the line's normal `notes`. Cached,
 * so they also work offline.
 */
function useQuickNotes() {
  const pos = usePos();

  return useQuery({
    queryKey: ["pos", "quick-notes", pos.branchId],
    queryFn: () => listQuickNotes(pos.branchId),
    staleTime: 10 * 60_000,
    select: (rows) => [...rows].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)),
  });
}

export function QuickNoteChips({ value, onPick }: { value: string; onPick: (note: string) => void }) {
  const { t } = useTranslation("pos/pos");
  const notes = useQuickNotes();
  const rows = notes.data ?? [];

  if (!rows.length) {
    return null;
  }

  const used = new Set(value.split(/\s*[,،]\s*/).map((part) => part.trim()));

  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={t("quickNotes.label")}>
      {rows.map((note) => {
        const on = used.has(note.text);

        return (
          <button
            key={note.id}
            type="button"
            aria-pressed={on}
            onClick={() => onPick(note.text)}
            className={`inline-flex min-h-9 items-center gap-1 rounded-full border px-3 type-caption font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring ${
              on ? "border-brand-primary bg-brand-soft text-brand-primary" : "border-border bg-surface text-fg hover:bg-surface-muted"
            }`}
          >
            <Zap aria-hidden="true" className="size-3" />
            {note.text}
          </button>
        );
      })}
    </div>
  );
}
