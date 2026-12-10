/**
 * i18next plural suffixes. Languages need different plural forms (French
 * has `_many`, English does not), so keys are compared without them.
 */
const PLURAL_SUFFIX = /_(?:zero|one|two|few|many|other)$/u;

/** How a translation file differs from the reference language's. */
export interface ILocaleDiff {
  /** Keys the reference has and this file lacks. */
  readonly missing: readonly string[];
  /** Keys whose value is an empty or blank string. */
  readonly empty: readonly string[];
  /** Keys this file has and the reference lacks. */
  readonly extra: readonly string[];
  /** Keys whose value is neither a string nor a nested object. */
  readonly invalid: readonly string[];
}

interface IFlatKeys {
  readonly keys: Set<string>;
  readonly empty: string[];
  readonly invalid: string[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function flatten(
  tree: Readonly<Record<string, unknown>>,
  prefix: string,
  into: IFlatKeys
): void {
  for (const [name, value] of Object.entries(tree)) {
    const path = prefix === "" ? name : `${prefix}.${name}`;
    if (isRecord(value)) {
      flatten(value, path, into);
    } else if (typeof value === "string") {
      into.keys.add(path.replace(PLURAL_SUFFIX, ""));
      if (value.trim() === "") {
        into.empty.push(path);
      }
    } else {
      into.invalid.push(path);
    }
  }
}

function flattenTree(tree: unknown): IFlatKeys {
  const flat: IFlatKeys = { keys: new Set(), empty: [], invalid: [] };
  if (isRecord(tree)) {
    flatten(tree, "", flat);
  } else {
    flat.invalid.push("(root)");
  }
  return flat;
}

/**
 * Compares one translation file with the reference language's file
 * (MASTERPLAN 4.9: no locale may miss a key or leave one empty). Results are
 * sorted, so they read well in a test failure or a CLI report.
 */
export function diffLocale(
  reference: unknown,
  candidate: unknown
): ILocaleDiff {
  const ref = flattenTree(reference);
  const cand = flattenTree(candidate);
  const sorted = (values: Iterable<string>): readonly string[] =>
    [...values].sort();
  return {
    missing: sorted([...ref.keys].filter((key) => !cand.keys.has(key))),
    empty: sorted(cand.empty),
    extra: sorted([...cand.keys].filter((key) => !ref.keys.has(key))),
    invalid: sorted(cand.invalid),
  };
}

/** Tells whether a diff found no problem. */
export function isCleanDiff(diff: ILocaleDiff): boolean {
  return (
    diff.missing.length === 0 &&
    diff.empty.length === 0 &&
    diff.extra.length === 0 &&
    diff.invalid.length === 0
  );
}
