/*
 * ==========================================
 * UNIFIED ERROR PAGES
 * ==========================================
 *
 * One design for every full-page error in
 * every staff app. Prefer <ErrorPage kind />;
 * the named pages are thin wrappers.
 */
export {
  ErrorPage,
} from "./components/ErrorPage";

export type {
  ErrorPageProps,
} from "./components/ErrorPage";

export {
  ErrorPageLayout,
  StatusPageFrame,
} from "./components/ErrorPageLayout";

export type {
  ErrorPageLayoutProps,
  ErrorPageBaseProps,
} from "./components/ErrorPageLayout";

export {
  FullPageLoader,
} from "./components/FullPageLoader";

export type {
  FullPageLoaderProps,
} from "./components/FullPageLoader";

export {
  APP_LAUNCHER_HREF,
  ERROR_PAGE_CATALOG,
  ERROR_PAGE_KINDS,
} from "./error-page-catalog";

export type {
  ErrorPageAction,
  ErrorPageDefinition,
  ErrorPageKind,
} from "./error-page-catalog";

export {
  errorPageKindFromError,
  errorReferenceFromError,
} from "./error-page-kind";

export {
  NotFoundPage,
} from "./pages/NotFoundPage";

export {
  ForbiddenPage,
} from "./pages/ForbiddenPage";

export {
  NoAppAccessPage,
} from "./pages/NoAppAccessPage";

export {
  NoApplicationsPage,
} from "./pages/NoApplicationsPage";

export {
  ServerErrorPage,
} from "./pages/ServerErrorPage";

export {
  ServiceUnavailablePage,
} from "./pages/ServiceUnavailablePage";

export {
  OfflinePage,
} from "./pages/OfflinePage";

export {
  RouteErrorPage,
} from "./pages/RouteErrorPage";
