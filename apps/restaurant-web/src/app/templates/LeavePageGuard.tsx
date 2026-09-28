import {
  useEffect,
} from "react";

import {
  useBlocker,
} from "react-router-dom";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  ConfirmDialog,
} from "@onsetway/ui";

/*
 * ==========================================
 * LEAVE PAGE GUARD
 * ==========================================
 *
 * While `when` is true (unsaved changes):
 * - leaving inside the app (sidebar, Back,
 *   a link) asks first
 * - closing / reloading the tab gets the
 *   browser's own "Leave site?" prompt
 *
 * Same words as the side-panel guard
 * (common overlay.*).
 */
export function LeavePageGuard({
  when,
}: {
  when: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "common",
    );

  const blocker =
    useBlocker(
      ({ currentLocation, nextLocation }) =>
        when &&
        currentLocation.pathname !==
          nextLocation.pathname,
    );

  useEffect(() => {
    if (!when) {
      return;
    }

    const handler = (
      event: BeforeUnloadEvent,
    ) => {
      event.preventDefault();
    };

    window.addEventListener(
      "beforeunload",
      handler,
    );

    return () =>
      window.removeEventListener(
        "beforeunload",
        handler,
      );
  }, [when]);

  return (
    <ConfirmDialog
      open={
        blocker.state ===
        "blocked"
      }
      onOpenChange={(open) => {
        if (
          !open &&
          blocker.state ===
            "blocked"
        ) {
          blocker.reset();
        }
      }}
      title={t(
        "overlay.unsavedTitle",
      )}
      description={t(
        "overlay.unsavedDescription",
      )}
      cancelLabel={t(
        "overlay.keepEditing",
      )}
      confirmLabel={t(
        "overlay.discard",
      )}
      onConfirm={() => {
        if (
          blocker.state ===
          "blocked"
        ) {
          blocker.proceed();
        }
      }}
    />
  );
}
