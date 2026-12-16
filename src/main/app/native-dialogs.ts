import { createOpenPathChooser } from "./open-dialog.ts";
import { createSavePathChooser } from "./save-dialog.ts";

import type {
  ChooseOpenPath,
  IOpenDialogOptions,
  IOpenDialogResult,
} from "./open-dialog.ts";
import type {
  ChooseSavePath,
  ISaveDialogOptions,
  ISaveDialogResult,
} from "./save-dialog.ts";

/** Electron's `dialog`, as far as Spendfold uses it to choose files. */
export interface IFileDialogs<Window> {
  showSaveDialog: ((
    options: ISaveDialogOptions
  ) => Promise<ISaveDialogResult>) &
    ((
      parent: Window,
      options: ISaveDialogOptions
    ) => Promise<ISaveDialogResult>);
  showOpenDialog: ((
    options: IOpenDialogOptions
  ) => Promise<IOpenDialogResult>) &
    ((
      parent: Window,
      options: IOpenDialogOptions
    ) => Promise<IOpenDialogResult>);
}

/** What {@link createFileChoosers} needs. */
export interface IFileChoosersDeps<Window> {
  /**
   * Electron's `dialog`, read on every call so the end-to-end tests can
   * replace its methods in main.
   */
  readonly dialogs: () => IFileDialogs<Window>;
  /** The main window, when it is open: the dialogs attach to it. */
  readonly parent: () => Window | undefined;
  /** The folder the dialogs open in (Documents), when there is one. */
  readonly defaultDir: string | undefined;
  readonly t: (key: string) => string;
}

/**
 * The native save and open dialogs (MASTERPLAN 4.8 and 4.10), attached to
 * the main window while it is open, so they are modal to it.
 */
export function createFileChoosers<Window>(deps: IFileChoosersDeps<Window>): {
  readonly choosePath: ChooseSavePath;
  readonly chooseOpenPath: ChooseOpenPath;
} {
  return {
    choosePath: createSavePathChooser({
      show: (options) => {
        const parent = deps.parent();
        return parent === undefined
          ? deps.dialogs().showSaveDialog(options)
          : deps.dialogs().showSaveDialog(parent, options);
      },
      defaultDir: deps.defaultDir,
      t: deps.t,
    }),
    chooseOpenPath: createOpenPathChooser({
      show: (options) => {
        const parent = deps.parent();
        return parent === undefined
          ? deps.dialogs().showOpenDialog(options)
          : deps.dialogs().showOpenDialog(parent, options);
      },
      defaultDir: deps.defaultDir,
      t: deps.t,
    }),
  };
}

/** The options of Electron's message boxes that Spendfold sets. */
export interface IMessageBoxOptions {
  type: "info" | "question";
  message: string;
  detail: string;
  buttons: string[];
  defaultId: number;
  cancelId: number;
  noLink: true;
}

/** Electron's `dialog`, as far as Spendfold uses its message boxes. */
export interface IMessageBoxes<Window> {
  showMessageBox: (
    parent: Window,
    options: IMessageBoxOptions
  ) => Promise<{ readonly response: number }>;
  showMessageBoxSync: (parent: Window, options: IMessageBoxOptions) => number;
}

/** A question with buttons; the first accepts, the second cancels. */
export interface IPrompt {
  readonly message: string;
  readonly detail: string;
  readonly buttons: readonly string[];
}

/**
 * The window's message boxes: `ask` for the update prompts (resolves with
 * the button chosen), and `confirmLeave` for unsaved changes, where "Stay"
 * is the default and the Escape answer, because losing work needs a choice.
 */
export function createMessageBoxes<Window>(
  dialogs: IMessageBoxes<Window>,
  window: Window,
  t: (key: string) => string
): {
  readonly ask: (prompt: IPrompt) => Promise<number>;
  readonly confirmLeave: () => boolean;
} {
  return {
    ask: async (prompt) => {
      const { response } = await dialogs.showMessageBox(window, {
        type: "info",
        message: prompt.message,
        detail: prompt.detail,
        buttons: [...prompt.buttons],
        defaultId: 0,
        cancelId: 1,
        noLink: true,
      });
      return response;
    },
    confirmLeave: () =>
      dialogs.showMessageBoxSync(window, {
        type: "question",
        message: t("app:unsaved.message"),
        detail: t("app:unsaved.detail"),
        buttons: [t("app:unsaved.leave"), t("app:unsaved.stay")],
        defaultId: 1,
        cancelId: 1,
        noLink: true,
      }) === 0,
  };
}
