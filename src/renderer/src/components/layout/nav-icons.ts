import {
  ChartColumnIcon,
  CircleHelpIcon,
  FolderTreeIcon,
  ReceiptIcon,
  InfoIcon,
  LayoutDashboardIcon,
  ScrollTextIcon,
  SettingsIcon,
  TagsIcon,
  UsersIcon,
} from "lucide-react";

import type { NavRouteId } from "@shared/navigation.ts";
import type { LucideIcon } from "lucide-react";

/** The icon of each screen in the sidebar and the command palette. */
export const NAV_ICONS: Readonly<Record<NavRouteId, LucideIcon>> = {
  dashboard: LayoutDashboardIcon,
  expenses: ReceiptIcon,
  families: FolderTreeIcon,
  classes: TagsIcon,
  reports: ChartColumnIcon,
  users: UsersIcon,
  audit: ScrollTextIcon,
  settings: SettingsIcon,
  help: CircleHelpIcon,
  about: InfoIcon,
};
