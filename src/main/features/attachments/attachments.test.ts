import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { MAX_ATTACHMENT_BYTES } from "../../../shared/attachments.ts";
import { expenseCreateSchema } from "../../../shared/schemas/expense.ts";
import { CALL_CONTEXT } from "../../test/catalog.ts";
import {
  createExpensesWorld,
  pdfBytes,
  pngBytes,
} from "../../test/expenses.ts";
import { createAttachmentsHandlers } from "./handlers.ts";
import { createAttachmentsService } from "./service.ts";

import type { AttachmentMeta } from "../../../shared/schemas/attachment.ts";
import type { IExpensesWorld } from "../../test/expenses.ts";

// Integration tests on a real encrypted data folder (MASTERPLAN 7).
let w: IExpensesWorld;
let out: string;

beforeEach(async () => {
  w = await createExpensesWorld();
  out = await mkdtemp(join(tmpdir(), "spendfold-copies-"));
});

afterEach(async () => {
  await w.world.cleanup();
  await rm(out, { recursive: true, force: true });
});

function attach(
  ...files: { fileName: string; content: Uint8Array }[]
): AttachmentMeta[] {
  return w.expenses.create(
    expenseCreateSchema.parse({
      classId: w.ids.rent,
      spentOn: "2026-12-05",
      amountMinor: 1000,
      attachments: files,
    })
  ).attachments;
}

const code = (value: string): Error =>
  expect.objectContaining({ code: value }) as Error;

describe("reading attachments", () => {
  it("returns the stored bytes for the preview", () => {
    const [meta] = attach({ fileName: "bill.png", content: pngBytes(7) });
    const file = w.attachments.get({ id: meta?.id ?? 0 });
    expect(file).toStrictEqual({ ...meta, content: pngBytes(7) });
    expect(file.content).toBeInstanceOf(Uint8Array);
    expect(Buffer.isBuffer(file.content)).toBe(false);
  });

  it("refuses an attachment that is gone", () => {
    expect(() => w.attachments.get({ id: 999 })).toThrow(code("SPF-2008"));
  });

  it("stores a file of exactly 10 MB and refuses a larger one", () => {
    const big = pngBytes(1, MAX_ATTACHMENT_BYTES);
    const [meta] = attach({ fileName: "scan.png", content: big });
    expect(meta?.sizeBytes).toBe(MAX_ATTACHMENT_BYTES);
    expect(() =>
      attach({
        fileName: "huge.png",
        content: pngBytes(2, MAX_ATTACHMENT_BYTES + 1),
      })
    ).toThrow(code("SPF-4003"));
  });
});

describe("saving a copy (owner decision, Phase 7)", () => {
  it("writes the file where the user chose, suggesting its name and type", async () => {
    const [meta] = attach({ fileName: "bill.pdf", content: pdfBytes(3) });
    const path = join(out, "copy.pdf");
    w.dialog.answer = path;
    await expect(
      w.attachments.saveCopy({ id: meta?.id ?? 0 })
    ).resolves.toStrictEqual({ saved: true });
    expect(new Uint8Array(await readFile(path))).toStrictEqual(pdfBytes(3));
    expect(w.dialogs).toStrictEqual([
      {
        name: "bill.pdf",
        fileType: {
          titleKey: "app:attachments.saveTitle",
          nameKey: "app:attachments.fileTypes.pdf",
          extensions: ["pdf"],
        },
      },
    ]);
  });

  it.each([
    ["image/png", pngBytes(1), ["png"]],
    [
      "image/jpeg",
      new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1]),
      ["jpg", "jpeg"],
    ],
    [
      "image/webp",
      new TextEncoder().encode("RIFF\u0001\u0000\u0000\u0000WEBPVP8L"),
      ["webp"],
    ],
  ])("filters the dialog for %s", async (_type, content, extensions) => {
    const [meta] = attach({ fileName: "file", content });
    await w.attachments.saveCopy({ id: meta?.id ?? 0 });
    expect(w.dialogs.at(-1)?.fileType.extensions).toStrictEqual(extensions);
  });

  it("writes nothing when the dialog is cancelled", async () => {
    const [meta] = attach({ fileName: "bill.png", content: pngBytes(1) });
    w.dialog.answer = undefined;
    await expect(
      w.attachments.saveCopy({ id: meta?.id ?? 0 })
    ).resolves.toStrictEqual({ saved: false });
  });

  it("reports a failed write as EXPORT_WRITE_FAILED", async () => {
    const [meta] = attach({ fileName: "bill.png", content: pngBytes(1) });
    w.dialog.answer = join(out, "missing", "copy.png");
    await expect(
      w.attachments.saveCopy({ id: meta?.id ?? 0 })
    ).rejects.toMatchObject({ code: "SPF-4001" });
  });

  it("uses an injected writer", async () => {
    const [meta] = attach({ fileName: "bill.png", content: pngBytes(1) });
    const written: { path: string; data: Uint8Array }[] = [];
    const service = createAttachmentsService({
      session: w.world.session,
      choosePath: () => Promise.resolve("/chosen.png"),
      write: (path, data) => {
        written.push({ path, data });
        return Promise.resolve();
      },
    });
    await service.saveCopy({ id: meta?.id ?? 0 });
    expect(written).toStrictEqual([{ path: "/chosen.png", data: pngBytes(1) }]);
  });
});

describe("handlers", () => {
  it("serve the attachments channels", async () => {
    const [meta] = attach({ fileName: "bill.png", content: pngBytes(1) });
    const handlers = createAttachmentsHandlers(w.attachments);
    const id = meta?.id ?? 0;
    expect(
      (await handlers["attachments:get"]({ id }, CALL_CONTEXT)).fileName
    ).toBe("bill.png");
    await expect(
      handlers["attachments:saveCopy"]({ id }, CALL_CONTEXT)
    ).resolves.toStrictEqual({ saved: false });
  });
});
