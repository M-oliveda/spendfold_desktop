import { describe, expect, it } from "vitest";

import { createBuildProfile } from "./build-profile.ts";
import {
  appEnvForCi,
  artifactRetentionDays,
  ciNumbers,
  ciOutputs,
  unpackedAppPath,
  unpackedAsarPath,
} from "./ci-profile.ts";

describe("appEnvForCi", () => {
  it.each([
    ["pull_request", "refs/pull/7/merge", "preview"],
    ["push", "refs/heads/main", "production"],
    ["push", "refs/heads/develop", "development"],
    ["push", "refs/heads/release/0.1.0", "staging"],
    ["push", "refs/heads/hotfix/0.1.1", "local"],
    ["push", "refs/heads/feature/x", "local"],
    ["workflow_dispatch", "refs/heads/main", "local"],
  ])("%s on %s builds %s", (eventName, ref, appEnv) => {
    expect(appEnvForCi({ eventName, ref })).toBe(appEnv);
  });
});

describe("artifactRetentionDays", () => {
  it("keeps previews 14 days, development builds 30 and the rest 7", () => {
    expect(artifactRetentionDays("preview")).toBe(14);
    expect(artifactRetentionDays("development")).toBe(30);
    expect(artifactRetentionDays("staging")).toBe(7);
    expect(artifactRetentionDays("production")).toBe(7);
    expect(artifactRetentionDays("local")).toBe(7);
  });
});

describe("ciNumbers", () => {
  const input = {
    runNumber: 42,
    prNumber: 7,
    tags: ["refs/tags/v0.1.0-rc.1"],
    baseVersion: "0.1.0",
  };

  it("gives each environment the numbers its version needs", () => {
    expect(ciNumbers("preview", input)).toEqual({ runNumber: 42, prNumber: 7 });
    expect(ciNumbers("development", input)).toEqual({ runNumber: 42 });
    expect(ciNumbers("staging", input)).toEqual({ rcNumber: 2 });
    expect(ciNumbers("production", input)).toEqual({});
    expect(ciNumbers("local", input)).toEqual({});
  });
});

describe("unpacked paths", () => {
  const profile = createBuildProfile({
    appEnv: "staging",
    baseVersion: "0.1.0",
    rcNumber: 1,
  });

  it("finds the app electron-builder leaves for each target", () => {
    expect(unpackedAppPath(profile, "linux")).toBe(
      "release/linux-unpacked/spendfold-rc"
    );
    expect(unpackedAppPath(profile, "win")).toBe(
      "release/win-unpacked/Spendfold RC.exe"
    );
    expect(unpackedAppPath(profile, "mac-arm64")).toBe(
      "release/mac-arm64/Spendfold RC.app"
    );
    expect(unpackedAppPath(profile, "mac-x64")).toBe(
      "release/mac/Spendfold RC.app"
    );
  });

  it("finds each target's app.asar", () => {
    expect(unpackedAsarPath(profile, "linux")).toBe(
      "release/linux-unpacked/resources/app.asar"
    );
    expect(unpackedAsarPath(profile, "win")).toBe(
      "release/win-unpacked/resources/app.asar"
    );
    expect(unpackedAsarPath(profile, "mac-x64")).toBe(
      "release/mac/Spendfold RC.app/Contents/Resources/app.asar"
    );
  });
});

describe("ciOutputs", () => {
  it("writes the profile, numbers and per-target paths", () => {
    const profile = createBuildProfile({
      appEnv: "preview",
      baseVersion: "0.1.0",
      prNumber: 7,
      runNumber: 42,
    });
    const lines = ciOutputs(profile, { runNumber: 42, prNumber: 7 });
    expect(lines.slice(0, 6)).toEqual([
      "app_env=preview",
      "version=0.1.0-pr.7.42",
      "run_number=42",
      "pr_number=7",
      "rc_number=",
      "retention_days=14",
    ]);
    const unpacked: unknown = JSON.parse(
      (lines[6] ?? "").replace(/^unpacked=/, "")
    );
    expect(unpacked).toMatchObject({
      win: "release/win-unpacked/Spendfold Preview.exe",
    });
    expect(lines[7]).toMatch(/^asar=\{"linux":"release\/linux-unpacked/);
  });

  it("leaves unused numbers empty", () => {
    const profile = createBuildProfile({
      appEnv: "staging",
      baseVersion: "0.1.0",
      rcNumber: 3,
    });
    expect(ciOutputs(profile, { rcNumber: 3 }).slice(2, 5)).toEqual([
      "run_number=",
      "pr_number=",
      "rc_number=3",
    ]);
  });
});
