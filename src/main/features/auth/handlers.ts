import type { ChannelHandlers } from "../../ipc/router.ts";
import type { IAuthService } from "./service.ts";

/** The `auth:*` and `session:*` channels. */
export function createAuthHandlers(
  service: IAuthService,
  touch: () => void
): Pick<
  ChannelHandlers,
  | "session:getState"
  | "session:touch"
  | "auth:signIn"
  | "auth:recover"
  | "auth:changePassword"
  | "auth:lock"
> {
  return {
    "session:getState": () => service.state(),
    "session:touch": () => {
      touch();
      return null;
    },
    "auth:signIn": (input) => service.signIn(input),
    "auth:recover": (input) => service.recover(input),
    "auth:changePassword": (input) => service.changePassword(input),
    "auth:lock": () => {
      service.lock();
      return null;
    },
  };
}
