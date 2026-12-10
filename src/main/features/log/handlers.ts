import type { ChannelHandlers } from "../../ipc/router.ts";
import type { ILogService } from "./service.ts";

/** The `log:*` channels. */
export function createLogHandlers(
  service: ILogService
): Pick<ChannelHandlers, "log:write"> {
  return {
    "log:write": (entry) => service.write(entry),
  };
}
