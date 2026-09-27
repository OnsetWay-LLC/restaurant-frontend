import type {
  ComponentPropsWithoutRef,
  ReactNode,
} from "react";

import * as TabsPrimitive
  from "@radix-ui/react-tabs";

import {
  cn,
} from "../../lib/cn";

/*
 * ==========================================
 * TABS
 * ==========================================
 *
 * Radix Tabs: arrow keys move between tabs
 * (mirrored in RTL via `dir`), Home/End jump,
 * correct ARIA roles.
 *
 * <Tabs value={tab} onValueChange={setTab} dir="rtl">
 *   <TabsList aria-label="User sections">
 *     <TabsTrigger value="general">General</TabsTrigger>
 *     <TabsTrigger value="roles" count={3}>Roles</TabsTrigger>
 *   </TabsList>
 *   <TabsContent value="general">…</TabsContent>
 * </Tabs>
 *
 * Keeping the tab in the URL (?tab=) is the
 * page's job, not this component's.
 */
export const Tabs = TabsPrimitive.Root;

export function TabsList({
  className,
  ...props
}: ComponentPropsWithoutRef<typeof TabsPrimitive.List>) {
  return (
    <TabsPrimitive.List
      className={cn(
        /*
         * Scrolls sideways on narrow screens
         * instead of wrapping.
         */
        "flex max-w-full items-end gap-1 overflow-x-auto border-b border-border",
        "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        className,
      )}
      {...props}
    />
  );
}

export interface TabsTriggerProps
  extends ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger> {
  icon?: ReactNode;

  /*
   * Small counter, e.g. number of roles.
   */
  count?: number;
}

export function TabsTrigger({
  className,
  icon,
  count,
  children,
  ...props
}: TabsTriggerProps) {
  return (
    <TabsPrimitive.Trigger
      className={cn(
        "group relative inline-flex h-11 shrink-0 items-center gap-2 whitespace-nowrap px-3",
        "type-body-sm font-medium text-fg-secondary transition-colors",
        "hover:text-fg",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-inset rounded-t-button",
        "data-[state=active]:text-fg",
        /*
         * Active underline.
         */
        "after:absolute after:inset-x-2 after:-bottom-px after:h-0.5 after:rounded-full after:bg-transparent",
        "data-[state=active]:after:bg-brand-primary",
        "disabled:pointer-events-none disabled:opacity-50",
        className,
      )}
      {...props}
    >
      {icon && (
        <span aria-hidden="true" className="inline-flex [&>svg]:size-4">
          {icon}
        </span>
      )}

      {children}

      {count !== undefined && (
        <span
          className="
            inline-flex
            min-w-5
            items-center
            justify-center
            rounded-chip
            bg-surface-muted
            px-1.5
            type-caption
            font-semibold
            text-fg-secondary
            group-data-[state=active]:bg-brand-soft
            group-data-[state=active]:text-brand-primary
          "
        >
          {count}
        </span>
      )}
    </TabsPrimitive.Trigger>
  );
}

export function TabsContent({
  className,
  ...props
}: ComponentPropsWithoutRef<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      className={cn("pt-6 focus-visible:outline-none", className)}
      {...props}
    />
  );
}
