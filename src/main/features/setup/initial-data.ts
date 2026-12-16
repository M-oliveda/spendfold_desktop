import { renameSync } from "node:fs";

import { AUDIT_ENTITIES } from "../../../shared/audit.ts";
import { wipe } from "../../crypto/data-key.ts";
import { KDF_PARAMS } from "../../crypto/kdf.ts";
import {
  deriveSealKey,
  RECOVERY_AAD,
  sealEntry,
  sealWith,
  userAad,
  writeKeyring,
} from "../../crypto/keyring.ts";
import { openDatabase } from "../../db/client.ts";
import { recordAudit } from "../audit/repository.ts";
import { insertInitialSettings } from "../settings/repository.ts";
import { insertUser } from "../users/repository.ts";
import { partialFiles, removePartialFiles } from "./folder-state.ts";

import type { SessionUser } from "../../../shared/schemas/auth.ts";
import type { IKdfParams } from "../../crypto/kdf.ts";
import type { IDatabaseHandle } from "../../db/client.ts";
import type { IClock } from "../../lib/clock.ts";
import type { IStoreFiles } from "./folder-state.ts";

/** The first admin, already validated by the shared schemas. */
export interface IFirstAdmin {
  readonly username: string;
  readonly displayName: string;
  readonly password: string;
}

/** The new folder's admin and its database, open with the data key. */
export interface IInitialData {
  readonly user: SessionUser;
  readonly handle: IDatabaseHandle;
}

/** What {@link createInitialData} needs. */
export interface IInitialDataInput {
  readonly files: IStoreFiles;
  readonly migrationsFolder: string;
  readonly currency: string;
  readonly admin: IFirstAdmin;
  /** The new data key; the caller owns and wipes it. */
  readonly dek: Buffer;
  /** The recovery key's bytes (the KDF input). */
  readonly recoveryKey: Uint8Array;
  readonly clock: IClock;
  readonly kdf?: IKdfParams | undefined;
}

/**
 * Builds a new data folder (MASTERPLAN 4.5, 4.6 `/setup`; also run by the
 * seed, section 8.1): the database with every migration, the settings row,
 * the first admin and its audit event, and the keyring with the admin's and
 * the recovery entries.
 *
 * Both files are written under `.partial` names, the database is closed
 * (Windows cannot rename an open file), then the database is renamed and the
 * keyring renamed **last**: the keyring's arrival is what makes the folder
 * "set up". A failure removes the partial files and leaves the folder as it
 * was. The database is then opened again at its final name for the caller,
 * which closes it.
 */
export async function createInitialData(
  input: IInitialDataInput
): Promise<IInitialData> {
  const kdf = input.kdf ?? KDF_PARAMS;
  const partial = partialFiles(input.files);
  removePartialFiles(input.files);
  // Argon2id runs before the database opens, so the transaction below stays
  // synchronous.
  const adminKey = await deriveSealKey(input.admin.password, kdf);
  let databaseRenamed = false;
  try {
    const recovery = await sealEntry(
      input.dek,
      input.recoveryKey,
      RECOVERY_AAD,
      kdf
    );
    const handle = openDatabase({
      file: partial.databaseFile,
      key: input.dek,
      migrationsFolder: input.migrationsFolder,
    });
    let user: SessionUser;
    try {
      user = handle.db.transaction((tx) => {
        const now = input.clock.now().toISOString();
        insertInitialSettings(tx, { currency: input.currency, now });
        const id = insertUser(tx, {
          username: input.admin.username,
          displayName: input.admin.displayName,
          role: "ADMIN",
          mustChangePassword: false,
          now,
        });
        recordAudit(tx, {
          userId: id,
          action: "CREATE",
          entity: AUDIT_ENTITIES.user,
          entityId: id,
          at: now,
        });
        writeKeyring(partial.keyringFile, {
          version: 1,
          users: [
            {
              userId: id,
              username: input.admin.username,
              ...sealWith(adminKey, input.dek, userAad(id)),
            },
          ],
          recovery,
        });
        return {
          id,
          username: input.admin.username,
          displayName: input.admin.displayName,
          role: "ADMIN" as const,
          mustChangePassword: false,
        };
      });
    } finally {
      handle.close();
    }
    renameSync(partial.databaseFile, input.files.databaseFile);
    databaseRenamed = true;
    renameSync(partial.keyringFile, input.files.keyringFile);
    return {
      user,
      handle: openDatabase({
        file: input.files.databaseFile,
        key: input.dek,
        migrationsFolder: input.migrationsFolder,
      }),
    };
  } catch (error) {
    // The database is this setup's own new file: move it back so the folder
    // is empty again rather than "incomplete".
    if (databaseRenamed) {
      renameSync(input.files.databaseFile, partial.databaseFile);
    }
    removePartialFiles(input.files);
    throw error;
  } finally {
    wipe(adminKey.kek);
  }
}
