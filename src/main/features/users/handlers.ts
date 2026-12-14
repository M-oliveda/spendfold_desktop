import type { ChannelHandlers } from "../../ipc/router.ts";
import type { IUsersService } from "./service.ts";

/** The `users:*` channels (ADMIN, checked by the router). */
export function createUsersHandlers(
  service: IUsersService
): Pick<
  ChannelHandlers,
  | "users:list"
  | "users:create"
  | "users:update"
  | "users:setActive"
  | "users:resetPassword"
  | "users:regenerateRecoveryKey"
> {
  return {
    "users:list": () => service.list(),
    "users:create": (input) => service.create(input),
    "users:update": (input) => service.update(input),
    "users:setActive": (input) => service.setActive(input),
    "users:resetPassword": (input) => service.resetPassword(input),
    "users:regenerateRecoveryKey": (input) =>
      service.regenerateRecoveryKey(input),
  };
}
