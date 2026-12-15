import type { ChannelHandlers } from "../../ipc/router.ts";
import type { ICsvExporter } from "../export/service.ts";
import type { IClassesService } from "./service.ts";

/** The `classes:*` channels (roles checked by the router). */
export function createClassesHandlers(
  service: IClassesService,
  exporter: ICsvExporter
): Pick<
  ChannelHandlers,
  | "classes:list"
  | "classes:options"
  | "classes:create"
  | "classes:update"
  | "classes:delete"
  | "classes:exportCsv"
> {
  return {
    "classes:list": (input) => service.list(input),
    "classes:options": () => service.options(),
    "classes:create": (input) => service.create(input),
    "classes:update": (input) => service.update(input),
    "classes:delete": (input) => service.delete(input),
    "classes:exportCsv": (input) => exporter.save(service.csvFile(input)),
  };
}
