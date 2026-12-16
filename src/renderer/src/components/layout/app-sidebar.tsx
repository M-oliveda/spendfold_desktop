import { WalletIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { NavLink, useLocation } from "react-router";

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar.tsx";
import { useSessionUser } from "@/features/auth/hooks.ts";
import { navLabelKey, visibleRoutes } from "@shared/navigation.ts";

import { NAV_ICONS } from "./nav-icons.ts";

import type { NavRoute } from "@shared/navigation.ts";

function NavItems({
  routes,
}: {
  readonly routes: readonly NavRoute[];
}): React.JSX.Element {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  return (
    <SidebarMenu>
      {routes.map((route) => {
        const Icon = NAV_ICONS[route.id];
        const label = t(`common:${navLabelKey(route.id)}`);
        return (
          <SidebarMenuItem key={route.id}>
            <SidebarMenuButton
              isActive={pathname === route.path}
              tooltip={label}
              render={
                <NavLink
                  to={route.path}
                  end
                />
              }
            >
              <Icon aria-hidden="true" />
              <span>{label}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        );
      })}
    </SidebarMenu>
  );
}

/**
 * The app's sidebar (MASTERPLAN 4.6): the built screens from
 * `src/shared/navigation.ts` that the account's role may open, collapsible
 * to icons.
 */
export function AppSidebar(): React.JSX.Element {
  const { t } = useTranslation();
  const user = useSessionUser();
  const routes = visibleRoutes(user?.role);
  const admin = routes.filter((route) => route.group === "admin");
  return (
    <Sidebar
      collapsible="icon"
      aria-label={t("app:shell.navigation")}
    >
      <SidebarHeader>
        <div className="flex h-8 items-center gap-2 px-2 group-data-[collapsible=icon]:px-0">
          <WalletIcon
            aria-hidden="true"
            className="size-4 shrink-0 text-sidebar-primary"
          />
          <span className="truncate font-heading text-sm font-semibold group-data-[collapsible=icon]:sr-only">
            {t("common:appName")}
          </span>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <NavItems
              routes={routes.filter((route) => route.group === "main")}
            />
          </SidebarGroupContent>
        </SidebarGroup>
        {admin.length === 0 ? null : (
          <SidebarGroup>
            <SidebarGroupLabel>{t("common:navGroup.admin")}</SidebarGroupLabel>
            <SidebarGroupContent>
              <NavItems routes={admin} />
            </SidebarGroupContent>
          </SidebarGroup>
        )}
        <SidebarGroup className="mt-auto">
          <SidebarGroupContent>
            <NavItems
              routes={routes.filter((route) => route.group === "app")}
            />
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel>{t("common:navGroup.help")}</SidebarGroupLabel>
          <SidebarGroupContent>
            <NavItems
              routes={routes.filter((route) => route.group === "help")}
            />
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}
