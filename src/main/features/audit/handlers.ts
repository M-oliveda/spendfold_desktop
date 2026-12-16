import type { ChannelHandlers } from "../../ipc/router.ts";
import type { ICsvExporter } from "../export/service.ts";
import type { IAuditService } from "./service.ts";

/** The `audit:*` channels (admins; the router checks the role). */
export function createAuditHandlers(
  service: IAuditService,
  exporter: ICsvExporter
): Pick<ChannelHandlers, "audit:list" | "audit:exportCsv"> {
  return {
    "audit:list": (input) => service.list(input),
    "audit:exportCsv": (input) => exporter.save(service.csvFile(input)),
  };
}
