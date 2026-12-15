import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { answerSaveDialog } from "./fixtures/catalog.ts";
import { expect, test } from "./fixtures/electron-app.ts";
import { waitForShell } from "./fixtures/shell.ts";

// The audit log (F5, MASTERPLAN 4.6 `/audit`; owner decisions, Phase 9).
test.describe("audit log", () => {
  test("an admin filters the log and exports it", async ({
    electronApp,
    appWindow,
    dataDir,
  }) => {
    await waitForShell(appWindow);
    await appWindow.getByRole("link", { name: "Audit log" }).click();
    await appWindow
      .getByRole("heading", { name: "Audit log", level: 1 })
      .waitFor();
    // This session's sign-in is this month's newest event.
    await expect(
      appWindow.getByRole("cell", { name: "Signed in" }).first()
    ).toBeVisible();

    await appWindow.getByRole("combobox", { name: "Action" }).click();
    await appWindow.getByRole("option", { name: "Signed in" }).click();
    await expect(appWindow.getByRole("cell", { name: "Created" })).toHaveCount(
      0
    );

    const csv = join(dataDir, "audit.csv");
    await answerSaveDialog(electronApp, csv);
    await appWindow.getByRole("button", { name: "Export CSV" }).click();
    await expect(
      appWindow.getByText("The CSV file was saved.").first()
    ).toBeVisible();
    const lines = (await readFile(csv, "utf8")).trimEnd().split("\r\n");
    expect(lines[0]).toBe("﻿Time (UTC),Account ID,Account,Action,Item,Item ID");
    expect(lines.slice(1).every((line) => line.includes(",LOGIN,user,"))).toBe(
      true
    );
  });
});
