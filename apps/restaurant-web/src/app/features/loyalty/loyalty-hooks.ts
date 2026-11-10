import {
  i18n,
} from "@onsetway/i18n";

import {
  shouldKeepIdempotencyKey,
  useIdempotencyKey,
} from "../../lib/idempotency";

/*
 * A K write keeps its Idempotency-Key across a
 * retry after a lost connection and renews it
 * after a real answer.
 */
export function useKeyedSubmit() {
  const { key, renew } = useIdempotencyKey();

  return {
    key,
    settle: (error?: unknown) => {
      if (!error || !shouldKeepIdempotencyKey(error)) renew();
    },
  };
}

export function usePoints() {
  const language = i18n.resolvedLanguage ?? "en";

  return (value: number | string | null | undefined) => (value === null || value === undefined || value === "" ? "—" : Number(value).toLocaleString(language));
}
