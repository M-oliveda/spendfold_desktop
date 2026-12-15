import { join } from "node:path";

/** The options of Electron's save dialog that Spendfold sets. */
export interface ISaveDialogOptions {
  title: string;
  defaultPath: string;
  filters: { name: string; extensions: string[] }[];
  properties: ("createDirectory" | "showOverwriteConfirmation")[];
}

/** What Electron's save dialog resolves to. */
export interface ISaveDialogResult {
  readonly canceled: boolean;
  readonly filePath: string;
}

/** What kind of file the dialog saves: its title, filter name and types. */
export interface ISaveFileType {
  /** Translation key of the dialog's title. */
  readonly titleKey: string;
  /** Translation key of the filter's name, such as "CSV file". */
  readonly nameKey: string;
  readonly extensions: readonly string[];
}

/** CSV exports (MASTERPLAN 4.8). */
export const CSV_FILE_TYPE: ISaveFileType = {
  titleKey: "app:csv.saveTitle",
  nameKey: "app:csv.fileType",
  extensions: ["csv"],
};

/** PDF printouts (MASTERPLAN 4.8). */
export const PDF_FILE_TYPE: ISaveFileType = {
  titleKey: "app:print.saveTitle",
  nameKey: "app:print.fileType",
  extensions: ["pdf"],
};

/** Asks where to save a file; resolves `undefined` when cancelled. */
export type ChooseSavePath = (
  defaultName: string,
  fileType: ISaveFileType
) => Promise<string | undefined>;

/** What {@link createSavePathChooser} needs. */
export interface ISavePathChooserDeps {
  /**
   * Shows Electron's `dialog.showSaveDialog`, attached to the main window
   * when it is open. `index.ts` reads `dialog.showSaveDialog` on every call,
   * so the end-to-end tests can replace it in main.
   */
  readonly show: (options: ISaveDialogOptions) => Promise<ISaveDialogResult>;
  /** The folder the dialog opens in (Documents), when there is one. */
  readonly defaultDir: string | undefined;
  readonly t: (key: string) => string;
}

/**
 * Asks where to save a file with the native save dialog
 * (https://github.com/electron/electron/blob/v45.2.3/docs/api/dialog.md):
 * CSV exports and copies of attachments. Resolves the chosen path, or
 * `undefined` when cancelled.
 */
export function createSavePathChooser(
  deps: ISavePathChooserDeps
): ChooseSavePath {
  return async (defaultName, fileType) => {
    const result = await deps.show({
      title: deps.t(fileType.titleKey),
      defaultPath:
        deps.defaultDir === undefined
          ? defaultName
          : join(deps.defaultDir, defaultName),
      filters: [
        {
          name: deps.t(fileType.nameKey),
          extensions: [...fileType.extensions],
        },
      ],
      properties: ["createDirectory", "showOverwriteConfirmation"],
    });
    return result.canceled || result.filePath === ""
      ? undefined
      : result.filePath;
  };
}
