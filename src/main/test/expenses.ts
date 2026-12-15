// Test-only helpers for the expenses and attachments integration tests
// (MASTERPLAN 7): a real data folder with the admin signed in, a small
// catalog, the services, and files with valid signatures made in code.
// Never imported by the app.
import { createAttachmentsService } from "../features/attachments/service.ts";
import { createExpensesService } from "../features/expenses/service.ts";
import { createSettingsService } from "../features/settings/service.ts";
import { createCatalogWorld } from "./catalog.ts";

import type { ISaveFileType } from "../app/save-dialog.ts";
import type { IAttachmentsService } from "../features/attachments/service.ts";
import type { IExpensesService } from "../features/expenses/service.ts";
import type { ISettingsService } from "../features/settings/service.ts";
import type { ICatalogWorld } from "./catalog.ts";

/** A signed-in folder with two families, three classes and the services. */
export interface IExpensesWorld extends ICatalogWorld {
  readonly expenses: IExpensesService;
  readonly attachments: IAttachmentsService;
  readonly settings: ISettingsService;
  /** Class ids: `rent` and `power` in Housing, `food` in Groceries. */
  readonly ids: {
    readonly housing: number;
    readonly groceries: number;
    readonly rent: number;
    readonly power: number;
    readonly food: number;
  };
  /** What the save dialog answers next; `undefined` cancels. */
  readonly dialog: { answer: string | undefined };
  /** Every save dialog shown: the suggested name and the file type. */
  readonly dialogs: { name: string; fileType: ISaveFileType }[];
}

/** Creates an expenses world; call `world.cleanup()` afterwards. */
export async function createExpensesWorld(): Promise<IExpensesWorld> {
  const catalog = await createCatalogWorld();
  const { world } = catalog;
  const housing = catalog.families.create({
    name: "Housing",
    description: null,
  }).id;
  const groceries = catalog.families.create({
    name: "Groceries",
    description: null,
  }).id;
  const klass = (familyId: number, name: string): number =>
    catalog.classes.create({ familyId, name, description: null }).id;
  const ids = {
    housing,
    groceries,
    rent: klass(housing, "Rent"),
    power: klass(housing, "Power"),
    food: klass(groceries, "Food"),
  };
  const dialog: { answer: string | undefined } = { answer: undefined };
  const dialogs: { name: string; fileType: ISaveFileType }[] = [];
  const deps = { session: world.session, clock: world.clock };
  return {
    ...catalog,
    expenses: createExpensesService(deps),
    attachments: createAttachmentsService({
      session: world.session,
      choosePath: (name, fileType) => {
        dialogs.push({ name, fileType });
        return Promise.resolve(dialog.answer);
      },
    }),
    settings: createSettingsService({ session: world.session }),
    ids,
    dialog,
    dialogs,
  };
}

/** A PNG signature followed by `seed` and padding up to `size` bytes. */
export function pngBytes(seed = 0, size = 64): Uint8Array<ArrayBuffer> {
  const file = new Uint8Array(size);
  file.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, seed]);
  return file;
}

/** A tiny PDF-shaped file that differs by `seed`. */
export function pdfBytes(seed = 0): Uint8Array<ArrayBuffer> {
  return new TextEncoder().encode(`%PDF-1.4\n% ${String(seed)}\n%%EOF\n`);
}
