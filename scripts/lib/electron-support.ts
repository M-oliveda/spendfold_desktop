// Electron security releases (MASTERPLAN 13): Electron supports its three
// newest stable majors and ships security fixes as patch releases of each
// (https://www.electronjs.org/docs/latest/tutorial/electron-timelines).
// The weekly check in scheduled.yml fails when the pinned version has left
// that window or a newer patch of its major exists.

/** One entry of https://releases.electronjs.org/releases.json. */
export interface IElectronRelease {
  readonly version: string;
}

/** How many stable majors Electron supports at once. */
export const SUPPORTED_MAJORS = 3;

type Version = readonly [major: number, minor: number, patch: number];

/** A stable `MAJOR.MINOR.PATCH`, or `undefined` for prereleases. */
export function parseStable(version: string): Version | undefined {
  const match = /^(\d+)\.(\d+)\.(\d+)$/u.exec(version);
  return match === null
    ? undefined
    : [Number(match[1]), Number(match[2]), Number(match[3])];
}

function compare(left: Version, right: Version): number {
  return left[0] - right[0] || left[1] - right[1] || left[2] - right[2];
}

/**
 * What is wrong with the pinned Electron version, in English (developer
 * output), or an empty list.
 *
 * @param installed - The exact version in package.json.
 * @param releases - Electron's published releases, any order.
 */
export function electronSupportProblems(
  installed: string,
  releases: readonly IElectronRelease[]
): readonly string[] {
  const pinned = parseStable(installed);
  if (pinned === undefined) {
    return [`Electron ${installed} is not a stable MAJOR.MINOR.PATCH version`];
  }
  const stable = releases.flatMap((release) => {
    const version = parseStable(release.version);
    return version === undefined ? [] : [version];
  });
  const majors = [...new Set(stable.map(([major]) => major))]
    .toSorted((left, right) => right - left)
    .slice(0, SUPPORTED_MAJORS);
  const problems: string[] = [];
  if (!majors.includes(pinned[0])) {
    problems.push(
      `Electron ${String(pinned[0])} is no longer supported; supported majors: ${majors.join(", ")}`
    );
  }
  const newest = stable
    .filter(([major]) => major === pinned[0])
    .toSorted(compare)
    .at(-1);
  if (newest !== undefined && compare(newest, pinned) > 0) {
    problems.push(
      `Electron ${newest.join(".")} is out; ${installed} may miss security fixes`
    );
  }
  return problems;
}
