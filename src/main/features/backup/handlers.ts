import type { ChannelHandlers } from "../../ipc/router.ts";
import type { IBackupService } from "./service.ts";

/** The `backup:*` channels (admins; the router checks the role). */
export function createBackupHandlers(
  service: IBackupService
): Pick<
  ChannelHandlers,
  "backup:export" | "backup:inspect" | "backup:import" | "backup:discard"
> {
  return {
    "backup:export": () => service.exportBackup(),
    "backup:inspect": () => service.inspect(),
    "backup:import": (input) => service.importBackup(input),
    "backup:discard": (input) => service.discard(input.token),
  };
}
