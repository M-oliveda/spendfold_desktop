import { listClassOptions } from "../../../features/classes/repository.ts";
import { createExpensesService } from "../../../features/expenses/service.ts";
import { createRandom } from "../random.ts";
import { UNUSED_CLASS } from "./catalog.ts";
import { JPEG_FILE, pdfFile, pngFile, WEBP_FILE } from "./files.ts";

import type { ISeedContext } from "../run-seed.ts";

/** Expenses that get attachments (MASTERPLAN 8.1: about 40). */
export const EXPENSES_WITH_ATTACHMENTS = 40;

/** One attachment of `kind`, unique within its expense. */
function file(
  kind: number,
  seed: number
): { fileName: string; content: Uint8Array<ArrayBuffer> } {
  switch (kind) {
    case 0:
      return {
        fileName: `receipt-${String(seed)}.png`,
        content: pngFile(seed),
      };
    case 1:
      return {
        fileName: `invoice-${String(seed)}.pdf`,
        content: pdfFile(seed),
      };
    case 2:
      return { fileName: "photo.jpg", content: JPEG_FILE };
    case 3:
      return { fileName: "screenshot.webp", content: WEBP_FILE };
    default:
      return {
        fileName: `scan-${String(seed)}.png`,
        content: pngFile(seed + 1000),
      };
  }
}

/**
 * Expenses with attachments (MASTERPLAN 8.1), written through the expenses
 * service as `admin`, so each file passes the upload checks (signature,
 * size, at most five, no duplicates) and each expense its audit event. One
 * expense has exactly five files.
 */
export function seedAttachments(context: ISeedContext): Promise<void> {
  const random = createRandom(0x5eed_00a7);
  const expenses = createExpensesService({
    session: context.session,
    clock: context.clock,
  });
  const classes = listClassOptions(context.session.db()).filter(
    (option) => option.name !== UNUSED_CLASS
  );
  const anchor = context.options.anchor;
  let files = 0;
  for (let index = 0; index < EXPENSES_WITH_ATTACHMENTS; index += 1) {
    const count = index === 0 ? 5 : random.int(1, 4);
    const spentOn = new Date(
      Date.parse(`${anchor}T00:00:00.000Z`) - random.int(0, 700) * 86_400_000
    )
      .toISOString()
      .slice(0, 10);
    expenses.create({
      classId: random.pick(classes).id,
      spentOn,
      amountMinor: random.int(100, 50_000),
      receiptNumber: `A-${String(index + 1)}`,
      notes: null,
      attachments: Array.from({ length: count }, (_, kind) =>
        file(kind, index * 10 + kind)
      ),
    });
    files += count;
  }
  context.count("expenses", EXPENSES_WITH_ATTACHMENTS);
  context.count("attachments", files);
  return Promise.resolve();
}
