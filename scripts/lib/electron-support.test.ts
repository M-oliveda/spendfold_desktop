import { describe, expect, it } from "vitest";

import { electronSupportProblems, parseStable } from "./electron-support.ts";

const RELEASES = [
  "47.0.0-nightly.20261215",
  "46.2.0",
  "46.1.0",
  "45.7.1",
  "45.7.0",
  "44.9.3",
  "43.10.0",
  "46.0.0-beta.3",
].map((version) => ({ version }));

describe("parseStable", () => {
  it("reads stable versions only", () => {
    expect(parseStable("45.7.0")).toStrictEqual([45, 7, 0]);
    expect(parseStable("46.0.0-beta.3")).toBeUndefined();
  });
});

describe("electronSupportProblems", () => {
  it("passes the newest patch of a supported major", () => {
    expect(electronSupportProblems("45.7.1", RELEASES)).toStrictEqual([]);
    expect(electronSupportProblems("46.2.0", RELEASES)).toStrictEqual([]);
  });

  it("reports a newer patch of the same major", () => {
    expect(electronSupportProblems("45.7.0", RELEASES)).toStrictEqual([
      "Electron 45.7.1 is out; 45.7.0 may miss security fixes",
    ]);
  });

  it("reports a major that left the support window", () => {
    expect(electronSupportProblems("43.10.0", RELEASES)).toStrictEqual([
      "Electron 43 is no longer supported; supported majors: 46, 45, 44",
    ]);
  });

  it("reports a version it cannot check", () => {
    expect(electronSupportProblems("^45.7.0", RELEASES)).toStrictEqual([
      "Electron ^45.7.0 is not a stable MAJOR.MINOR.PATCH version",
    ]);
    expect(electronSupportProblems("42.0.0", [])).toStrictEqual([
      "Electron 42 is no longer supported; supported majors: ",
    ]);
  });
});
