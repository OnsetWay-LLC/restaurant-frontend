import {
  prettyJson,
} from "./platform-logic";

/*
 * ==========================================
 * DELIVERY PLATFORMS — shared pieces
 * ==========================================
 */
export function JsonBlock({ value }: { value: unknown }) {
  const text = prettyJson(value);

  return text ? (
    <pre dir="ltr" className="max-h-72 overflow-auto whitespace-pre-wrap break-all rounded-control border border-border bg-surface-muted p-3 font-mono type-caption text-fg-secondary">
      {text}
    </pre>
  ) : null;
}
