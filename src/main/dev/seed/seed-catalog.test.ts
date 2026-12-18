import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { classListQuerySchema } from "../../../shared/schemas/class.ts";
import { familyListQuerySchema } from "../../../shared/schemas/family.ts";
import { openDatabase } from "../../db/client.ts";
import { auditEvents } from "../../db/schema.ts";
import { createAuthService } from "../../features/auth/service.ts";
import { createClassesService } from "../../features/classes/service.ts";
import { createFamiliesService } from "../../features/families/service.ts";
import { createLoginThrottle } from "../../session/login-throttle.ts";
import { createSessionStore } from "../../session/session-store.ts";
import { fakeClock, MIGRATIONS, TEST_KDF } from "../../test/accounts.ts";
import {
  CATALOG,
  LONG_CLASS_NAME,
  LONG_FAMILY_NAME,
  textOfLength,
  UNUSED_CLASS,
  UNUSED_FAMILY,
} from "./dataset/catalog.ts";
import { SEED_VERSION } from "./guards.ts";
import { runSeed } from "./run-seed.ts";

import type { ISessionStore } from "../../session/session-store.ts";

// The families and classes step on a real folder (MASTERPLAN 8.1 "Tests").
const PASSWORD = "seed password for tests";

let root: string;
let session: ISessionStore;

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "spendfold-seed-catalog-"));
  const dataDir = join(root, "data");
  const clock = fakeClock();
  await runSeed(
    {
      dataDir,
      password: PASSWORD,
      reset: false,
      currency: "USD",
      anchor: "2026-12-10",
    },
    { clock, kdf: TEST_KDF, scale: 0.01 }
  );
  session = createSessionStore({ onLock: () => undefined });
  const files = {
    databaseFile: join(dataDir, "spendfold.db"),
    keyringFile: join(dataDir, "keyring.json"),
  };
  await createAuthService({
    files,
    openStore: (key) =>
      openDatabase({
        file: files.databaseFile,
        key,
        migrationsFolder: MIGRATIONS,
      }),
    session,
    throttle: createLoginThrottle(clock),
    clock,
    kdf: TEST_KDF,
    onSignIn: () => undefined,
  }).signIn({ username: "admin", password: PASSWORD });
});

afterAll(async () => {
  session.lock("manual");
  await rm(root, { recursive: true, force: true });
});

describe("seed families and classes", () => {
  it("writes the catalog through the services, with its counts", async () => {
    const clock = fakeClock();
    const families = createFamiliesService({ session, clock }).list(
      familyListQuerySchema.parse({ pageSize: 100 })
    );
    const classes = createClassesService({ session, clock }).list(
      classListQuerySchema.parse({ pageSize: 100 })
    );
    expect(families.total).toBe(8);
    expect(classes.total).toBe(30);
    expect(families.rows.map((row) => row.name).sort()).toStrictEqual(
      CATALOG.map((family) => family.name).sort()
    );
    const manifest = JSON.parse(
      await readFile(join(root, "data", "seed-manifest.json"), "utf8")
    ) as { seedVersion: number; counts: Record<string, number> };
    expect(manifest).toMatchObject({
      seedVersion: SEED_VERSION,
      counts: { users: 5, families: 8, classes: 30 },
    });
  });

  it("includes the edge cases", () => {
    const clock = fakeClock();
    const families = createFamiliesService({ session, clock }).list(
      familyListQuerySchema.parse({ pageSize: 100 })
    ).rows;
    const unused = families.find((row) => row.name === UNUSED_FAMILY);
    expect(unused?.classCount).toBe(0);
    const long = families.find((row) => row.name === LONG_FAMILY_NAME);
    expect(Array.from(long?.name ?? "")).toHaveLength(80);
    expect(Array.from(long?.description ?? "")).toHaveLength(500);
    expect(families.some((row) => row.name === "Educación")).toBe(true);

    const classes = createClassesService({ session, clock }).list(
      classListQuerySchema.parse({ pageSize: 100 })
    ).rows;
    expect(classes.find((row) => row.name === LONG_CLASS_NAME)).toMatchObject({
      familyName: LONG_FAMILY_NAME,
    });
    expect(Array.from(LONG_CLASS_NAME)).toHaveLength(80);
    expect(classes.find((row) => row.name === UNUSED_CLASS)?.expenseCount).toBe(
      0
    );
  });

  it("audits every family and class as admin's", () => {
    const created = session
      .db()
      .select({ entity: auditEvents.entity, userId: auditEvents.userId })
      .from(auditEvents)
      .where(eq(auditEvents.action, "CREATE"))
      .all();
    const admin = session.user()?.id;
    const catalog = created.filter(
      (event) => event.entity === "family" || event.entity === "class"
    );
    expect(catalog).toHaveLength(38);
    expect(catalog.every((event) => event.userId === admin)).toBe(true);
  });

  it("builds text of an exact length that ends in a dot", () => {
    expect(textOfLength("ab ", 7)).toBe("ab ab .");
    expect(textOfLength("abc", 2)).toBe("a.");
  });
});
