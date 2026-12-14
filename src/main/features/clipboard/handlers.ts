import type { ChannelHandlers } from "../../ipc/router.ts";
import type { IClipboardService } from "./service.ts";

/** The `clipboard:*` channels. */
export function createClipboardHandlers(
  service: IClipboardService
): Pick<ChannelHandlers, "clipboard:writeRecoveryKey"> {
  return {
    "clipboard:writeRecoveryKey": async (key) => {
      await service.writeRecoveryKey(key);
      return null;
    },
  };
}
