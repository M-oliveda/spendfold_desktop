import { PDF_FILE_TYPE } from "../app/save-dialog.ts";
import { AppError } from "../lib/app-error.ts";

import type { PaperSize } from "../../shared/paper.ts";
import type {
  PrintAction,
  PrintModel,
  PrintResult,
} from "../../shared/schemas/print.ts";
import type { ChooseSavePath } from "../app/save-dialog.ts";
import type { ISenderFrame } from "../ipc/sender-guard.ts";
import type { ILogger } from "../lib/logger.ts";
import type { IPrintout } from "./report-model.ts";

// Printing and PDF (MASTERPLAN 4.8, D22). A printout is laid out in a
// hidden, sandboxed print window (src/renderer/print.html) that asks main
// for its model (`printout:getModel`) and says when it is laid out
// (`printout:rendered`); main then opens the system print dialog or
// writes a PDF. One printout at a time; locking cancels it.

/** The page size and orientation Electron prints with. */
export interface IPageOptions {
  readonly pageSize: PaperSize;
  readonly landscape: boolean;
}

/** The part of the hidden print window a job uses (`print-window.ts`). */
export interface IPrintWindow {
  /** The window's top frame, for the IPC sender check. */
  readonly frame: () => ISenderFrame | undefined;
  /**
   * Opens the system print dialog (`webContents.print`): resolves `true`
   * when printed, `false` when the user cancelled.
   *
   * @throws when the print failed.
   */
  readonly print: (options: IPageOptions) => Promise<boolean>;
  /** `webContents.printToPDF`. */
  readonly printToPdf: (options: IPageOptions) => Promise<Uint8Array>;
  readonly close: () => void;
}

/**
 * What Electron's print callback means (`webContents.print`): `true` when
 * printed, `false` when the user cancelled the dialog, `undefined` when it
 * failed. Chromium reports a cancel as "Print job canceled" (or
 * "cancelled" on some platforms), so any reason naming a cancel counts.
 */
export function printOutcome(
  success: boolean,
  failureReason: string
): boolean | undefined {
  if (success) {
    return true;
  }
  return /cancel/iu.test(failureReason) ? false : undefined;
}

/** What {@link createPrintJobs} needs. */
export interface IPrintJobsDeps {
  /** Creates the hidden print window and starts loading the print page. */
  readonly openWindow: () => IPrintWindow;
  readonly choosePath: ChooseSavePath;
  /** `fs.promises.writeFile`; replaced in tests. */
  readonly write: (path: string, data: Uint8Array) => Promise<void>;
  readonly logger: ILogger;
  /** How long the page may take to lay a printout out. */
  readonly renderTimeoutMs?: number;
}

/** Runs printouts, one at a time. */
export interface IPrintJobs {
  /**
   * Prints or saves `printout` as PDF.
   *
   * @throws AppError `PRINT_BUSY` while another printout runs,
   *   `PRINT_FAILED` when it cannot be laid out or printed,
   *   `EXPORT_WRITE_FAILED` when the PDF cannot be written, or
   *   `SESSION_LOCKED` when the session locks meanwhile.
   */
  run: (printout: IPrintout, action: PrintAction) => Promise<PrintResult>;
  /** The print window's top frame while a printout runs. */
  frame: () => ISenderFrame | undefined;
  /**
   * The current printout's model (`printout:getModel`).
   *
   * @throws AppError `NOT_FOUND` when no printout runs.
   */
  model: () => PrintModel;
  /** The page has laid the printout out (`printout:rendered`). */
  rendered: () => null;
  /** Cancels the running printout, if any (the session locked). */
  cancel: () => void;
}

/** Default time for the page to lay out a printout: 5,000 rows take < 1 s. */
const RENDER_TIMEOUT_MS = 30_000;

interface IJob {
  readonly model: PrintModel;
  window?: IPrintWindow;
  /** The session locked while it ran. */
  cancelled: boolean;
  readonly rendered: Promise<undefined>;
  readonly resolve: (value: undefined) => void;
  readonly reject: (error: AppError) => void;
}

/** Creates the print job runner. Electron-free: the window is injected. */
export function createPrintJobs(deps: IPrintJobsDeps): IPrintJobs {
  let job: IJob | undefined;

  function start(model: PrintModel): IJob {
    const { promise, resolve, reject } = Promise.withResolvers<undefined>();
    return { model, rendered: promise, resolve, reject, cancelled: false };
  }

  async function waitForRender(current: IJob): Promise<void> {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => {
        reject(new AppError("PRINT_FAILED"));
      }, deps.renderTimeoutMs ?? RENDER_TIMEOUT_MS);
    });
    try {
      await Promise.race([current.rendered, timeout]);
    } finally {
      clearTimeout(timer);
    }
  }

  /** Prints, or writes the PDF to `path`, once the page is laid out. */
  async function output(
    current: IJob,
    window: IPrintWindow,
    path: string | undefined
  ): Promise<PrintResult> {
    await waitForRender(current);
    const options: IPageOptions = {
      pageSize: current.model.paper,
      landscape: current.model.orientation === "landscape",
    };
    if (path === undefined) {
      let printed: boolean;
      try {
        printed = await window.print(options);
      } catch (error) {
        throw new AppError("PRINT_FAILED", { cause: error });
      }
      return { done: printed };
    }
    let data: Uint8Array;
    try {
      data = await window.printToPdf(options);
    } catch (error) {
      throw new AppError("PRINT_FAILED", { cause: error });
    }
    try {
      await deps.write(path, data);
    } catch (error) {
      // The path is not kept: it holds the OS user name.
      throw new AppError("EXPORT_WRITE_FAILED", { cause: error });
    }
    return { done: true };
  }

  return {
    run: async (printout, action) => {
      if (job !== undefined) {
        throw new AppError("PRINT_BUSY");
      }
      const current = start(printout.model);
      job = current;
      // A cancel before the render is awaited must not reject unhandled.
      current.rendered.catch(() => undefined);
      try {
        // A PDF's file is chosen first, so a cancel costs no layout.
        let path: string | undefined;
        if (action === "pdf") {
          path = await deps.choosePath(printout.pdfName, PDF_FILE_TYPE);
          if (path === undefined) {
            return { done: false };
          }
        }
        if (current.cancelled) {
          throw new AppError("SESSION_LOCKED");
        }
        current.window = deps.openWindow();
        return await output(current, current.window, path);
      } catch (error) {
        // Locking closes the window, which can fail the print itself.
        const reported = current.cancelled
          ? new AppError("SESSION_LOCKED")
          : error;
        deps.logger.warn("printout failed", {
          code: reported instanceof AppError ? reported.code : undefined,
        });
        throw reported;
      } finally {
        current.window?.close();
        if (job === current) {
          job = undefined;
        }
      }
    },

    frame: () => job?.window?.frame(),

    model: () => {
      if (job === undefined) {
        throw new AppError("NOT_FOUND");
      }
      return job.model;
    },

    rendered: () => {
      job?.resolve(undefined);
      return null;
    },

    cancel: () => {
      if (job === undefined) {
        return;
      }
      job.cancelled = true;
      job.reject(new AppError("SESSION_LOCKED"));
      job.window?.close();
      job = undefined;
    },
  };
}
