// Test-only helpers for the families and classes integration tests
// (MASTERPLAN 7): a real data folder with the admin signed in, the two
// services, and a fake exporter. Never imported by the app.
import { auditEvents, expenses } from "../db/schema.ts";
import { createClassesService } from "../features/classes/service.ts";
import { createFamiliesService } from "../features/families/service.ts";
import { createWorld, setUpWorld } from "./accounts.ts";

import type { IClassesService } from "../features/classes/service.ts";
import type { ICsvExporter, ICsvFile } from "../features/export/service.ts";
import type { IFamiliesService } from "../features/families/service.ts";
import type { ITestWorld } from "./accounts.ts";

/** A signed-in data folder with the catalog services. */
export interface ICatalogWorld {
  readonly world: ITestWorld;
  readonly families: IFamiliesService;
  readonly classes: IClassesService;
  /** A fake exporter for the handlers; it records what it saves. */
  readonly exporter: ICsvExporter;
  /** Every file the fake exporter was asked to save. */
  readonly saved: ICsvFile[];
  /** Adds an expense to a class, straight into the database. */
  readonly addExpense: (classId: number) => void;
  /** The audit events, oldest first. */
  readonly audit: () => {
    action: string;
    entity: string;
    entityId: number | null;
  }[];
}

/** Creates a catalog world; call `world.cleanup()` afterwards. */
export async function createCatalogWorld(): Promise<ICatalogWorld> {
  const world = await createWorld();
  await setUpWorld(world);
  const saved: ICsvFile[] = [];
  const exporter: ICsvExporter = {
    save: (file) => {
      saved.push(file);
      return Promise.resolve({ saved: true });
    },
  };
  const deps = { session: world.session, clock: world.clock };
  return {
    world,
    families: createFamiliesService(deps),
    classes: createClassesService(deps),
    exporter,
    saved,
    addExpense: (classId) => {
      const now = world.clock.now().toISOString();
      world.session
        .db()
        .insert(expenses)
        .values({
          classId,
          spentOn: "2026-12-01",
          amountMinor: 100,
          createdBy: world.session.user()?.id ?? 0,
          createdAt: now,
          updatedAt: now,
        })
        .run();
    },
    audit: () =>
      world.session
        .db()
        .select({
          action: auditEvents.action,
          entity: auditEvents.entity,
          entityId: auditEvents.entityId,
        })
        .from(auditEvents)
        .all(),
  };
}

/** A handler's call context; the catalog handlers do not read it. */
export const CALL_CONTEXT = {
  correlationId: "c",
  logger: undefined as never,
  session: null,
};
