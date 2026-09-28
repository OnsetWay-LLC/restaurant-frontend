import {
  createContext,
  useContext,
  useEffect,
} from "react";

/*
 * ==========================================
 * PAGE TITLE → BREADCRUMB
 * ==========================================
 *
 * A detail page can replace the last
 * breadcrumb ("User profile") with the real
 * name ("Ahmad Saleh"):
 *
 *   usePageTitle(user?.fullName);
 *
 * Cleared automatically when the page leaves.
 */
export const PageTitleContext =
  createContext<(title: string | null) => void>(() => undefined);

export function usePageTitle(title: string | null | undefined): void {
  const setTitle = useContext(PageTitleContext);

  useEffect(() => {
    setTitle(title ?? null);

    return () => setTitle(null);
  }, [title, setTitle]);
}
