import type { ChannelHandlers } from "../../ipc/router.ts";
import type { ISetupService } from "./service.ts";

/** The `setup:*` channels. */
export function createSetupHandlers(
  service: ISetupService
): Pick<ChannelHandlers, "setup:prepare" | "setup:complete"> {
  return {
    "setup:prepare": () => service.prepare(),
    "setup:complete": (input) => service.complete(input),
  };
}
