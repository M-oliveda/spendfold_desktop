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

/** What {@link createCsvSavePathChooser} needs. */
export interface ICsvSavePathChooserDeps {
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
 * Asks where to save a CSV file with the native save dialog
 * (https://github.com/electron/electron/blob/v45.2.3/docs/api/dialog.md).
 * Resolves the chosen path, or `undefined` when cancelled.
 */
export function createCsvSavePathChooser(
  deps: ICsvSavePathChooserDeps
): (defaultName: string) => Promise<string | undefined> {
  return async (defaultName) => {
    const result = await deps.show({
      title: deps.t("app:csv.saveTitle"),
      defaultPath:
        deps.defaultDir === undefined
          ? defaultName
          : join(deps.defaultDir, defaultName),
      filters: [{ name: deps.t("app:csv.fileType"), extensions: ["csv"] }],
      properties: ["createDirectory", "showOverwriteConfirmation"],
    });
    return result.canceled || result.filePath === ""
      ? undefined
      : result.filePath;
  };
}
