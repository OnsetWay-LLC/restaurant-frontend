import {
  useEffect,
  useState,
} from "react";

const STORAGE_KEY =
  "onsetway:restaurant:sidebar-collapsed";

export function useSidebarState() {
  const [
    isCollapsed,
    setIsCollapsed,
  ] = useState(() => {
    if (
      typeof window ===
      "undefined"
    ) {
      return false;
    }

    return (
      window.localStorage.getItem(
        STORAGE_KEY,
      ) === "true"
    );
  });

  useEffect(() => {
    window.localStorage.setItem(
      STORAGE_KEY,
      String(
        isCollapsed,
      ),
    );
  }, [isCollapsed]);

  return {
    isCollapsed,

    setIsCollapsed,

    toggleSidebar() {
      setIsCollapsed(
        (current) =>
          !current,
      );
    },
  };
}