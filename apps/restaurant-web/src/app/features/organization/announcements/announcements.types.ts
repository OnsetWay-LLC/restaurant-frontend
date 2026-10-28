/*
 * Announcements (contract N-5 §3).
 */
export type AudienceType = "all" | "branches" | "roles";

export interface AnnouncementDto {
  id: string;
  title: string;
  body: string;
  audience_type: AudienceType;
  branch_ids: string[];
  role_ids: string[];
  recipients_count: number;
  created_by: string;
  created_by_name: string;
  created_at: string;
  withdrawn_at: string | null;
  withdrawn_by: string | null;
}

export interface AnnouncementPageDto {
  items: AnnouncementDto[];
  page: number;
  limit: number;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  audience: AudienceType;
  branchIds: string[];
  roleIds: string[];
  recipients: number;
  createdBy: string;
  createdByName: string;
  createdAt: string;
  withdrawnAt: string | null;
}

export interface CreateAnnouncementDto {
  title: string;
  body: string;
  audience_type: AudienceType;
  branch_ids?: string[];
  role_ids?: string[];
}

export const TITLE_MAX = 120;

export const BODY_MAX = 2000;
