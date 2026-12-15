import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CSV_FILE_TYPE, createSavePathChooser } from "../../app/save-dialog.ts";
import { CSV_BOM } from "../../lib/csv.ts";
import { createCsvExporter } from "./service.ts";

import type { ISaveDialogOptions } from "../../app/save-dialog.ts";

let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "spendfold-export-"));
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

const FILE = {
  defaultName: "Spendfold-families-2026-12-14.csv",
  header: ["app:csv.columns.name"],
  rows: [["Hogar"]],
} as const;

describe("createCsvExporter", () => {
  it("writes the CSV where the user chose", async () => {
    const path = join(dir, "out.csv");
    const choosePath = vi.fn(() => Promise.resolve(path));
    const exporter = createCsvExporter({
      choosePath,
      t: (key) => (key === "app:csv.columns.name" ? "Nombre" : key),
    });

    await expect(exporter.save(FILE)).resolves.toStrictEqual({ saved: true });
    expect(choosePath).toHaveBeenCalledWith(FILE.defaultName, CSV_FILE_TYPE);
    expect(await readFile(path, "utf8")).toBe(`${CSV_BOM}Nombre\r\nHogar\r\n`);
  });

  it("writes nothing when the dialog is cancelled", async () => {
    const write = vi.fn(() => Promise.resolve());
    const exporter = createCsvExporter({
      choosePath: () => Promise.resolve(undefined),
      t: String,
      write,
    });
    await expect(exporter.save(FILE)).resolves.toStrictEqual({ saved: false });
    expect(write).not.toHaveBeenCalled();
  });

  it("reports a failed write as EXPORT_WRITE_FAILED", async () => {
    const exporter = createCsvExporter({
      choosePath: () => Promise.resolve(join(dir, "missing", "out.csv")),
      t: String,
    });
    await expect(exporter.save(FILE)).rejects.toMatchObject({
      code: "SPF-4001",
    });
  });
});

describe("createSavePathChooser", () => {
  const t = (key: string): string => `t(${key})`;

  it("suggests the file in Documents, filtered to CSV", async () => {
    const show = vi.fn((_options: ISaveDialogOptions) =>
      Promise.resolve({ canceled: false, filePath: "/chosen.csv" })
    );
    const choose = createSavePathChooser({ show, defaultDir: dir, t });

    await expect(choose("a.csv", CSV_FILE_TYPE)).resolves.toBe("/chosen.csv");
    expect(show).toHaveBeenCalledWith({
      title: "t(app:csv.saveTitle)",
      defaultPath: join(dir, "a.csv"),
      filters: [{ name: "t(app:csv.fileType)", extensions: ["csv"] }],
      properties: ["createDirectory", "showOverwriteConfirmation"],
    });
  });

  it("suggests only the name without a Documents folder", async () => {
    const show = vi.fn((_options: ISaveDialogOptions) =>
      Promise.resolve({ canceled: false, filePath: "/x.csv" })
    );
    await createSavePathChooser({ show, defaultDir: undefined, t })(
      "a.csv",
      CSV_FILE_TYPE
    );
    expect(show.mock.calls[0]?.[0].defaultPath).toBe("a.csv");
  });

  it.each([
    [{ canceled: true, filePath: "/ignored.csv" }],
    [{ canceled: false, filePath: "" }],
  ])("resolves undefined for %j", async (result) => {
    const choose = createSavePathChooser({
      show: () => Promise.resolve(result),
      defaultDir: dir,
      t,
    });
    await expect(choose("a.csv", CSV_FILE_TYPE)).resolves.toBeUndefined();
  });
});
