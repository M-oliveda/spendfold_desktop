import { KeyRoundIcon, LockIcon, UserRoundIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { useAppInfo } from "@/app/use-app-info.ts";
import { Button } from "@/components/ui/button.tsx";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog.tsx";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu.tsx";
import { Kbd } from "@/components/ui/kbd.tsx";
import { showToast } from "@/components/ui/toast.tsx";
import { ChangePasswordForm } from "@/features/auth/change-password-form.tsx";
import { useLock, useSessionUser } from "@/features/auth/hooks.ts";
import { shortcutLabel } from "@shared/shortcuts.ts";

/**
 * The signed-in account in the header: name and role, "Change password"
 * (owner decision, Phase 5) and Lock (⌘L / Ctrl+L also locks, from the
 * native menu).
 */
export function UserMenu(): React.JSX.Element | null {
  const { t } = useTranslation();
  const user = useSessionUser();
  const lock = useLock();
  const { data: info } = useAppInfo();
  const [changing, setChanging] = useState(false);
  if (user === undefined) {
    return null;
  }
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon"
              aria-label={t("app:userMenu.label", { name: user.displayName })}
            />
          }
        >
          <UserRoundIcon aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className="w-56"
        >
          <DropdownMenuGroup>
            <DropdownMenuLabel className="flex flex-col gap-0.5">
              <span className="text-sm font-medium text-foreground">
                {user.displayName}
              </span>
              <span>{t(`common:role.${user.role}`)}</span>
            </DropdownMenuLabel>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={() => {
              setChanging(true);
            }}
          >
            <KeyRoundIcon aria-hidden="true" />
            {t("app:userMenu.changePassword")}
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => {
              lock.mutate();
            }}
          >
            <LockIcon aria-hidden="true" />
            <span className="flex-1">{t("app:menu.lock")}</span>
            {info === undefined ? null : (
              <Kbd>{shortcutLabel("lock", info.platform)}</Kbd>
            )}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog
        open={changing}
        onOpenChange={setChanging}
      >
        <DialogContent closeLabel={t("app:dialog.close")}>
          <DialogHeader>
            <DialogTitle>{t("app:changePassword.title")}</DialogTitle>
            <DialogDescription>
              {t("app:changePassword.description")}
            </DialogDescription>
          </DialogHeader>
          <ChangePasswordForm
            username={user.username}
            currentLabel={t("app:account.currentPassword")}
            onChanged={() => {
              setChanging(false);
              showToast({
                type: "success",
                title: t("app:changePassword.done"),
              });
            }}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
