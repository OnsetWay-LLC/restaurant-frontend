import type {
  NavigationItem,
  PermissionKey,
} from "./navigation.types";

export function filterNavigationByPermissions(
  navigation:
    NavigationItem[],

  permissions:
    ReadonlySet<PermissionKey>,
) {
  return navigation
    .map((item) => {
      const children =
        item.children?.filter(
          (child) =>
            !child.permission ||
            permissions.has(
              child.permission,
            ),
        );

      const hasItemPermission =
        !item.permission ||
        permissions.has(
          item.permission,
        );

      /*
       * Parent dropdown:
       * لو الـparent permission موجودة
       * لكن كل children ممنوعين،
       * ما نظهر dropdown فاضية.
       */
      if (item.children) {
        if (
          !hasItemPermission ||
          !children?.length
        ) {
          return null;
        }

        return {
          ...item,
          children,
        };
      }

      /*
       * Direct item.
       */
      if (
        !hasItemPermission
      ) {
        return null;
      }

      return item;
    })
    .filter(
      (
        item,
      ): item is NavigationItem =>
        item !== null,
    );
}