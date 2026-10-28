import {
  z,
} from "zod";

import {
  BODY_MAX,
  TITLE_MAX,
  type Announcement,
  type AnnouncementDto,
  type AudienceType,
  type CreateAnnouncementDto,
} from "./announcements.types";

export function mapAnnouncement(dto: AnnouncementDto): Announcement {
  return {
    id: dto.id,
    title: dto.title,
    body: dto.body,
    audience: dto.audience_type,
    branchIds: dto.branch_ids ?? [],
    roleIds: dto.role_ids ?? [],
    recipients: dto.recipients_count ?? 0,
    createdBy: dto.created_by,
    createdByName: dto.created_by_name,
    createdAt: dto.created_at,
    withdrawnAt: dto.withdrawn_at,
  };
}

/*
 * The new-announcement form. Messages = keys
 * in restaurant/notifications.
 */
export const announcementSchema = z
  .object({
    title: z.string().trim().min(1, "announcements.errors.title").max(TITLE_MAX, "announcements.errors.titleMax"),
    body: z.string().trim().min(1, "announcements.errors.body").max(BODY_MAX, "announcements.errors.bodyMax"),
    audience: z.enum(["all", "branches", "roles"]),
    branchIds: z.array(z.string()),
    roleIds: z.array(z.string()),
  })
  .refine((values) => values.audience !== "branches" || values.branchIds.length > 0, {
    path: ["branchIds"],
    message: "announcements.errors.branches",
  })
  .refine((values) => values.audience !== "roles" || values.roleIds.length > 0, {
    path: ["roleIds"],
    message: "announcements.errors.roles",
  });

export type AnnouncementValues = z.infer<typeof announcementSchema>;

/*
 * Only the list that goes with the chosen
 * audience is sent.
 */
export function buildAnnouncementRequest(values: AnnouncementValues): CreateAnnouncementDto {
  const request: CreateAnnouncementDto = {
    title: values.title.trim(),
    body: values.body.trim(),
    audience_type: values.audience,
  };

  if (values.audience === "branches") request.branch_ids = values.branchIds;
  if (values.audience === "roles") request.role_ids = values.roleIds;

  return request;
}

/*
 * Who may send to whom: "everyone" and "roles"
 * need the permission on the whole
 * restaurant; anyone with it on a branch can
 * write to their branches.
 */
export function allowedAudiences(wholeRestaurant: boolean): AudienceType[] {
  return wholeRestaurant ? ["all", "branches", "roles"] : ["branches"];
}

/*
 * The withdraw button: on my own, or on any
 * when my permission covers the whole
 * restaurant; never twice.
 */
export function canWithdraw(a: Pick<Announcement, "createdBy" | "withdrawnAt">, me: string | null, wholeRestaurant: boolean): boolean {
  return !a.withdrawnAt && (wholeRestaurant || (me !== null && a.createdBy === me));
}
