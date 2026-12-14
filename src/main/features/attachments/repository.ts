import { and, asc, eq, inArray } from "drizzle-orm";

import { attachments } from "../../db/schema.ts";

import type { AttachmentMimeType } from "../../../shared/attachments.ts";
import type {
  AttachmentContent,
  AttachmentMeta,
} from "../../../shared/schemas/attachment.ts";
import type { DbExecutor } from "../../db/client.ts";

// Attachments (MASTERPLAN 4.3, ADR 0003): files stored as BLOBs inside the
// encrypted database. Lists never read `content`; only the preview and
// "Save a copy" do, one file at a time.

const META = {
  id: attachments.id,
  fileName: attachments.fileName,
  mimeType: attachments.mimeType,
  sizeBytes: attachments.sizeBytes,
  createdAt: attachments.createdAt,
};

/** Narrows the stored type; the table's CHECK allows only these values. */
function withType<Row extends { readonly mimeType: string }>(
  row: Row
): Row & { readonly mimeType: AttachmentMimeType } {
  return row as Row & { readonly mimeType: AttachmentMimeType };
}

/** An expense's attachments without their content, oldest first. */
export function listAttachments(
  db: DbExecutor,
  expenseId: number
): AttachmentMeta[] {
  return db
    .select(META)
    .from(attachments)
    .where(eq(attachments.expenseId, expenseId))
    .orderBy(asc(attachments.id))
    .all()
    .map(withType);
}

/** An expense's attachment ids and SHA-256 hashes, for the limits. */
export function listAttachmentHashes(
  db: DbExecutor,
  expenseId: number
): { readonly id: number; readonly sha256: string }[] {
  return db
    .select({ id: attachments.id, sha256: attachments.sha256 })
    .from(attachments)
    .where(eq(attachments.expenseId, expenseId))
    .all();
}

/** One attachment with its bytes. */
export function findAttachmentContent(
  db: DbExecutor,
  id: number
): AttachmentContent | undefined {
  const row = db
    .select({ ...META, content: attachments.content })
    .from(attachments)
    .where(eq(attachments.id, id))
    .get();
  // better-sqlite3 returns a Buffer; IPC sends it as a plain Uint8Array.
  return row === undefined
    ? undefined
    : withType({ ...row, content: new Uint8Array(row.content) });
}

/** A checked file ready to store. */
export interface IStoredFile {
  readonly fileName: string;
  readonly mimeType: AttachmentMimeType;
  readonly sha256: string;
  readonly content: Uint8Array;
}

/** Stores a file for an expense; `now` is ISO 8601 UTC. */
export function insertAttachment(
  db: DbExecutor,
  expenseId: number,
  file: IStoredFile,
  now: string
): void {
  db.insert(attachments)
    .values({
      expenseId,
      fileName: file.fileName,
      mimeType: file.mimeType,
      sizeBytes: file.content.length,
      sha256: file.sha256,
      content: Buffer.from(
        file.content.buffer,
        file.content.byteOffset,
        file.content.length
      ),
      createdAt: now,
    })
    .run();
}

/** Deletes some of an expense's attachments; `secure_delete` wipes them. */
export function deleteAttachments(
  db: DbExecutor,
  expenseId: number,
  ids: readonly number[]
): void {
  db.delete(attachments)
    .where(
      and(
        eq(attachments.expenseId, expenseId),
        inArray(attachments.id, [...ids])
      )
    )
    .run();
}
