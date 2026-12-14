import { describe, expect, it } from "vitest";

import {
  checkArtifacts,
  checkVersions,
  formatChecksums,
  mergeMacUpdateInfo,
  toUpdateInfo,
  updateInfoFile,
} from "./release-assets.ts";

import type { IUpdateInfo } from "./release-assets.ts";

const COMPLETE = {
  win: ["rc.yml", "spendfold-0.1.0-rc.1-win-x64-setup.exe", "x.blockmap"],
  linux: [
    "rc-linux.yml",
    "spendfold-0.1.0-rc.1-linux-x86_64.AppImage",
    "spendfold-0.1.0-rc.1-linux-amd64.deb",
  ],
  "mac-arm64": ["rc-mac.yml", "a.dmg", "a.zip"],
  "mac-x64": ["rc-mac.yml", "b.dmg", "b.zip"],
};

describe("updateInfoFile", () => {
  it("names each target's metadata after the channel", () => {
    expect(updateInfoFile("rc", "win")).toBe("rc.yml");
    expect(updateInfoFile("latest", "linux")).toBe("latest-linux.yml");
    expect(updateInfoFile("latest", "mac-x64")).toBe("latest-mac.yml");
  });
});

describe("checkArtifacts", () => {
  it("passes a complete set", () => {
    expect(checkArtifacts(COMPLETE, "rc")).toEqual([]);
  });

  it("reports a missing target, installer or metadata file", () => {
    expect(
      checkArtifacts(
        {
          "mac-arm64": COMPLETE["mac-arm64"],
          linux: ["rc-linux.yml", "x.AppImage"],
          win: ["setup.exe"],
        },
        "rc"
      )
    ).toEqual([
      "installers-linux has no *.deb",
      "installers-win has no rc.yml",
      "installers-mac-x64 is missing",
    ]);
  });

  it("expects the channel's metadata", () => {
    expect(checkArtifacts(COMPLETE, "latest")).toContain(
      "installers-win has no latest.yml"
    );
  });
});

const ARM: IUpdateInfo = {
  version: "0.1.0-rc.1",
  files: [
    { url: "a.zip", sha512: "A1", size: 1 },
    { url: "a.dmg", sha512: "A2", size: 2 },
  ],
  path: "a.zip",
  sha512: "A1",
  releaseDate: "2026-12-12T10:00:00.000Z",
};

const INTEL: IUpdateInfo = {
  version: "0.1.0-rc.1",
  files: [
    { url: "b.zip", sha512: "B1", size: 3, blockMapSize: 9 },
    { url: "a.dmg", sha512: "A2", size: 2 },
  ],
  path: "b.zip",
  sha512: "B1",
  releaseDate: "2026-12-12T11:00:00.000Z",
};

describe("toUpdateInfo", () => {
  it("accepts electron-builder metadata", () => {
    expect(toUpdateInfo(ARM, "rc-mac.yml")).toBe(ARM);
  });

  it.each([
    null,
    "text",
    { ...ARM, version: 1 },
    { ...ARM, path: undefined },
    { ...ARM, sha512: undefined },
    { ...ARM, releaseDate: undefined },
    { ...ARM, files: "a.zip" },
    { ...ARM, files: [{ url: "a.zip", sha512: "x" }] },
    { ...ARM, files: [null] },
  ])("rejects %j", (value) => {
    expect(() => toUpdateInfo(value, "rc-mac.yml")).toThrow(
      /rc-mac\.yml is not/
    );
  });
});

describe("mergeMacUpdateInfo", () => {
  it("lists both architectures once and keeps the later date", () => {
    const merged = mergeMacUpdateInfo(ARM, INTEL);
    expect(merged.files.map((file) => file.url)).toEqual([
      "a.zip",
      "a.dmg",
      "b.zip",
    ]);
    expect(merged.path).toBe("a.zip");
    expect(merged.releaseDate).toBe(INTEL.releaseDate);
    expect(
      mergeMacUpdateInfo({ ...ARM, releaseDate: "2026-12-13" }, INTEL)
        .releaseDate
    ).toBe("2026-12-13");
  });

  it("refuses builds of different versions", () => {
    expect(() =>
      mergeMacUpdateInfo(ARM, { ...INTEL, version: "0.1.0-rc.2" })
    ).toThrow(/differ/);
  });
});

describe("checkVersions", () => {
  it("reports metadata that announces another version", () => {
    expect(
      checkVersions(
        { "rc.yml": ARM, "rc-linux.yml": { ...ARM, version: "0.0.9" } },
        "0.1.0-rc.1"
      )
    ).toEqual(["rc-linux.yml announces 0.0.9, expected 0.1.0-rc.1"]);
  });
});

describe("formatChecksums", () => {
  it("writes sha256sum lines sorted by name", () => {
    expect(
      formatChecksums([
        { name: "b.zip", sha256: "22" },
        { name: "a.exe", sha256: "11" },
      ])
    ).toBe("11  a.exe\n22  b.zip\n");
    expect(formatChecksums([])).toBe("");
  });
});
