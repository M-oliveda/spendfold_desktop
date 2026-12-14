import { useSessionUser } from "@/features/auth/hooks.ts";
import { hasRole } from "@shared/roles.ts";

import { NotFoundPage } from "./not-found-page.tsx";

import type { Role } from "@shared/roles.ts";
import type { ReactNode } from "react";

/** Props of {@link RequireRole}. */
export interface IRequireRoleProps {
  readonly minRole: Role;
  readonly children: ReactNode;
}

/**
 * Shows a screen only to accounts with `minRole` or more (MASTERPLAN 4.5);
 * others get the not-found screen, as if it did not exist. Main checks the
 * role again on every call: this only keeps the page honest.
 */
export function RequireRole({
  minRole,
  children,
}: IRequireRoleProps): React.JSX.Element {
  const user = useSessionUser();
  return user !== undefined && hasRole(user.role, minRole) ? (
    <>{children}</>
  ) : (
    <NotFoundPage />
  );
}
