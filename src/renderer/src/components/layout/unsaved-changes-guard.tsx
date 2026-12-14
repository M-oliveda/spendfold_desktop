import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useBlocker } from "react-router";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog.tsx";

/** Props of {@link UnsavedChangesGuard}. */
export interface IUnsavedChangesGuardProps {
  /** `true` while the form has changes that are not saved. */
  readonly when: boolean;
}

/**
 * Asks before leaving a form with unsaved changes (MASTERPLAN 4.6; replaces
 * SaGip's "¿Desea salir?"). Leaving the screen inside the app is held by
 * React Router's `useBlocker` and confirmed here; closing, quitting or
 * reloading the window is held by `beforeunload`, and main asks with a
 * native dialog (src/main/app/unload-guard.ts). Forms render this from
 * Phase 5 on.
 */
export function UnsavedChangesGuard({
  when,
}: IUnsavedChangesGuardProps): React.JSX.Element | null {
  const { t } = useTranslation();
  const blocker = useBlocker(when);

  useEffect(() => {
    if (!when) {
      return undefined;
    }
    const hold = (event: BeforeUnloadEvent): void => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", hold);
    return () => {
      window.removeEventListener("beforeunload", hold);
    };
  }, [when]);

  if (blocker.state !== "blocked") {
    return null;
  }
  return (
    <AlertDialog
      open
      onOpenChange={blocker.reset}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("app:unsaved.message")}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("app:unsaved.detail")}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("app:unsaved.stay")}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={blocker.proceed}
          >
            {t("app:unsaved.leave")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
