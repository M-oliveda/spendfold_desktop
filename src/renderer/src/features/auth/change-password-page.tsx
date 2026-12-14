import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button.tsx";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card.tsx";

import { AuthLayout } from "./auth-layout.tsx";
import { ChangePasswordForm } from "./change-password-form.tsx";
import { useLock, useSessionUser } from "./hooks.ts";

/**
 * The forced password change after a temporary password (MASTERPLAN 4.5).
 * Nothing else is reachable until it is done; locking is the way out.
 */
export function ChangePasswordPage(): React.JSX.Element | null {
  const { t } = useTranslation();
  const user = useSessionUser();
  const lock = useLock();
  if (user === undefined) {
    return null;
  }
  return (
    <AuthLayout>
      <Card>
        <CardHeader>
          <CardTitle>{t("app:changePassword.title")}</CardTitle>
          <CardDescription>
            {t("app:changePassword.forcedDescription", {
              name: user.displayName,
            })}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ChangePasswordForm
            username={user.username}
            currentLabel={t("app:changePassword.temporary")}
            onChanged={() => undefined}
            actions={
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  lock.mutate();
                }}
              >
                {t("app:menu.lock")}
              </Button>
            }
          />
        </CardContent>
      </Card>
    </AuthLayout>
  );
}
