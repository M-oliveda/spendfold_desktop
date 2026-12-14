import type { ChannelHandlers } from "../../ipc/router.ts";
import type { ICsvExporter } from "../export/service.ts";
import type { IFamiliesService } from "./service.ts";

/** The `families:*` channels (roles checked by the router). */
export function createFamiliesHandlers(
  service: IFamiliesService,
  exporter: ICsvExporter
): Pick<
  ChannelHandlers,
  | "families:list"
  | "families:options"
  | "families:create"
  | "families:update"
  | "families:delete"
  | "families:exportCsv"
> {
  return {
    "families:list": (input) => service.list(input),
    "families:options": () => service.options(),
    "families:create": (input) => service.create(input),
    "families:update": (input) => service.update(input),
    "families:delete": (input) => service.delete(input),
    "families:exportCsv": (input) => exporter.save(service.csvFile(input)),
  };
}
