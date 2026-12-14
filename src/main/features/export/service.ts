import { writeFile } from "node:fs/promises";

import { CSV_FILE_TYPE } from "../../app/save-dialog.ts";
import { AppError } from "../../lib/app-error.ts";
import { toCsv } from "../../lib/csv.ts";

import type { ExportResult } from "../../../shared/schemas/paging.ts";
import type { ChooseSavePath } from "../../app/save-dialog.ts";
import type { CsvCell } from "../../lib/csv.ts";

/** One CSV file to save. */
export interface ICsvFile {
  /** The file name the dialog suggests, such as `Spendfold-families-…csv`. */
  readonly defaultName: string;
  /** Translation keys of the column names, in the app's language. */
  readonly header: readonly string[];
  readonly rows: readonly (readonly CsvCell[])[];
}

/** Saves CSV exports (MASTERPLAN 4.8); Phases 7 and 8 reuse it. */
export interface ICsvExporter {
  /**
   * Asks where to save, then writes the file.
   *
   * @throws AppError `EXPORT_WRITE_FAILED` when the file cannot be written.
   */
  save: (file: ICsvFile) => Promise<ExportResult>;
}

/** What {@link createCsvExporter} needs. */
export interface ICsvExporterDeps {
  readonly choosePath: ChooseSavePath;
  /** Main's translations, for the header (MASTERPLAN 4.9). */
  readonly t: (key: string) => string;
  /** `fs.promises.writeFile` in UTF-8; replaced in tests. */
  readonly write?: (path: string, data: string) => Promise<void>;
}

/** Creates the CSV exporter. Electron-free: the dialog is injected. */
export function createCsvExporter(deps: ICsvExporterDeps): ICsvExporter {
  const write =
    deps.write ??
    ((path: string, data: string) => writeFile(path, data, "utf8"));
  return {
    save: async (file) => {
      const path = await deps.choosePath(file.defaultName, CSV_FILE_TYPE);
      if (path === undefined) {
        return { saved: false };
      }
      try {
        await write(path, toCsv(file.header.map(deps.t), file.rows));
      } catch (error) {
        // The path is not kept: it holds the OS user name.
        throw new AppError("EXPORT_WRITE_FAILED", { cause: error });
      }
      return { saved: true };
    },
  };
}
