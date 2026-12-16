/**
 * One package the app ships and its license (MASTERPLAN 11), as the About
 * page lists it. Built by `collectNotices` in scripts/lib/notices.ts.
 */
export interface INotice {
  readonly name: string;
  readonly version: string;
  /** The SPDX expression from the package, or `UNKNOWN`. */
  readonly license: string;
  /** The package's license file, or `null` when it ships none. */
  readonly text: string | null;
}
