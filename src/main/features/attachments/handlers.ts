import type { ChannelHandlers } from "../../ipc/router.ts";
import type { IAttachmentsService } from "./service.ts";

/** The `attachments:*` channels (roles checked by the router). */
export function createAttachmentsHandlers(
  service: IAttachmentsService
): Pick<ChannelHandlers, "attachments:get" | "attachments:saveCopy"> {
  return {
    "attachments:get": (input) => service.get(input),
    "attachments:saveCopy": (input) => service.saveCopy(input),
  };
}
