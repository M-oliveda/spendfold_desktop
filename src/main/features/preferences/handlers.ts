import type { ChannelHandlers } from "../../ipc/router.ts";
import type { IPreferencesService } from "./service.ts";

/** The `preferences:*` channels. */
export function createPreferencesHandlers(
  service: IPreferencesService
): Pick<ChannelHandlers, "preferences:get" | "preferences:update"> {
  return {
    "preferences:get": () => service.get(),
    "preferences:update": (patch) => service.update(patch),
  };
}
