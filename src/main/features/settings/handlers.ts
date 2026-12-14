import type { ChannelHandlers } from "../../ipc/router.ts";
import type { ISettingsService } from "./service.ts";

/** The `settings:*` channels (roles checked by the router). */
export function createSettingsHandlers(
  service: ISettingsService
): Pick<ChannelHandlers, "settings:get"> {
  return {
    "settings:get": () => service.get(),
  };
}
