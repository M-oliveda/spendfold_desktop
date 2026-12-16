import { describe, expect, it, vi } from "vitest";

import { BACKUP_OPEN_FILE_TYPE } from "../features/backup/service.ts";
import { createOpenPathChooser } from "./open-dialog.ts";

import type { IOpenDialogOptions, IOpenDialogResult } from "./open-dialog.ts";

const t = (key: string): string => `t(${key})`;

function show(result: IOpenDialogResult) {
  return vi.fn((_options: IOpenDialogOptions) => Promise.resolve(result));
}

describe("createOpenPathChooser", () => {
  it("asks for one file of the type, in Documents", async () => {
    const dialog = show({ canceled: false, filePaths: ["/docs/b.spendfold"] });
    const choose = createOpenPathChooser({
      show: dialog,
      defaultDir: "/docs",
      t,
    });
    expect(await choose(BACKUP_OPEN_FILE_TYPE)).toBe("/docs/b.spendfold");
    expect(dialog).toHaveBeenCalledWith({
      title: "t(app:backup.openTitle)",
      defaultPath: "/docs",
      filters: [{ name: "t(app:backup.fileType)", extensions: ["spendfold"] }],
      properties: ["openFile"],
    });
  });

  it.each([
    { canceled: true, filePaths: ["/docs/b.spendfold"] },
    { canceled: false, filePaths: [] },
    { canceled: false, filePaths: [""] },
  ])("resolves nothing when no file is chosen (%j)", async (result) => {
    const dialog = show(result);
    const choose = createOpenPathChooser({
      show: dialog,
      defaultDir: undefined,
      t,
    });
    expect(await choose(BACKUP_OPEN_FILE_TYPE)).toBeUndefined();
    expect(dialog.mock.calls[0]?.[0]).not.toHaveProperty("defaultPath");
  });
});
