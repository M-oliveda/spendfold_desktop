import type { ISaveFileType } from "./save-dialog.ts";

/** The options of Electron's open dialog that Spendfold sets. */
export interface IOpenDialogOptions {
  title: string;
  defaultPath?: string;
  filters: { name: string; extensions: string[] }[];
  properties: "openFile"[];
}

/** What Electron's open dialog resolves to. */
export interface IOpenDialogResult {
  readonly canceled: boolean;
  readonly filePaths: readonly string[];
}

/** Asks for a file to open; resolves `undefined` when cancelled. */
export type ChooseOpenPath = (
  fileType: ISaveFileType
) => Promise<string | undefined>;

/** What {@link createOpenPathChooser} needs. */
export interface IOpenPathChooserDeps {
  /**
   * Shows Electron's `dialog.showOpenDialog`, attached to the main window
   * when it is open. `index.ts` reads `dialog.showOpenDialog` on every call,
   * so the end-to-end tests can replace it in main.
   */
  readonly show: (options: IOpenDialogOptions) => Promise<IOpenDialogResult>;
  /** The folder the dialog opens in (Documents), when there is one. */
  readonly defaultDir: string | undefined;
  readonly t: (key: string) => string;
}

/**
 * Asks for one file with the native open dialog
 * (https://github.com/electron/electron/blob/v45.2.3/docs/api/dialog.md):
 * the backup to import. `fileType.titleKey` is the open dialog's title.
 */
export function createOpenPathChooser(
  deps: IOpenPathChooserDeps
): ChooseOpenPath {
  return async (fileType) => {
    const result = await deps.show({
      title: deps.t(fileType.titleKey),
      ...(deps.defaultDir === undefined
        ? {}
        : { defaultPath: deps.defaultDir }),
      filters: [
        {
          name: deps.t(fileType.nameKey),
          extensions: [...fileType.extensions],
        },
      ],
      properties: ["openFile"],
    });
    const [path] = result.filePaths;
    return result.canceled || path === undefined || path === ""
      ? undefined
      : path;
  };
}
