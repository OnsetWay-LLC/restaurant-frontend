import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  createAnnouncement,
  listAnnouncements,
  withdrawAnnouncement,
} from "./announcements.api";

import type {
  CreateAnnouncementDto,
} from "./announcements.types";

export const announcementsKeys = {
  all: ["notifications", "announcements"] as const,
  list: (page: number, limit: number, includeWithdrawn: boolean) =>
    ["notifications", "announcements", page, limit, includeWithdrawn] as const,
};

export function useAnnouncements(page: number, limit: number, includeWithdrawn: boolean) {
  return useQuery({
    queryKey: announcementsKeys.list(page, limit, includeWithdrawn),
    queryFn: () => listAnnouncements(page, limit, includeWithdrawn),
    placeholderData: keepPreviousData,
  });
}

/*
 * Sending one also lands in the sender's own
 * bell when they are in the audience: the
 * notifications refresh too.
 */
export function useCreateAnnouncement() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (body: CreateAnnouncementDto) => createAnnouncement(body),
    onSuccess: () => client.invalidateQueries({ queryKey: ["notifications"] }),
  });
}

export function useWithdrawAnnouncement() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => withdrawAnnouncement(id),
    onSuccess: () => client.invalidateQueries({ queryKey: ["notifications"] }),
  });
}
