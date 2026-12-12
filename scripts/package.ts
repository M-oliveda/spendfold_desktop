// `npm run package` (MASTERPLAN 10.1): builds the app for APP_ENV (local
// when unset) and packages it for this OS with electron-builder. Host-only
// (D33): installers are built natively on each OS. Arguments after `--` go
// to electron-builder, for example `npm run package -- --dir` or
// `npm run package -- --mac --x64`. CI sets BUILD_RUN_NUMBER, BUILD_PR_NUMBER
// and BUILD_RC_NUMBER (scripts/lib/build-profile.ts). It never publishes:
// the release workflows upload the tested artifacts. Developer-only English
// output.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { parseAppEnv } from "../src/main/lib/app-env.ts";
import {
  createBuildProfile,
  electronBuilderOverrides,
  profileInputFromEnv,
} from "./lib/build-profile.ts";

const ROOT = join(import.meta.dirname, "..");

function run(entry: string, args: readonly string[], appEnv: string): void {
  // The tools' JavaScript entry files run with this Node.js, without a
  // shell, so arguments are never re-parsed (Windows included).
  const result = spawnSync(process.execPath, [join(ROOT, entry), ...args], {
    cwd: ROOT,
    stdio: "inherit",
    env: { ...process.env, APP_ENV: appEnv },
  });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

try {
  const { version } = JSON.parse(
    readFileSync(join(ROOT, "package.json"), "utf8")
  ) as { version: string };
  const appEnv = parseAppEnv(process.env.APP_ENV);
  const profile = createBuildProfile(
    profileInputFromEnv(appEnv, version, process.env)
  );
  process.stdout.write(
    `Packaging ${profile.productName} ${profile.version} (${profile.appEnv})\n`
  );

  run("node_modules/electron-vite/bin/electron-vite.js", ["build"], appEnv);
  run(
    "node_modules/electron-builder/cli.js",
    [
      ...electronBuilderOverrides(profile),
      "--publish",
      "never",
      ...process.argv.slice(2),
    ],
    appEnv
  );
} catch (error) {
  process.stderr.write(
    `${error instanceof Error ? error.message : String(error)}\n`
  );
  process.exitCode = 1;
}
