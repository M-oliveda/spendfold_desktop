import { openDatabase } from "../db/client.ts";
import { createAttachmentsHandlers } from "../features/attachments/handlers.ts";
import { createAttachmentsService } from "../features/attachments/service.ts";
import { createAuditHandlers } from "../features/audit/handlers.ts";
import { createAuditService } from "../features/audit/service.ts";
import { createAuthHandlers } from "../features/auth/handlers.ts";
import { createAuthService } from "../features/auth/service.ts";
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
import { createSetupHandlers } from "../features/setup/handlers.ts";
import { createSetupService } from "../features/setup/service.ts";
import { createUsersHandlers } from "../features/users/handlers.ts";
import { createUsersService } from "../features/users/service.ts";
import { createPrintHandlers } from "../print/handlers.ts";
import { createPrintModels } from "../print/report-model.ts";

import type { ICsvExporter } from "../features/export/service.ts";
import type { OpenDataFolder } from "../features/settings/handlers.ts";
import type { ISettingsServiceDeps } from "../features/settings/service.ts";
import type { IStoreFiles } from "../features/setup/folder-state.ts";
import type { ChannelHandlers } from "../ipc/router.ts";
import type { IClock } from "../lib/clock.ts";
import type { IPrintJobs } from "../print/print-job.ts";
import type { IPrintModelsDeps } from "../print/report-model.ts";
import type { ILoginThrottle } from "../session/login-throttle.ts";
import type { ISessionStore } from "../session/session-store.ts";
import type { ChooseSavePath } from "./save-dialog.ts";

/** What {@link createAccountHandlers} needs. */
export interface IAccountHandlersDeps {
  readonly files: IStoreFiles;
  readonly migrationsFolder: string;
  readonly session: ISessionStore;
  readonly throttle: ILoginThrottle;
  readonly clock: IClock;
  /** Runs after every sign-in: auto-lock, the menu. */
  readonly onSignIn: () => void;
  /** The page reports activity (`session:touch`): auto-lock restarts. */
  readonly onActivity: () => void;
}

/**
 * Creates the services and handlers of setup, sign-in and accounts
 * (MASTERPLAN 4.5) from main's shared parts. Electron-free.
 */
export function createAccountHandlers(
  deps: IAccountHandlersDeps
): ReturnType<typeof createSetupHandlers> &
  ReturnType<typeof createAuthHandlers> &
  ReturnType<typeof createUsersHandlers> {
  const { files, migrationsFolder, session, throttle, clock, onSignIn } = deps;
  return {
    ...createSetupHandlers(
      createSetupService({ files, migrationsFolder, session, clock, onSignIn })
    ),
    ...createAuthHandlers(
      createAuthService({
        files,
        openStore: (key) =>
          openDatabase({ file: files.databaseFile, key, migrationsFolder }),
        session,
        throttle,
        clock,
        onSignIn,
      }),
      deps.onActivity
    ),
    ...createUsersHandlers(
      createUsersService({
        keyringFile: files.keyringFile,
        session,
        throttle,
        clock,
      })
    ),
  };
}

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
  /** What Settings needs beyond the session and the clock. */
  readonly settings: Omit<ISettingsServiceDeps, "session" | "clock"> & {
    readonly openDataFolder: OpenDataFolder;
  };
}

/** The channels of the data features: everything after sign-in. */
type DataChannel =
  | `families:${string}`
  | `classes:${string}`
  | `expenses:${string}`
  | `attachments:${string}`
  | `settings:${string}`
  | `audit:${string}`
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
    ...createSettingsHandlers(
      createSettingsService({ session, clock, ...deps.settings }),
      deps.settings.openDataFolder
    ),
    ...createAuditHandlers(createAuditService({ session, clock }), exporter),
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
