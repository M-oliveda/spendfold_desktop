// Phase 2 spike (MASTERPLAN section 12, ADR 0001 to 0003): proves on one OS
// and architecture that the native modules load in Electron's own Node.js
// and that the database works end to end. Run it from the repository root:
//
//   ELECTRON_RUN_AS_NODE=1 npx electron scripts/spike/native-check.ts
//
// It also proves the seed's host fallback (MASTERPLAN 8.1): Electron's
// Node.js runs this TypeScript file with its built-in type stripping. It
// prints one JSON line and exits non-zero when a check fails. Developer-only
// English output; it writes only to a temporary folder it then removes.
import { randomBytes } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { hash, hashRaw } from "@node-rs/argon2";

import { writeEncryptedCopy } from "../../src/main/db/backup.ts";
import { openDatabase } from "../../src/main/db/client.ts";
import { families } from "../../src/main/db/schema.ts";

const MIGRATIONS = join(import.meta.dirname, "../../drizzle");
const PLAIN_HEADER = Buffer.from("SQLite format 3\0", "latin1");

interface ICheck {
  readonly name: string;
  readonly ok: boolean;
  readonly detail?: string;
}

async function run(): Promise<readonly ICheck[]> {
  const checks: ICheck[] = [];
  const dir = await mkdtemp(join(tmpdir(), "spendfold-spike-"));
  const key = randomBytes(32);
  try {
    const file = join(dir, "spendfold.db");
    const handle = openDatabase({ file, key, migrationsFolder: MIGRATIONS });
    handle.db
      .insert(families)
      .values({
        name: "spike-family",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })
      .run();
    checks.push({
      name: "sqlcipher4",
      ok:
        handle.sqlite.pragma("cipher", { simple: true }) === "sqlcipher" &&
        String(handle.sqlite.pragma("legacy", { simple: true })) === "4",
    });
    const copy = join(dir, "copy.db");
    writeEncryptedCopy(handle.db, copy);
    handle.close();

    const fileBytes = await readFile(file);
    const copyBytes = await readFile(copy);
    checks.push({
      name: "encrypted-at-rest",
      ok:
        !fileBytes.subarray(0, 16).equals(PLAIN_HEADER) &&
        !fileBytes.includes("spike-family"),
    });
    checks.push({
      name: "encrypted-copy",
      ok:
        !copyBytes.subarray(0, 16).equals(PLAIN_HEADER) &&
        !copyBytes.includes("spike-family"),
    });

    const reopened = openDatabase({
      file: copy,
      key,
      migrationsFolder: MIGRATIONS,
    });
    const names = reopened.db
      .select({ name: families.name })
      .from(families)
      .all();
    reopened.close();
    checks.push({
      name: "copy-reopens-with-key",
      ok: names.length === 1 && names[0]?.name === "spike-family",
    });

    // Test-only cost: the real parameters (m = 64 MiB, t = 3) are Phase 5's.
    const options = { memoryCost: 8192, timeCost: 1, parallelism: 1 };
    const encoded = await hash("spike-password", options);
    const raw = await hashRaw("spike-password", {
      ...options,
      outputLen: 32,
      salt: randomBytes(16),
    });
    checks.push({
      name: "argon2id",
      ok: encoded.startsWith("$argon2id$") && raw.length === 32,
    });
  } catch (error) {
    checks.push({
      name: "unexpected",
      ok: false,
      detail: error instanceof Error ? `${error.name}: ${error.message}` : "",
    });
  } finally {
    key.fill(0);
    await rm(dir, { recursive: true, force: true });
  }
  return checks;
}

const checks = await run();
const passed = checks.every((check) => check.ok);
process.stdout.write(
  `${JSON.stringify({
    passed,
    platform: process.platform,
    arch: process.arch,
    node: process.versions.node,
    // Electron's types declare this key, but plain Node.js has no such key.
    electron: (Reflect.get(process.versions, "electron") as unknown) ?? null,
    checks,
  })}\n`
);
process.exitCode = passed ? 0 : 1;
