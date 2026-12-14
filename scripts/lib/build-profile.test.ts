import { describe, expect, it } from "vitest";

import {
  createBuildProfile,
  electronBuilderOverrides,
  nextRcNumber,
  profileInputFromEnv,
} from "./build-profile.ts";

describe("createBuildProfile", () => {
  it("keeps the production identity and version", () => {
    expect(
      createBuildProfile({ appEnv: "production", baseVersion: "1.2.3" })
    ).toEqual({
      appEnv: "production",
      version: "1.2.3",
      appId: "dev.moliveda.spendfold",
      productName: "Spendfold",
      linuxName: "spendfold",
      updateChannel: "latest",
    });
  });

  it("names a local build apart from production and never updates it", () => {
    expect(
      createBuildProfile({ appEnv: "local", baseVersion: "0.1.0" })
    ).toEqual({
      appEnv: "local",
      version: "0.1.0",
      appId: "dev.moliveda.spendfold.local",
      productName: "Spendfold Local",
      linuxName: "spendfold-local",
      updateChannel: undefined,
    });
  });

  it("stamps a preview build with the pull request and run numbers", () => {
    const profile = createBuildProfile({
      appEnv: "preview",
      baseVersion: "0.1.0",
      prNumber: 7,
      runNumber: 42,
    });
    expect(profile.version).toBe("0.1.0-pr.7.42");
    expect(profile.appId).toBe("dev.moliveda.spendfold.preview");
    expect(profile.productName).toBe("Spendfold Preview");
    expect(profile.updateChannel).toBeUndefined();
  });

  it("stamps a development build with the run number", () => {
    const profile = createBuildProfile({
      appEnv: "development",
      baseVersion: "0.1.0",
      runNumber: 12,
    });
    expect(profile.version).toBe("0.1.0-dev.12");
    expect(profile.appId).toBe("dev.moliveda.spendfold.dev");
    expect(profile.linuxName).toBe("spendfold-dev");
    expect(profile.updateChannel).toBeUndefined();
  });

  it("stamps a staging build with its release candidate number", () => {
    const profile = createBuildProfile({
      appEnv: "staging",
      baseVersion: "0.1.0",
      rcNumber: 2,
    });
    expect(profile.version).toBe("0.1.0-rc.2");
    expect(profile.appId).toBe("dev.moliveda.spendfold.rc");
    expect(profile.productName).toBe("Spendfold RC");
    expect(profile.updateChannel).toBe("rc");
  });

  it.each([
    { appEnv: "preview", runNumber: 1 },
    { appEnv: "preview", prNumber: 1 },
    { appEnv: "preview", prNumber: 0, runNumber: 1 },
    { appEnv: "development" },
    { appEnv: "development", runNumber: 1.5 },
    { appEnv: "staging" },
  ] as const)("rejects a $appEnv build without its numbers", (input) => {
    expect(() =>
      createBuildProfile({ ...input, baseVersion: "0.1.0" })
    ).toThrow(/needs a positive/);
  });

  it.each(["1.0", "1.0.0-rc.1", "v1.0.0", ""])(
    "rejects the base version %j",
    (baseVersion) => {
      expect(() =>
        createBuildProfile({ appEnv: "production", baseVersion })
      ).toThrow(/MAJOR\.MINOR\.PATCH/);
    }
  );
});

describe("nextRcNumber", () => {
  it("starts at 1 when the version has no release candidate", () => {
    expect(nextRcNumber([], "0.1.0")).toBe(1);
    expect(nextRcNumber(["v0.0.9-rc.3", "v0.1.0"], "0.1.0")).toBe(1);
  });

  it("counts up from the highest release candidate, refs or plain names", () => {
    expect(
      nextRcNumber(
        ["refs/tags/v0.1.0-rc.2", "v0.1.0-rc.10", "v0.1.0-rc.9"],
        "0.1.0"
      )
    ).toBe(11);
  });

  it("ignores tags that only look like release candidates", () => {
    expect(
      nextRcNumber(["v0.1.0-rc.", "v0.1.0-rc.2a", "v0.1.0-rc.1.1"], "0.1.0")
    ).toBe(1);
  });
});

describe("profileInputFromEnv", () => {
  it("reads the CI numbers", () => {
    expect(
      profileInputFromEnv("preview", "0.1.0", {
        BUILD_RUN_NUMBER: "42",
        BUILD_PR_NUMBER: "7",
        BUILD_RC_NUMBER: "",
      })
    ).toEqual({
      appEnv: "preview",
      baseVersion: "0.1.0",
      runNumber: 42,
      prNumber: 7,
      rcNumber: undefined,
    });
  });

  it("leaves a malformed number for createBuildProfile to reject", () => {
    const input = profileInputFromEnv("development", "0.1.0", {
      BUILD_RUN_NUMBER: "abc",
    });
    expect(() => createBuildProfile(input)).toThrow(/needs a positive/);
  });
});

describe("electronBuilderOverrides", () => {
  it("overrides the identity and publishes to the profile's channel", () => {
    const profile = createBuildProfile({
      appEnv: "staging",
      baseVersion: "0.1.0",
      rcNumber: 1,
    });
    expect(electronBuilderOverrides(profile)).toEqual([
      "-c.extraMetadata.version=0.1.0-rc.1",
      "-c.extraMetadata.productName=Spendfold RC",
      "-c.appId=dev.moliveda.spendfold.rc",
      "-c.productName=Spendfold RC",
      "-c.linux.executableName=spendfold-rc",
      "-c.deb.packageName=spendfold-rc",
      "-c.publish.channel=rc",
    ]);
  });

  it("sets no channel for builds that never update", () => {
    const profile = createBuildProfile({
      appEnv: "local",
      baseVersion: "0.1.0",
    });
    expect(electronBuilderOverrides(profile).join(" ")).not.toContain(
      "channel"
    );
  });
});
