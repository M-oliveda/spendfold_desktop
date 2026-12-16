import {
  EllipsisIcon,
  KeyRoundIcon,
  PencilIcon,
  RotateCcwIcon,
  UserCheckIcon,
  UserPlusIcon,
  UserXIcon,
} from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { useAppInfo } from "@/app/use-app-info.ts";
import { Alert, AlertDescription } from "@/components/ui/alert.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Button } from "@/components/ui/button.tsx";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card.tsx";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table.tsx";
import { useSessionUser } from "@/features/auth/hooks.ts";
import { ErrorHelpLink } from "@/features/help/error-help-link.tsx";
import { errorCodeOf } from "@/lib/errors.ts";
import { formatDateTime } from "@shared/dates.ts";

import { DeactivateDialog, RecoveryKeyDialog } from "./account-dialogs.tsx";
import { useUsers } from "./hooks.ts";
import {
  CreateUserDialog,
  EditUserDialog,
  TemporaryPasswordDialog,
} from "./user-dialogs.tsx";

import type { UserRow } from "@shared/schemas/users.ts";

/** Which dialog of the screen is open. */
type OpenDialog =
  | { readonly kind: "create" }
  | { readonly kind: "recovery" }
  | {
      readonly kind: "edit" | "reset" | "activate" | "deactivate";
      readonly user: UserRow;
    };

function RowActions({
  user,
  isSelf,
  open,
}: {
  readonly user: UserRow;
  readonly isSelf: boolean;
  readonly open: (dialog: OpenDialog) => void;
}): React.JSX.Element {
  const { t } = useTranslation();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("app:users.actions", { username: user.username })}
          />
        }
      >
        <EllipsisIcon aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          onClick={() => {
            open({ kind: "edit", user });
          }}
        >
          <PencilIcon aria-hidden="true" />
          {t("app:users.edit.action")}
        </DropdownMenuItem>
        {isSelf ? null : user.isActive ? (
          <>
            <DropdownMenuItem
              onClick={() => {
                open({ kind: "reset", user });
              }}
            >
              <RotateCcwIcon aria-hidden="true" />
              {t("app:users.reset.action")}
            </DropdownMenuItem>
            <DropdownMenuItem
              variant="destructive"
              onClick={() => {
                open({ kind: "deactivate", user });
              }}
            >
              <UserXIcon aria-hidden="true" />
              {t("app:users.deactivate.action")}
            </DropdownMenuItem>
          </>
        ) : (
          <DropdownMenuItem
            onClick={() => {
              open({ kind: "activate", user });
            }}
          >
            <UserCheckIcon aria-hidden="true" />
            {t("app:users.activate.action")}
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function UsersTable({
  users,
  open,
}: {
  readonly users: readonly UserRow[];
  readonly open: (dialog: OpenDialog) => void;
}): React.JSX.Element {
  const { t } = useTranslation();
  const self = useSessionUser();
  const { data: info } = useAppInfo();
  const locale = info?.regionalLocale ?? "en-US";
  return (
    <Table>
      <TableCaption className="sr-only">{t("app:users.caption")}</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead>{t("app:account.username")}</TableHead>
          <TableHead>{t("app:account.displayName")}</TableHead>
          <TableHead>{t("app:users.role")}</TableHead>
          <TableHead>{t("app:users.status")}</TableHead>
          <TableHead>{t("app:users.lastSignIn")}</TableHead>
          <TableHead>
            <span className="sr-only">{t("app:users.actionsColumn")}</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {users.map((user) => (
          <TableRow key={user.id}>
            <TableCell className="font-medium">{user.username}</TableCell>
            <TableCell>{user.displayName}</TableCell>
            <TableCell>
              <Badge variant={user.role === "ADMIN" ? "default" : "secondary"}>
                {t(`common:role.${user.role}`)}
              </Badge>
            </TableCell>
            <TableCell className="flex flex-wrap gap-1">
              {/* The success color fails AA contrast as a badge text. */}
              <Badge variant={user.isActive ? "secondary" : "outline"}>
                {t(user.isActive ? "app:users.active" : "app:users.inactive")}
              </Badge>
              {user.isActive && user.mustChangePassword ? (
                <Badge variant="outline">{t("app:users.mustChange")}</Badge>
              ) : null}
            </TableCell>
            <TableCell>
              {user.lastLoginAt === null
                ? t("app:users.never")
                : formatDateTime(user.lastLoginAt, locale)}
            </TableCell>
            <TableCell className="text-right">
              <RowActions
                user={user}
                isSelf={user.id === self?.id}
                open={open}
              />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/**
 * Users and roles (MASTERPLAN 4.6 `/users`, admin only): the accounts,
 * creating one, editing name and role, resetting a password, deactivating
 * and reactivating, and a new recovery key.
 */
export function UsersPage(): React.JSX.Element {
  const { t } = useTranslation();
  const users = useUsers();
  const [dialog, setDialog] = useState<OpenDialog | undefined>();
  const close = (): void => {
    setDialog(undefined);
  };

  function list(): React.JSX.Element {
    if (users.isPending) {
      return (
        <p
          role="status"
          className="flex items-center gap-2 text-sm text-muted-foreground"
        >
          <Spinner />
          {t("app:users.loading")}
        </p>
      );
    }
    if (users.isError) {
      return (
        <Alert variant="destructive">
          <AlertDescription className="flex flex-wrap items-center gap-3">
            {t(`errors:${errorCodeOf(users.error)}`)}
            <ErrorHelpLink code={errorCodeOf(users.error)} />
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                void users.refetch();
              }}
            >
              {t("app:users.retry")}
            </Button>
          </AlertDescription>
        </Alert>
      );
    }
    return (
      <UsersTable
        users={users.data}
        open={setDialog}
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-heading text-xl font-semibold">
          {t("common:nav.users")}
        </h1>
        <Button
          onClick={() => {
            setDialog({ kind: "create" });
          }}
        >
          <UserPlusIcon aria-hidden="true" />
          {t("app:users.create.action")}
        </Button>
      </div>
      {list()}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-sm">
            <KeyRoundIcon aria-hidden="true" />
            {t("app:users.recovery.title")}
          </CardTitle>
          <CardDescription>{t("app:users.recovery.intro")}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            variant="outline"
            onClick={() => {
              setDialog({ kind: "recovery" });
            }}
          >
            {t("app:users.recovery.action")}
          </Button>
        </CardContent>
      </Card>
      {dialog?.kind === "create" ? <CreateUserDialog onClose={close} /> : null}
      {dialog?.kind === "recovery" ? (
        <RecoveryKeyDialog onClose={close} />
      ) : null}
      {dialog?.kind === "edit" ? (
        <EditUserDialog
          user={dialog.user}
          onClose={close}
        />
      ) : null}
      {dialog?.kind === "reset" || dialog?.kind === "activate" ? (
        <TemporaryPasswordDialog
          user={dialog.user}
          mode={dialog.kind}
          onClose={close}
        />
      ) : null}
      {dialog?.kind === "deactivate" ? (
        <DeactivateDialog
          user={dialog.user}
          onClose={close}
        />
      ) : null}
    </div>
  );
}
