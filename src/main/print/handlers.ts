import type { ChannelHandlers } from "../ipc/router.ts";
import type { IPrintJobs } from "./print-job.ts";
import type { IPrintModels } from "./report-model.ts";

/** The `print:*` and `printout:*` channels (roles and senders checked by the router). */
export function createPrintHandlers(
  models: IPrintModels,
  jobs: IPrintJobs
): Pick<
  ChannelHandlers,
  "print:expenses" | "print:report" | "printout:getModel" | "printout:rendered"
> {
  return {
    "print:expenses": (input) => jobs.run(models.expenses(input), input.action),
    "print:report": (input) => jobs.run(models.report(input), input.action),
    "printout:getModel": () => jobs.model(),
    "printout:rendered": () => jobs.rendered(),
  };
}
