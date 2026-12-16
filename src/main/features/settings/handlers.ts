import type { ChannelHandlers } from "../../ipc/router.ts";
import type { ISettingsService } from "./service.ts";

/** Opens the data folder in the system's file manager. */
export type OpenDataFolder = () => Promise<void>;

/** The `settings:*` channels (roles checked by the router). */
export function createSettingsHandlers(
  service: ISettingsService,
  openDataFolder: OpenDataFolder
): Pick<
  ChannelHandlers,
  "settings:get" | "settings:update" | "settings:openDataFolder"
> {
  return {
    "settings:get": () => service.get(),
    "settings:update": (input) => service.update(input),
    "settings:openDataFolder": async () => {
      await openDataFolder();
      return null;
    },
  };
}
