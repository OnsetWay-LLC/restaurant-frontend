/*
 * ==========================================
 * NOTIFICATIONS (contract N-1)
 * ==========================================
 *
 * The server never sends a sentence: every
 * notification is a `type` + `params`, and the
 * screen writes it in the user's language
 * (notifications namespace). Ids are the
 * notification as seen by this user.
 */
export const NOTIFICATION_CATEGORIES = [
  "approvals",
  "my_requests",
  "attendance",
  "payroll",
  "performance",
  "documents",
  "inventory",
  "transfers",
  "accounting",
  "security",
  "announcements",
] as const;

export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];

export type NotificationPriority = "urgent" | "action" | "info";

export interface NotificationDto {
  id: string;
  type: string;
  category: NotificationCategory;
  priority: NotificationPriority;
  params: Record<string, unknown> | null;
  entity: { kind: string; id: string; label?: string | null } | null;
  branch: { id: string; name: string } | null;
  actor: { user_id: string; name: string; avatar_url: string | null } | null;
  group: { key: string; count: number } | null;
  is_read: boolean;
  read_at: string | null;
  resolved_at: string | null;
  archived_at: string | null;
  created_at: string;
}

export interface AppNotification {
  id: string;
  type: string;
  category: NotificationCategory;
  priority: NotificationPriority;
  params: Record<string, unknown>;
  entity: { kind: string; id: string; label: string | null } | null;
  branch: { id: string; name: string } | null;
  actor: { userId: string; name: string; avatarUrl: string | null } | null;
  /*
   * 1 when not grouped.
   */
  groupCount: number;
  read: boolean;
  resolved: boolean;
  createdAt: string;
}

export interface NotificationPageDto {
  items: NotificationDto[];
  next_cursor: string | null;
}

export interface NotificationCountsDto {
  all: number;
  unread: number;
  read: number;
  urgent: number;
  action_pending: number;
  by_category: Partial<Record<NotificationCategory, number>>;
}

export interface NotificationCounts {
  all: number;
  unread: number;
  read: number;
  urgent: number;
  actionPending: number;
  byCategory: Partial<Record<NotificationCategory, number>>;
}

export type NotificationStatusFilter = "all" | "unread" | "read";

export interface NotificationFilters {
  status?: NotificationStatusFilter;
  priority?: NotificationPriority;
  category?: NotificationCategory | readonly NotificationCategory[];
  q?: string;
  branchId?: string;
  from?: string;
  to?: string;
}

// ---------- preferences ----------
export interface CategoryPreferenceDto {
  category: NotificationCategory;
  in_app: boolean;
  email: boolean;
  push: boolean;
  available?: { email: boolean; push: boolean };
  locked?: string[];
}

export interface NotificationPreferencesDto {
  categories: CategoryPreferenceDto[];
  muted_types: string[];
  quiet_hours: { enabled: boolean; from: string | null; to: string | null };
}

export interface CategoryPreference {
  category: NotificationCategory;
  inApp: boolean;
  email: boolean;
  push: boolean;
  emailAvailable: boolean;
  pushAvailable: boolean;
  locked: string[];
}

export interface NotificationPreferences {
  categories: CategoryPreference[];
  mutedTypes: string[];
  quietHours: { enabled: boolean; from: string | null; to: string | null };
}

export interface UpdatePreferencesDto {
  categories?: { category: NotificationCategory; in_app?: boolean; email?: boolean; push?: boolean }[];
  muted_types?: string[];
  quiet_hours?: { enabled: boolean; from?: string | null; to?: string | null };
}
