import {
  DESCRIPTION_MAX_LENGTH,
  NAME_MAX_LENGTH,
} from "../../../../shared/schemas/family.ts";
import { createClassesService } from "../../../features/classes/service.ts";
import { createFamiliesService } from "../../../features/families/service.ts";

import type { ISeedContext } from "../run-seed.ts";

/** Text of exactly `length` characters, built from `phrase`, ending in a dot. */
export function textOfLength(phrase: string, length: number): string {
  return `${phrase.repeat(Math.ceil(length / phrase.length)).slice(0, length - 1)}.`;
}

/** A family name at the 80-character limit (MASTERPLAN 8.1 edge cases). */
export const LONG_FAMILY_NAME = textOfLength(
  "Family with a very long name ",
  NAME_MAX_LENGTH
);

/** A class name at the 80-character limit. */
export const LONG_CLASS_NAME = textOfLength(
  "Class with a very long name ",
  NAME_MAX_LENGTH
);

/** A family that never gets classes, so it can be deleted. */
export const UNUSED_FAMILY = "Archive (unused)";

/** A class that never gets expenses (Phase 7 keeps it so). */
export const UNUSED_CLASS = "Spare class (unused)";

/**
 * The seeded families and their classes (MASTERPLAN 8.1 "Families" and
 * "Classes"): fixed English sample data with some accented names. It is
 * data, not UI, so it is not translated.
 */
export const CATALOG: readonly {
  readonly name: string;
  readonly description: string | null;
  readonly classes: readonly string[];
}[] = [
  {
    name: "Housing",
    description: "Rent, utilities and upkeep of the home.",
    classes: [
      "Rent",
      "Electricity",
      "Water",
      "Gas",
      "Internet",
      "Home insurance",
      "Repairs",
    ],
  },
  {
    name: "Food",
    description: null,
    classes: ["Groceries", "Restaurants", "Café", "Delivery", "Snacks"],
  },
  {
    name: "Transport",
    description: "Getting around.",
    classes: ["Fuel", "Public transport", "Parking", "Car maintenance", "Taxi"],
  },
  {
    name: "Health",
    description: null,
    classes: ["Pharmacy", "Doctor visits", "Dental care", "Gym", UNUSED_CLASS],
  },
  {
    name: "Educación",
    description: "Cursos, libros y matrícula.",
    classes: ["Tuition", "Books & supplies", "Online courses"],
  },
  {
    name: "Leisure",
    description: null,
    classes: ["Cinema", "Concerts", "Travel", "Hobbies"],
  },
  { name: UNUSED_FAMILY, description: null, classes: [] },
  {
    name: LONG_FAMILY_NAME,
    description: textOfLength(
      "A description at the 500-character limit, to check wrapping. ",
      DESCRIPTION_MAX_LENGTH
    ),
    classes: [LONG_CLASS_NAME],
  },
];

/**
 * The families and classes step (MASTERPLAN 8.1): every row goes through
 * the feature services as the signed-in `admin`, so uniqueness (D11), the
 * length limits and the audit events (F5) are the app's own.
 */
export function seedCatalog(context: ISeedContext): Promise<void> {
  const deps = { session: context.session, clock: context.clock };
  const families = createFamiliesService(deps);
  const classes = createClassesService(deps);
  let classCount = 0;
  for (const family of CATALOG) {
    const { id } = families.create({
      name: family.name,
      description: family.description,
    });
    for (const name of family.classes) {
      classes.create({ familyId: id, name, description: null });
      classCount += 1;
    }
  }
  context.count("families", CATALOG.length);
  context.count("classes", classCount);
  return Promise.resolve();
}
