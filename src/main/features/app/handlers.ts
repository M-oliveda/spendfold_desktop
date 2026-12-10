import type { ChannelHandlers } from "../../ipc/router.ts";
import type { IAppService } from "./service.ts";

/** The `app:*` channels. */
export function createAppHandlers(
  service: IAppService
): Pick<ChannelHandlers, "app:getInfo"> {
  return {
    "app:getInfo": () => service.getInfo(),
  };
}
