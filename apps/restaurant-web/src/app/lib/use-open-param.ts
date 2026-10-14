import {
  useSearchParams,
} from "react-router-dom";

/*
 * ?open=<id> — the item a notification points
 * to (lists open it, or scroll to it and
 * highlight it).
 */
export function useOpenParam(): string | null {
  const [
    searchParams,
  ] =
    useSearchParams();

  return searchParams.get("open");
}
