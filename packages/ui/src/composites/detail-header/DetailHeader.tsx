import {
  useContext,
  type ReactNode,
} from "react";

import {
  PageGuideContext,
} from "../page-guide/PageGuide";

import {
  ArrowLeft,
} from "lucide-react";

import {
  Avatar,
} from "../../components/avatar";

import {
  Skeleton,
} from "../../components/skeleton";

import {
  cn,
} from "../../lib/cn";

/*
 * ==========================================
 * DETAIL HEADER
 * ==========================================
 *
 *  ← Users
 *  (AS)  Ahmad Saleh   [Active]        [Actions]
 *        @ahmad · ahmad@example.com
 *        [🔒 Locked until 10:45] [🛡 2FA on]
 *
 * - `back` is rendered as given (a router
 *   <Link> in apps), so this stays router-free
 * - actions wrap under the title on phones
 * - `isLoading` keeps the same shape, so the
 *   page does not jump when data arrives
 */
export interface DetailHeaderProps {
  title: ReactNode;

  /*
   * Name used for the avatar initials.
   * Omit to hide the avatar.
   */
  avatarName?: string;

  avatarSrc?: string;

  /*
   * Small line under the title, e.g.
   * "@username · email".
   */
  subtitle?: ReactNode;

  /*
   * Next to the title, e.g. <StatusBadge>.
   */
  status?: ReactNode;

  /*
   * Row of extra badges (warnings, flags).
   */
  badges?: ReactNode;

  actions?: ReactNode;

  /*
   * Back link element, e.g.
   * <Link to="..">Users</Link>. Rendered with
   * a leading arrow (mirrored in RTL).
   */
  back?: ReactNode;

  isLoading?: boolean;

  className?: string;
}

export function DetailHeader({
  title,
  avatarName,
  avatarSrc,
  subtitle,
  status,
  badges,
  actions,
  back,
  isLoading = false,
  className,
}: DetailHeaderProps) {
  const routeGuide =
    useContext(PageGuideContext);

  return (
    <header className={cn("space-y-4", className)}>
      {back && (
        <div
          className="
            inline-flex
            items-center
            gap-1.5
            type-body-sm
            text-fg-secondary
            [&_a:hover]:text-fg
            [&_a]:transition-colors
          "
        >
          <ArrowLeft aria-hidden="true" className="size-4 rtl:rotate-180" />
          {back}
        </div>
      )}

      {/*
        * Actions wrap under the name when the
        * row gets too narrow (name never
        * squeezed).
        */}
      {/*
        * The title box: the same primary-colour
        * box as the list pages' PageHeader
        * (2026-11-17).
        */}
      <div
        className="
          page-header-box
          flex
          flex-wrap
          items-start
          justify-between
          gap-x-6
          gap-y-4
          rounded-card
          px-4
          py-4

          sm:px-6
          sm:py-5
        "
      >
        <div className="flex min-w-[min(100%,20rem)] flex-1 items-start gap-4">
          {avatarName !== undefined &&
            (isLoading ? (
              <Skeleton className="size-16 shrink-0 rounded-full" />
            ) : (
              <Avatar
                name={avatarName}
                src={avatarSrc}
                size="touch"
                className="size-16 type-section-title"
              />
            ))}

          <div className="min-w-0 space-y-1.5 pt-1">
            {isLoading ? (
              <>
                <Skeleton className="h-7 w-56 max-w-full" />
                <Skeleton className="h-4 w-40 max-w-full" />
              </>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  <h1
                    className="
                      min-w-0
                      break-words
                      type-page-title
                      font-semibold
                      text-fg
                    "
                  >
                    {title}
                  </h1>

                  {routeGuide}

                  {status}
                </div>

                {subtitle && (
                  <p className="type-body-sm text-fg-secondary">{subtitle}</p>
                )}

                {badges && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">{badges}</div>
                )}
              </>
            )}
          </div>
        </div>

        {actions && !isLoading && (
          <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
        )}
      </div>
    </header>
  );
}
