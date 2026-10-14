import {
  createContext,
  useContext,
  type ReactNode,
} from "react";

/*
 * Who is looking at the notifications (the
 * signed-in user's id). A few types go both to
 * the person they are about and to the admins
 * — "an account was locked" opens the locked
 * user's own security page for them, and the
 * user in the admin screens for the others.
 */
const NotificationViewerContext =
  createContext<string | null>(null);

export function NotificationViewerProvider({
  viewerId,
  children,
}: {
  viewerId?: string | null;
  children: ReactNode;
}) {
  return (
    <NotificationViewerContext.Provider value={viewerId ?? null}>
      {children}
    </NotificationViewerContext.Provider>
  );
}

export function useNotificationViewer(): string | null {
  return useContext(NotificationViewerContext);
}
