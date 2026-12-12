// CI only (`.github/workflows/ci.yml`, job `profile`): decides once per run
// which environment the installers are built for and with which numbers
// (MASTERPLAN 10.1), and writes them to GITHUB_OUTPUT for the packaging
// jobs. Reads GITHUB_EVENT_NAME, GITHUB_REF, GITHUB_RUN_NUMBER, PR_NUMBER
// and RC_TAGS (the `git ls-remote --tags` output, staging only). The logic
// is in scripts/lib/ci-profile.ts. Developer-only English output.
import { appendFileSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { createBuildProfile } from "./lib/build-profile.ts";
import { appEnvForCi, ciNumbers, ciOutputs } from "./lib/ci-profile.ts";

try {
  const { version } = JSON.parse(
    readFileSync(join(import.meta.dirname, "..", "package.json"), "utf8")
  ) as { version: string };
  const env = process.env;
  const appEnv = appEnvForCi({
    eventName: env.GITHUB_EVENT_NAME ?? "",
    ref: env.GITHUB_REF ?? "",
  });
  const numbers = ciNumbers(appEnv, {
    runNumber: Number(env.GITHUB_RUN_NUMBER),
    prNumber:
      env.PR_NUMBER === undefined || env.PR_NUMBER === ""
        ? undefined
        : Number(env.PR_NUMBER),
    // `git ls-remote` prints "<sha>\trefs/tags/<name>" per line.
    tags: (env.RC_TAGS ?? "")
      .split(/\r?\n/)
      .map((line) => line.split("\t")[1] ?? ""),
    baseVersion: version,
  });
  const profile = createBuildProfile({
    appEnv,
    baseVersion: version,
    ...numbers,
  });
  const lines = ciOutputs(profile, numbers);
  process.stdout.write(`${lines.join("\n")}\n`);
  if (env.GITHUB_OUTPUT !== undefined) {
    appendFileSync(env.GITHUB_OUTPUT, `${lines.join("\n")}\n`);
  }
} catch (error) {
  process.stderr.write(
    `ci-profile failed: ${error instanceof Error ? error.message : String(error)}\n`
  );
  process.exitCode = 1;
}
