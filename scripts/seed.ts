// `npm run db:seed` (MASTERPLAN 8.1, D34): builds a development data folder
// in SPENDFOLD_DATA_DIR. No logic lives here: it reads the arguments and the
// environment, calls runSeed and sets the exit code. Developer-only English
// output. It never prints the password, the recovery key or the data key.
import { parseSeedOptions } from "../src/main/dev/seed/options.ts";
import { runSeed } from "../src/main/dev/seed/run-seed.ts";
import { toErrorData } from "../src/main/lib/app-error.ts";
import { SYSTEM_CLOCK } from "../src/main/lib/clock.ts";

try {
  const options = parseSeedOptions(
    process.argv.slice(2),
    process.env,
    SYSTEM_CLOCK
  );
  const summary = await runSeed(options, { clock: SYSTEM_CLOCK });
  const counts = Object.entries(summary.counts)
    .map(([table, rows]) => `${table}=${String(rows)}`)
    .join(" ");
  process.stdout.write(
    [
      `Seeded ${summary.dataDir}`,
      `  anchor ${summary.anchor}, currency ${summary.currency}`,
      `  rows: ${counts === "" ? "none yet (dataset steps arrive in Phases 5 to 7)" : counts}`,
      `  done in ${String(summary.durationMs)} ms`,
      "",
    ].join("\n")
  );
} catch (error) {
  const data = toErrorData(error);
  const problem = data.params?.problem;
  process.stderr.write(
    `${data.code}: ${typeof problem === "string" ? problem : "the seed failed; see the logs folder"}\n`
  );
  process.exitCode = 1;
}
