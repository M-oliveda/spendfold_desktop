import { describe, expect, it, vi } from "vitest";

import { BACKUP_OPEN_FILE_TYPE } from "../features/backup/service.ts";
import { createFileChoosers, createMessageBoxes } from "./native-dialogs.ts";
import { CSV_FILE_TYPE } from "./save-dialog.ts";

import type { IFileDialogs, IMessageBoxes } from "./native-dialogs.ts";

const t = (key: string): string => `t(${key})`;
const WINDOW = { id: "main" } as const;

function fakeDialogs(): IFileDialogs<typeof WINDOW> {
  return {
    showSaveDialog: vi.fn(() =>
      Promise.resolve({ canceled: false, filePath: "/docs/a.csv" })
    ),
    showOpenDialog: vi.fn(() =>
      Promise.resolve({ canceled: false, filePaths: ["/docs/b.spendfold"] })
    ),
  };
}

describe("createFileChoosers", () => {
  it("attaches the dialogs to the window while it is open", async () => {
    const dialogs = fakeDialogs();
    let parent: typeof WINDOW | undefined = WINDOW;
    const choosers = createFileChoosers({
      dialogs: () => dialogs,
      parent: () => parent,
      defaultDir: "/docs",
      t,
    });
    expect(await choosers.choosePath("a.csv", CSV_FILE_TYPE)).toBe(
      "/docs/a.csv"
    );
    expect(await choosers.chooseOpenPath(BACKUP_OPEN_FILE_TYPE)).toBe(
      "/docs/b.spendfold"
    );
    expect(vi.mocked(dialogs.showSaveDialog).mock.calls[0]?.[0]).toBe(WINDOW);
    expect(vi.mocked(dialogs.showOpenDialog).mock.calls[0]?.[0]).toBe(WINDOW);

    parent = undefined;
    await choosers.choosePath("a.csv", CSV_FILE_TYPE);
    await choosers.chooseOpenPath(BACKUP_OPEN_FILE_TYPE);
    expect(vi.mocked(dialogs.showSaveDialog).mock.calls[1]).toHaveLength(1);
    expect(vi.mocked(dialogs.showOpenDialog).mock.calls[1]).toHaveLength(1);
  });
});

describe("createMessageBoxes", () => {
  function fakeBoxes(response: number): IMessageBoxes<typeof WINDOW> {
    return {
      showMessageBox: vi.fn(() => Promise.resolve({ response })),
      showMessageBoxSync: vi.fn(() => response),
    };
  }

  it("asks with the first button as the answer", async () => {
    const boxes = fakeBoxes(1);
    const { ask } = createMessageBoxes(boxes, WINDOW, t);
    expect(
      await ask({ message: "Update?", detail: "1.2.3", buttons: ["Yes", "No"] })
    ).toBe(1);
    expect(boxes.showMessageBox).toHaveBeenCalledWith(WINDOW, {
      type: "info",
      message: "Update?",
      detail: "1.2.3",
      buttons: ["Yes", "No"],
      defaultId: 0,
      cancelId: 1,
      noLink: true,
    });
  });

  it.each([
    [0, true],
    [1, false],
  ])("leaves unsaved changes only on Leave (%i)", (response, leave) => {
    const boxes = fakeBoxes(response);
    expect(createMessageBoxes(boxes, WINDOW, t).confirmLeave()).toBe(leave);
    expect(boxes.showMessageBoxSync).toHaveBeenCalledWith(WINDOW, {
      type: "question",
      message: "t(app:unsaved.message)",
      detail: "t(app:unsaved.detail)",
      buttons: ["t(app:unsaved.leave)", "t(app:unsaved.stay)"],
      defaultId: 1,
      cancelId: 1,
      noLink: true,
    });
  });
});
