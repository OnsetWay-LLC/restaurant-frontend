import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  getApiClient,
} from "@onsetway/api-client";

import {
  MESSAGE_MAX,
} from "./message";

/*
 * ==========================================
 * TABLE BOOKINGS — THE BRANCH'S MESSAGE
 * ==========================================
 *
 * Proposed GET/PUT /direct/reservation-message
 * ?branch_id= { template, language } (the dev
 * gateway keeps it until the server has a field
 * for it). Reading it needs only the bookings
 * screen; saving it, the booking settings.
 */
const KEY = ["reservation-message"] as const;

export interface BranchMessage {
  template: string;
  language: string | null;
}

const readMessage = (data: unknown): BranchMessage => {
  const box = (data && typeof data === "object" ? data : {}) as { template?: unknown; language?: unknown; data?: unknown };
  const inner = box.data && typeof box.data === "object" ? (box.data as typeof box) : box;

  return {
    template: typeof inner.template === "string" ? inner.template.slice(0, MESSAGE_MAX) : "",
    language: typeof inner.language === "string" && inner.language ? inner.language : null,
  };
};

export const useBranchMessage = (branchId: string) =>
  useQuery({
    queryKey: [...KEY, branchId],
    queryFn: async () => readMessage((await getApiClient().get<unknown>("/direct/reservation-message", { params: { branch_id: branchId } })).data),
    enabled: Boolean(branchId),
    retry: false,
    staleTime: 60_000,
  });

export function useSaveBranchMessage() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async ({ branchId, message }: { branchId: string; message: BranchMessage }) =>
      readMessage((await getApiClient().put<unknown>(`/direct/reservation-message?branch_id=${encodeURIComponent(branchId)}`, { template: message.template.slice(0, MESSAGE_MAX), language: message.language })).data),
    onSuccess: async (_saved, { branchId }) => {
      await client.invalidateQueries({ queryKey: [...KEY, branchId] });
    },
  });
}

/*
 * The restaurant's name as the guest knows it:
 * the menu identity's name (published, else
 * draft) in the message's language; a device
 * without access gets `fallback`.
 */
export function useRestaurantName(language: string, fallback = ""): string {
  const query = useQuery({
    queryKey: [...KEY, "branding"],
    queryFn: async () => (await getApiClient().get<unknown>("/menu/branding")).data,
    retry: false,
    staleTime: 5 * 60_000,
  });
  const root = (query.data && typeof query.data === "object" ? query.data : {}) as Record<string, unknown>;
  const box = (root.data && typeof root.data === "object" ? root.data : root) as Record<string, unknown>;
  const version = [box.published, box.draft].find((entry) => entry && typeof entry === "object") as Record<string, unknown> | undefined;
  const names = ((version?.texts as Record<string, unknown> | undefined)?.name ?? null) as unknown;

  if (typeof names === "string" && names.trim()) return names.trim();

  if (names && typeof names === "object") {
    const box2 = names as Record<string, unknown>;
    const pick = [language, "ar", "en", ...Object.keys(box2)].map((key) => box2[key]).find((value) => typeof value === "string" && value.trim());

    if (typeof pick === "string") return pick.trim();
  }

  return fallback;
}
