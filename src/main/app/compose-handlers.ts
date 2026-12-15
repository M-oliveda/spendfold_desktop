import { createAttachmentsHandlers } from "../features/attachments/handlers.ts";
import { createAttachmentsService } from "../features/attachments/service.ts";
import { createClassesHandlers } from "../features/classes/handlers.ts";
import { createClassesService } from "../features/classes/service.ts";
import { createDashboardHandlers } from "../features/dashboard/handlers.ts";
import { createDashboardService } from "../features/dashboard/service.ts";
import { createExpensesHandlers } from "../features/expenses/handlers.ts";
import { createExpensesService } from "../features/expenses/service.ts";
import { createFamiliesHandlers } from "../features/families/handlers.ts";
import { createFamiliesService } from "../features/families/service.ts";
import { createReportsHandlers } from "../features/reports/handlers.ts";
import { createReportsService } from "../features/reports/service.ts";
import { createSettingsHandlers } from "../features/settings/handlers.ts";
import { createSettingsService } from "../features/settings/service.ts";
import { createPrintHandlers } from "../print/handlers.ts";
import { createPrintModels } from "../print/report-model.ts";

import type { ICsvExporter } from "../features/export/service.ts";
import type { ChannelHandlers } from "../ipc/router.ts";
import type { IClock } from "../lib/clock.ts";
import type { IPrintJobs } from "../print/print-job.ts";
import type { IPrintModelsDeps } from "../print/report-model.ts";
import type { ISessionStore } from "../session/session-store.ts";
import type { ChooseSavePath } from "./save-dialog.ts";

/** What {@link createDataHandlers} needs. */
export interface IDataHandlersDeps extends Pick<
  IPrintModelsDeps,
  "translate" | "language" | "regionalLocale"
> {
  readonly session: ISessionStore;
  readonly clock: IClock;
  readonly exporter: ICsvExporter;
  readonly choosePath: ChooseSavePath;
  readonly printJobs: IPrintJobs;
}

/** The channels of the data features: everything after sign-in. */
type DataChannel =
  | `families:${string}`
  | `classes:${string}`
  | `expenses:${string}`
  | `attachments:${string}`
  | `settings:${string}`
  | `dashboard:${string}`
  | `reports:${string}`
  | `print:${string}`
  | `printout:${string}`;

/**
 * Creates the services and handlers of the data features (families,
 * classes, expenses, attachments, settings, dashboard, reports, printing)
 * from main's shared parts. Electron-free; `index.ts` passes the dialogs
 * and the print window in.
 */
export function createDataHandlers(
  deps: IDataHandlersDeps
): Pick<ChannelHandlers, Extract<keyof ChannelHandlers, DataChannel>> {
  const { session, clock, exporter, choosePath } = deps;
  const reports = createReportsService({ session });
  return {
    ...createFamiliesHandlers(
      createFamiliesService({ session, clock }),
      exporter
    ),
    ...createClassesHandlers(
      createClassesService({ session, clock }),
      exporter
    ),
    ...createExpensesHandlers(
      createExpensesService({ session, clock }),
      exporter
    ),
    ...createAttachmentsHandlers(
      createAttachmentsService({ session, choosePath })
    ),
    ...createSettingsHandlers(createSettingsService({ session })),
    ...createDashboardHandlers(createDashboardService({ session })),
    ...createReportsHandlers(reports, exporter),
    ...createPrintHandlers(
      createPrintModels({
        session,
        reports,
        clock,
        translate: deps.translate,
        language: deps.language,
        regionalLocale: deps.regionalLocale,
      }),
      deps.printJobs
    ),
  };
}
