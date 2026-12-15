import type { ChannelHandlers } from "../../ipc/router.ts";
import type { ICsvExporter } from "../export/service.ts";
import type { IReportsService } from "./service.ts";

/** The `reports:*` channels (roles checked by the router). */
export function createReportsHandlers(
  service: IReportsService,
  exporter: ICsvExporter
): Pick<ChannelHandlers, "reports:get" | "reports:exportCsv"> {
  return {
    "reports:get": (input) => service.get(input),
    "reports:exportCsv": (input) => exporter.save(service.csvFile(input)),
  };
}
