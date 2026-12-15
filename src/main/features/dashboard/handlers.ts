import type { ChannelHandlers } from "../../ipc/router.ts";
import type { IDashboardService } from "./service.ts";

/** The `dashboard:get` channel (roles checked by the router). */
export function createDashboardHandlers(
  service: IDashboardService
): Pick<ChannelHandlers, "dashboard:get"> {
  return { "dashboard:get": (input) => service.get(input) };
}
