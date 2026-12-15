import type { ChannelHandlers } from "../../ipc/router.ts";
import type { ICsvExporter } from "../export/service.ts";
import type { IExpensesService } from "./service.ts";

/** The `expenses:*` channels (roles checked by the router). */
export function createExpensesHandlers(
  service: IExpensesService,
  exporter: ICsvExporter
): Pick<
  ChannelHandlers,
  | "expenses:list"
  | "expenses:get"
  | "expenses:create"
  | "expenses:update"
  | "expenses:delete"
  | "expenses:exportCsv"
> {
  return {
    "expenses:list": (input) => service.list(input),
    "expenses:get": (input) => service.get(input),
    "expenses:create": (input) => service.create(input),
    "expenses:update": (input) => service.update(input),
    "expenses:delete": (input) => service.delete(input),
    "expenses:exportCsv": (input) => exporter.save(service.csvFile(input)),
  };
}
