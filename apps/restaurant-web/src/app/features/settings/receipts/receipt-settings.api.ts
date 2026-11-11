import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  getApiClient,
} from "@onsetway/api-client";

import {
  receiptSettingsFrom,
  type ReceiptSettings,
} from "./receipt-settings-logic";

/*
 * X5 §1: GET/PUT /receipts/settings.
 */
const KEY = ["receipt-settings"] as const;

export const useReceiptSettings = (enabled = true) =>
  useQuery({
    queryKey: KEY,
    queryFn: async () => receiptSettingsFrom((await getApiClient().get<unknown>("/receipts/settings")).data),
    enabled,
  });

export function useSaveReceiptSettings() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (body: Partial<ReceiptSettings>) => (await getApiClient().put<unknown>("/receipts/settings", body)).data,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: KEY });
    },
  });
}
