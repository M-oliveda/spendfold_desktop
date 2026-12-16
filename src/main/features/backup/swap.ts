import {
  closeSync,
  existsSync,
  fsyncSync,
  openSync,
  readFileSync,
  renameSync,
  rmSync,
  writeSync,
} from "node:fs";
import { join } from "node:path";

import { z } from "../../../shared/zod.ts";

// Replacing the data folder's files with an imported backup (MASTERPLAN
// 4.10, owner decisions, Phase 9; ADR 0010). The swap is renames only:
// each live file becomes `*.previous`, then each staged file becomes the
// live one. A journal written first records the plan; while it exists the
// swap is not done, and a start-up after a crash rolls it back. Deleting
// the journal is the commit point. One generation of `*.previous` files
// stays until the next import.

/** The journal's name in the data folder. */
export const IMPORT_JOURNAL = "import-journal.json";

/** The folder of staged backups in the data folder. */
export const IMPORT_STAGING = ".import";

/** The suffix of the files an import replaced. */
export const PREVIOUS_SUFFIX = ".previous";

const journalSchema = z.strictObject({
  version: z.literal(1),
  files: z.array(z.strictObject({ live: z.string(), staged: z.string() })),
});

/** One file of the swap: the live path and the staged one that replaces it. */
export interface ISwapFile {
  readonly live: string;
  readonly staged: string;
}

/** What {@link createFileSwap} needs; tests fail single steps. */
export interface IFileSwapDeps {
  readonly dataDir: string;
  /** `fs.renameSync`. */
  readonly rename?: (from: string, to: string) => void;
}

/** The swap of an import. */
export interface IFileSwap {
  /**
   * Swaps `files` in, behind a journal, and commits when `commit` returns.
   * On any failure the live files are restored and the error rethrown.
   */
  run: (files: readonly ISwapFile[]) => void;
  /**
   * Rolls back an import a crash interrupted. Runs at start-up before the
   * database is opened; also removes staged backups left behind.
   *
   * @returns whether there was an import to roll back.
   */
  recover: () => boolean;
}

function writeDurably(path: string, text: string): void {
  const temporary = `${path}.tmp`;
  const fd = openSync(temporary, "w", 0o600);
  try {
    writeSync(fd, text);
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
  renameSync(temporary, path);
}

/** Creates the swap for a data folder. */
export function createFileSwap(deps: IFileSwapDeps): IFileSwap {
  const rename = deps.rename ?? renameSync;
  const journalPath = join(deps.dataDir, IMPORT_JOURNAL);

  /** Puts every `*.previous` file back; safe to run again. */
  function restore(files: readonly ISwapFile[]): void {
    for (const file of files) {
      const previous = `${file.live}${PREVIOUS_SUFFIX}`;
      if (existsSync(previous)) {
        rename(previous, file.live);
      }
    }
    rmSync(journalPath, { force: true });
  }

  return {
    run: (files) => {
      // The last import's files go now: they would be overwritten anyway.
      for (const file of files) {
        rmSync(`${file.live}${PREVIOUS_SUFFIX}`, { force: true });
      }
      writeDurably(
        journalPath,
        JSON.stringify({ version: 1, files: [...files] })
      );
      try {
        for (const file of files) {
          rename(file.live, `${file.live}${PREVIOUS_SUFFIX}`);
        }
        for (const file of files) {
          rename(file.staged, file.live);
        }
      } catch (error) {
        restore(files);
        throw error;
      }
      rmSync(journalPath);
    },
    recover: () => {
      rmSync(join(deps.dataDir, IMPORT_STAGING), {
        recursive: true,
        force: true,
      });
      if (!existsSync(journalPath)) {
        return false;
      }
      const journal = journalSchema.parse(
        JSON.parse(readFileSync(journalPath, "utf8"))
      );
      restore(journal.files);
      return true;
    },
  };
}
