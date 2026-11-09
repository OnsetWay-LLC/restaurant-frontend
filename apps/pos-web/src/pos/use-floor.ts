import {
  useEffect,
  useState,
} from "react";

import {
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  getAccessToken,
} from "@onsetway/auth";

import {
  APP_API_CONFIG,
} from "../config/api.config";

import {
  getFloor,
} from "./pos-api";

import type {
  Floor,
} from "./pos-types";

import {
  openSnapshotStream,
} from "./sse";

/*
 * ==========================================
 * THE FLOOR, LIVE (§3.1, §9)
 * ==========================================
 *
 * GET /pos/tables/floor, then snapshots from
 * the floor stream (polling every 5 s while
 * the stream is down).
 */
export const floorKey = (branchId: string) => ["pos", "floor", branchId] as const;

export function useLiveFloor(branchId: string) {
  const queryClient = useQueryClient();
  const [live, setLive] = useState(false);

  const query = useQuery({ queryKey: floorKey(branchId), queryFn: () => getFloor(branchId), staleTime: 60_000 });

  useEffect(() => {
    const url = `${APP_API_CONFIG.baseURL.replace(/\/$/, "")}/pos/stream/floor?branch_id=${encodeURIComponent(branchId)}`;

    return openSnapshotStream<Floor>({
      url,
      eventName: "floor",
      token: getAccessToken,
      onSnapshot: (floor) => queryClient.setQueryData(floorKey(branchId), floor),
      poll: () => getFloor(branchId),
      onLive: setLive,
    });
  }, [branchId, queryClient]);

  return { ...query, live };
}

