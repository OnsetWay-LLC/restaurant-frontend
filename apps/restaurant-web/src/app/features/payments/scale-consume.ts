import {
  useCan,
} from "@onsetway/access-control";

import {
  SCL,
  useConsumeReading,
} from "./payments-api";

import {
  consumeBody,
  type ConsumePurpose,
} from "./scale-weigh.logic";

/*
 * After the line is saved with the weighed
 * quantity: mark the reading used (§8.2 step 3).
 * Without scl.reading.consume it is skipped; a
 * failure never undoes the saved line.
 */
export function useConsumeAfterSave() {
  const canConsume = useCan(SCL.consume);
  const consume = useConsumeReading();

  return async (readingId: string | null | undefined, purpose: ConsumePurpose, refId?: string | null) => {
    if (!canConsume || !readingId) return;

    try {
      await consume.mutateAsync({ readingId, body: consumeBody(purpose, refId) });
    } catch {
      // the line is saved; a reading left unused only expires
    }
  };
}
