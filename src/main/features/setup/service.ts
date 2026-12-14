import { randomInt } from "node:crypto";

import {
  formatRecoveryKey,
  normalizeRecoveryKeyGroup,
  RECOVERY_KEY_GROUP_COUNT,
  recoveryKeyGroups,
} from "../../../shared/recovery-key.ts";
import { createDataKey, wipe } from "../../crypto/data-key.ts";
import { generateRecoveryKey } from "../../crypto/recovery-key.ts";
import { AppError } from "../../lib/app-error.ts";
import { readFolderState } from "./folder-state.ts";
import { createInitialData } from "./initial-data.ts";

import type { SessionUser } from "../../../shared/schemas/auth.ts";
import type {
  SetupPrepare,
  setupCompleteSchema,
} from "../../../shared/schemas/setup.ts";
import type { z } from "../../../shared/zod.ts";
import type { IKdfParams } from "../../crypto/kdf.ts";
import type { IRecoveryKey } from "../../crypto/recovery-key.ts";
import type { IClock } from "../../lib/clock.ts";
import type { ISessionStore } from "../../session/session-store.ts";
import type { IStoreFiles } from "./folder-state.ts";

/** What {@link createSetupService} needs. */
export interface ISetupServiceDeps {
  readonly files: IStoreFiles;
  readonly migrationsFolder: string;
  readonly session: ISessionStore;
  readonly clock: IClock;
  readonly kdf?: IKdfParams;
  /** Picks the two groups to retype; random by default, fixed in tests. */
  readonly pickGroups?: () => readonly [number, number];
  /** Runs after the new admin is signed in. */
  readonly onSignIn: () => void;
}

/** The first-run wizard's two steps (MASTERPLAN 4.6 `/setup`). */
export interface ISetupService {
  /** `setup:prepare`: a new recovery key to show; nothing is written. */
  prepare: () => SetupPrepare;
  /** `setup:complete`: builds the data folder and signs the admin in. */
  complete: (
    input: z.output<typeof setupCompleteSchema>
  ) => Promise<SessionUser>;
}

/** Two different group indexes, in order. */
export function pickRandomGroups(): readonly [number, number] {
  const first = randomInt(RECOVERY_KEY_GROUP_COUNT);
  const second =
    (first + 1 + randomInt(RECOVERY_KEY_GROUP_COUNT - 1)) %
    RECOVERY_KEY_GROUP_COUNT;
  return first < second ? [first, second] : [second, first];
}

interface IPending {
  readonly dek: Buffer;
  readonly recovery: IRecoveryKey;
  readonly groups: readonly [number, number];
}

/**
 * Creates the setup service. Main keeps the data key and the recovery key
 * between the two steps, so quitting the wizard early writes nothing.
 */
export function createSetupService(deps: ISetupServiceDeps): ISetupService {
  let pending: IPending | undefined;

  function requireFirstRun(): void {
    if (
      deps.session.user() !== undefined ||
      readFolderState(deps.files) !== "setup"
    ) {
      throw new AppError("SETUP_ALREADY_DONE");
    }
  }

  function discard(): void {
    if (pending !== undefined) {
      wipe(pending.dek);
      wipe(pending.recovery.bytes);
      pending = undefined;
    }
  }

  return {
    prepare: () => {
      requireFirstRun();
      discard();
      const recovery = generateRecoveryKey();
      const groups = (deps.pickGroups ?? pickRandomGroups)();
      pending = { dek: createDataKey(), recovery, groups };
      return {
        recoveryKey: formatRecoveryKey(recovery.text),
        confirmGroups: [groups[0], groups[1]],
      };
    },

    complete: async (input) => {
      requireFirstRun();
      const current = pending;
      const expected =
        current === undefined
          ? []
          : current.groups.map(
              (index) => recoveryKeyGroups(current.recovery.text)[index]
            );
      const wrong = input.confirmation
        .map((typed, position) =>
          normalizeRecoveryKeyGroup(typed) === expected[position]
            ? undefined
            : position
        )
        .filter((position) => position !== undefined);
      if (current === undefined || wrong.length > 0) {
        throw new AppError("VALIDATION_FAILED", {
          issues: wrong.map((position) => ({
            path: ["confirmation", position],
            code: "custom",
          })),
        });
      }

      const { user, handle } = await createInitialData({
        files: deps.files,
        migrationsFolder: deps.migrationsFolder,
        currency: input.currency,
        admin: input.admin,
        dek: current.dek,
        recoveryKey: current.recovery.bytes,
        clock: deps.clock,
        ...(deps.kdf === undefined ? {} : { kdf: deps.kdf }),
      });
      // The session owns the data key from here; only the recovery key is
      // wiped.
      wipe(current.recovery.bytes);
      pending = undefined;
      deps.session.begin(user, handle, current.dek);
      deps.onSignIn();
      return user;
    },
  };
}
