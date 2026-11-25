import {
  useEffect,
  useMemo,
  useState,
} from "react";

import type {
  MenuBranding,
} from "@onsetway/menu-renderer";

import {
  brandingOf,
  publicMenu,
} from "./guest-api";

/*
 * ==========================================
 * THE TRACKER PAGE IN THE RESTAURANT'S LOOK
 * ==========================================
 *
 * Like the table's pager, the order page wears
 * the restaurant's menu branding (logo, colours,
 * fonts):
 * 1. the tracker reply's own `branding` (the
 *    proposed field, kiosk-tracking §11);
 * 2. else the branch's public menu, by the
 *    reply's `branch_code` or the link's ?b=;
 * 3. else the menus' default look.
 * While the branch menu loads the page waits
 * (`ready` false), so the default look never
 * flashes before the real one.
 */
export interface TrackerLook {
  branding: MenuBranding;
  restaurantName: string;
  ready: boolean;
}

const looks = new Map<string, { branding: unknown; restaurantName: string }>();

export function trackerLookSource(reply: { branding?: unknown; branch_code?: string | null } | null, linkCode: string | null): { kind: "reply" } | { kind: "branch"; code: string } | { kind: "default" } {
  if (reply?.branding && typeof reply.branding === "object") return { kind: "reply" };

  const code = (reply?.branch_code ?? "").trim() || (linkCode ?? "").trim();

  return code ? { kind: "branch", code } : { kind: "default" };
}

export function useTrackerLook(reply: { branding?: unknown; branch_code?: string | null; restaurant_name?: string | null } | null, linkCode: string | null): TrackerLook {
  const source = trackerLookSource(reply, linkCode);
  const code = source.kind === "branch" ? source.code : null;
  const [loaded, setLoaded] = useState<{ code: string; branding: unknown; restaurantName: string } | null>(null);
  const kept = code ? looks.get(code) : undefined;
  const current = code ? (loaded?.code === code ? loaded : kept ? { code, ...kept } : null) : null;
  const missing = Boolean(code) && !current;

  useEffect(() => {
    if (!code || !missing) return;

    let stop = false;

    publicMenu(code, null)
      .then((menu) => {
        const look = { branding: menu.branding, restaurantName: menu.restaurant_name };

        looks.set(code, look);
        if (!stop) setLoaded({ code, ...look });
      })
      // no menu for this code: the default look
      .catch(() => !stop && setLoaded({ code, branding: null, restaurantName: "" }));

    return () => {
      stop = true;
    };
  }, [code, missing]);

  const raw = source.kind === "reply" ? reply?.branding : (current?.branding ?? null);
  // the reply comes again every few seconds: rebuild the look only when it changes
  const rawKey = raw ? JSON.stringify(raw) : "";
  const branding = useMemo(() => brandingOf(rawKey ? JSON.parse(rawKey) : null), [rawKey]);
  const ready = source.kind !== "branch" || Boolean(current);
  const restaurantName = (reply?.restaurant_name ?? "").trim() || (current?.restaurantName ?? "");

  return { branding, restaurantName, ready };
}
