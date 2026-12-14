// `npm run smoke:packaged -- <app>` (MASTERPLAN 7): the packaged smoke test.
// <app> is the unpacked build: `release/mac-arm64/Spendfold.app`,
// `release/win-unpacked/Spendfold.exe` or `release/linux-unpacked/spendfold`.
//
// It drives the app without Playwright, because the
// EnableNodeCliInspectArguments Fuse blocks the inspector Playwright needs,
// and the Fuses are never weakened for a test (owner decision, Phase 3).
// It checks that:
//   1. the Fuses match electron-builder.yml;
//   2. the app starts on a fresh SPENDFOLD_DATA_DIR, loads the native
//      modules and the window (its log, scripts/lib/smoke.ts);
//   3. it quits cleanly when asked (exit code 0 and "app stopped");
//   4. it logged no errors.
// Host-only on macOS and Windows; on Linux it runs in the e2e container
// (Xvfb). Developer-only English output; the temporary folder is removed.
import { execFile, spawn } from "node:child_process";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { promisify } from "node:util";

import { getCurrentFuseWire } from "@electron/fuses";

import {
  diffFuses,
  logProblems,
  missingMessages,
  parseLogLines,
  quitRequest,
  readBuilderFuses,
  resolveExecutable,
  STARTUP_MESSAGES,
  STOPPED_MESSAGE,
} from "./lib/smoke.ts";

import type { ILogEntry } from "./lib/smoke.ts";

const ROOT = join(import.meta.dirname, "..");
const STARTUP_TIMEOUT_MS = 60_000;
const QUIT_TIMEOUT_MS = 20_000;
const POLL_MS = 250;

function say(line: string): void {
  process.stdout.write(`${line}\n`);
}

async function readLog(dataDir: string): Promise<ILogEntry[]> {
  const logsDir = join(dataDir, "logs");
  let names: string[];
  try {
    names = await readdir(logsDir);
  } catch {
    return [];
  }
  const texts = await Promise.all(
    names
      .filter((name) => name.endsWith(".log"))
      .sort()
      .map((name) => readFile(join(logsDir, name), "utf8"))
  );
  return parseLogLines(texts.join("\n"));
}

function appEnvironment(dataDir: string): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    SPENDFOLD_DATA_DIR: dataDir,
  };
  // Never point the packaged app at a dev server or Node mode.
  delete env.ELECTRON_RENDERER_URL;
  delete env.ELECTRON_RUN_AS_NODE;
  return env;
}

async function smoke(appPath: string): Promise<string[]> {
  const executable = resolveExecutable(resolve(appPath));
  say(`Smoke test: ${executable}`);

  const expected = readBuilderFuses(
    await readFile(join(ROOT, "electron-builder.yml"), "utf8")
  );
  const fuseProblems = diffFuses(
    await getCurrentFuseWire(executable),
    expected
  );
  if (fuseProblems.length > 0) {
    return fuseProblems;
  }
  say(
    `  Fuses match electron-builder.yml (${String(Object.keys(expected).length)})`
  );

  const dataDir = await mkdtemp(join(tmpdir(), "spendfold-smoke-"));
  const child = spawn(executable, [], {
    env: appEnvironment(dataDir),
    stdio: ["ignore", "pipe", "pipe"],
  });
  // Written by the child's event listeners, read by the polling below.
  const state: { output: string; exited: boolean; exitCode: number | null } = {
    output: "",
    exited: false,
    exitCode: null,
  };
  const collect = (chunk: Buffer): void => {
    state.output += chunk.toString();
  };
  child.stdout.on("data", collect);
  child.stderr.on("data", collect);
  const exited = new Promise<number | null>((done) => {
    child.once("exit", (code) => {
      state.exited = true;
      state.exitCode = code;
      done(code);
    });
  });

  try {
    let missing: string[] = [...STARTUP_MESSAGES];
    const deadline = Date.now() + STARTUP_TIMEOUT_MS;
    while (missing.length > 0 && !state.exited && Date.now() < deadline) {
      await sleep(POLL_MS);
      missing = missingMessages(await readLog(dataDir), STARTUP_MESSAGES);
    }
    if (missing.length > 0) {
      const waitingFor = `"${missing.join('", "')}"`;
      return [
        state.exited
          ? `the app exited (code ${String(state.exitCode)}) before ${waitingFor}`
          : `no ${waitingFor} within ${String(STARTUP_TIMEOUT_MS)} ms`,
        state.output,
      ];
    }
    say("  Started: native modules and window loaded");

    const request = quitRequest(process.platform, child.pid ?? 0);
    if (request.kind === "signal") {
      child.kill(request.signal);
    } else {
      await promisify(execFile)(request.command, [...request.args]);
    }
    const code = await Promise.race([
      exited,
      sleep(QUIT_TIMEOUT_MS).then(() => "timeout" as const),
    ]);
    const entries = await readLog(dataDir);
    const problems = logProblems(entries);
    if (code !== 0) {
      problems.push(`the app did not quit cleanly (exit: ${String(code)})`);
    }
    if (missingMessages(entries, [STOPPED_MESSAGE]).length > 0) {
      problems.push(`no "${STOPPED_MESSAGE}" in the log`);
    }
    if (problems.length > 0) {
      problems.push(state.output);
    }
    return problems;
  } finally {
    if (!state.exited) {
      child.kill("SIGKILL");
      await exited;
    }
    // Windows may hold the profile's files for a moment after the exit.
    await rm(dataDir, { recursive: true, force: true, maxRetries: 5 });
  }
}

const appPath = process.argv[2];
if (appPath === undefined) {
  process.stderr.write("Usage: npm run smoke:packaged -- <unpacked app>\n");
  process.exitCode = 2;
} else {
  try {
    const problems = await smoke(appPath);
    if (problems.length > 0) {
      process.stderr.write(`Smoke test failed:\n${problems.join("\n")}\n`);
      process.exitCode = 1;
    } else {
      say("  Quit cleanly. Smoke test passed.");
    }
  } catch (error) {
    process.stderr.write(
      `Smoke test failed: ${error instanceof Error ? error.message : String(error)}\n`
    );
    process.exitCode = 1;
  }
}
