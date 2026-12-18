import { describe, expect, it, vi } from "vitest";

import { PDF_FILE_TYPE } from "../app/save-dialog.ts";
import { createPrintJobs, printOutcome } from "./print-job.ts";

import type { PrintModel } from "../../shared/schemas/print.ts";
import type { ILogger } from "../lib/logger.ts";
import type { IPrintJobs, IPrintJobsDeps, IPrintWindow } from "./print-job.ts";
import type { IPrintout } from "./report-model.ts";
import type { Mock } from "vitest";

const MODEL: PrintModel = {
  language: "en",
  paper: "Letter",
  orientation: "landscape",
  title: "Spendfold",
  heading: "Expenses",
  details: [],
  caption: "Expenses",
  columns: [{ label: "Date", align: "start", wrap: "none" }],
  rows: [["Dec 1"]],
  summary: [],
  note: null,
  empty: "None",
};

const PRINTOUT: IPrintout = { model: MODEL, pdfName: "Spendfold.pdf" };

const FRAME = { origin: "app://spendfold" };

const code = (value: string): Error =>
  expect.objectContaining({ code: value }) as Error;

function logger(): ILogger & { warn: ReturnType<typeof vi.fn> } {
  const log = {
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
    debug: vi.fn(),
    child: () => log,
  };
  return log;
}

interface ISetup {
  readonly jobs: IPrintJobs;
  readonly window: IPrintWindow & {
    readonly print: Mock<IPrintWindow["print"]>;
    readonly printToPdf: Mock<IPrintWindow["printToPdf"]>;
    readonly close: Mock<IPrintWindow["close"]>;
  };
  readonly deps: {
    readonly choosePath: IPrintJobsDeps["choosePath"];
    readonly write: Mock<IPrintJobsDeps["write"]>;
    readonly logger: ReturnType<typeof logger>;
  };
  readonly openWindow: ReturnType<typeof vi.fn>;
}

/**
 * A runner whose fake print page asks for its model and says it is laid
 * out as soon as the window opens, unless `render` is false.
 */
function setup(
  options: {
    readonly render?: boolean;
    readonly path?: string | undefined;
    readonly overrides?: Partial<IPrintJobsDeps>;
  } = {}
): ISetup {
  const window = {
    frame: vi.fn(() => FRAME),
    print: vi.fn<IPrintWindow["print"]>(() => Promise.resolve(true)),
    printToPdf: vi.fn<IPrintWindow["printToPdf"]>(() =>
      Promise.resolve(new Uint8Array([37, 80]))
    ),
    close: vi.fn<IPrintWindow["close"]>(),
  };
  const holder: { jobs?: IPrintJobs } = {};
  const openWindow = vi.fn(() => {
    if (options.render !== false) {
      queueMicrotask(() => {
        holder.jobs?.model();
        holder.jobs?.rendered();
      });
    }
    return window;
  });
  const write = vi.fn<IPrintJobsDeps["write"]>(() => Promise.resolve());
  const log = logger();
  const deps: IPrintJobsDeps = {
    openWindow,
    choosePath: vi.fn(() =>
      Promise.resolve("path" in options ? options.path : "/tmp/out.pdf")
    ),
    write,
    logger: log,
    ...options.overrides,
  };
  const jobs = createPrintJobs(deps);
  holder.jobs = jobs;
  return {
    jobs,
    window,
    deps: { choosePath: deps.choosePath, write, logger: log },
    openWindow,
  };
}

describe("printOutcome", () => {
  it.each([
    [true, "", true],
    [false, "Print job canceled", false],
    [false, "cancelled", false],
    [false, "Print job failed", undefined],
  ])("reads (%s, %j) as %s", (success, reason, expected) => {
    expect(printOutcome(success, reason)).toBe(expected);
  });
});

describe("createPrintJobs", () => {
  it("prints once the page is laid out, then closes the window", async () => {
    const { jobs, window } = setup();
    await expect(jobs.run(PRINTOUT, "print")).resolves.toStrictEqual({
      done: true,
    });
    expect(window.print).toHaveBeenCalledWith({
      pageSize: "Letter",
      landscape: true,
    });
    expect(window.close).toHaveBeenCalled();
    expect(jobs.frame()).toBeUndefined();
  });

  it("reports a cancelled print dialog as not done", async () => {
    const { jobs, window } = setup();
    window.print.mockResolvedValueOnce(false);
    await expect(jobs.run(PRINTOUT, "print")).resolves.toStrictEqual({
      done: false,
    });
  });

  it("asks where to save a PDF first, then writes it", async () => {
    const { jobs, window, deps, openWindow } = setup();
    await expect(
      jobs.run(
        { ...PRINTOUT, model: { ...MODEL, orientation: "portrait" } },
        "pdf"
      )
    ).resolves.toStrictEqual({ done: true });
    expect(deps.choosePath).toHaveBeenCalledWith(
      "Spendfold.pdf",
      PDF_FILE_TYPE
    );
    expect(openWindow).toHaveBeenCalledOnce();
    expect(window.printToPdf).toHaveBeenCalledWith({
      pageSize: "Letter",
      landscape: false,
    });
    expect(deps.write).toHaveBeenCalledWith(
      "/tmp/out.pdf",
      new Uint8Array([37, 80])
    );
  });

  it("opens no window when the save dialog is cancelled", async () => {
    const { jobs, openWindow } = setup({ path: undefined });
    await expect(jobs.run(PRINTOUT, "pdf")).resolves.toStrictEqual({
      done: false,
    });
    expect(openWindow).not.toHaveBeenCalled();
  });

  it("refuses a second printout while one runs", async () => {
    const { jobs } = setup({ render: false });
    const first = jobs.run(PRINTOUT, "print");
    await expect(jobs.run(PRINTOUT, "print")).rejects.toThrow(code("SPF-4007"));
    jobs.rendered();
    await expect(first).resolves.toStrictEqual({ done: true });
  });

  it("gives the window its model and frame only while a printout runs", async () => {
    const { jobs } = setup({ render: false });
    expect(() => jobs.model()).toThrow(code("SPF-2008"));
    expect(jobs.rendered()).toBeNull();
    const running = jobs.run(PRINTOUT, "print");
    expect(jobs.model()).toBe(MODEL);
    expect(jobs.frame()).toBe(FRAME);
    jobs.rendered();
    await running;
    expect(jobs.frame()).toBeUndefined();
  });

  it("fails when the page is not laid out in time", async () => {
    const { jobs, window, deps } = setup({
      render: false,
      overrides: { renderTimeoutMs: 5 },
    });
    await expect(jobs.run(PRINTOUT, "print")).rejects.toThrow(code("SPF-4006"));
    expect(window.print).not.toHaveBeenCalled();
    expect(window.close).toHaveBeenCalled();
    expect(deps.logger.warn).toHaveBeenCalledWith("printout failed", {
      code: "SPF-4006",
    });
  });

  it("turns a failed print or PDF into PRINT_FAILED", async () => {
    const { jobs, window } = setup();
    window.print.mockRejectedValueOnce(new Error("Print job failed"));
    await expect(jobs.run(PRINTOUT, "print")).rejects.toThrow(code("SPF-4006"));
    window.printToPdf.mockRejectedValueOnce(new Error("no"));
    await expect(jobs.run(PRINTOUT, "pdf")).rejects.toThrow(code("SPF-4006"));
  });

  it("turns a failed write into EXPORT_WRITE_FAILED", async () => {
    const { jobs, deps } = setup();
    deps.write.mockRejectedValueOnce(new Error("EACCES"));
    await expect(jobs.run(PRINTOUT, "pdf")).rejects.toThrow(code("SPF-4001"));
  });

  it("logs an unexpected failure without a code", async () => {
    const { jobs, deps } = setup({
      overrides: {
        openWindow: () => {
          throw new Error("no window");
        },
      },
    });
    await expect(jobs.run(PRINTOUT, "print")).rejects.toThrow("no window");
    expect(deps.logger.warn).toHaveBeenCalledWith("printout failed", {
      code: undefined,
    });
  });

  it("stops and closes the window when the session locks", async () => {
    const { jobs, window } = setup({ render: false });
    const running = jobs.run(PRINTOUT, "print");
    await Promise.resolve();
    jobs.cancel();
    await expect(running).rejects.toThrow(code("SPF-3001"));
    expect(window.close).toHaveBeenCalled();
    expect(window.print).not.toHaveBeenCalled();
    jobs.cancel();
  });

  it("reports a lock during the print dialog as a lock", async () => {
    const { jobs, window } = setup();
    window.print.mockImplementationOnce(() => {
      jobs.cancel();
      return Promise.reject(new Error("Print job failed"));
    });
    await expect(jobs.run(PRINTOUT, "print")).rejects.toThrow(code("SPF-3001"));
  });

  it("opens no window when the session locks during the save dialog", async () => {
    const holder: { jobs?: IPrintJobs } = {};
    const { jobs, openWindow } = setup({
      overrides: {
        choosePath: () => {
          holder.jobs?.cancel();
          return Promise.resolve("/tmp/out.pdf");
        },
      },
    });
    holder.jobs = jobs;
    await expect(jobs.run(PRINTOUT, "pdf")).rejects.toThrow(code("SPF-3001"));
    expect(openWindow).not.toHaveBeenCalled();
  });
});
