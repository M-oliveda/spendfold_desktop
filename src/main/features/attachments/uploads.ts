import { createHash } from "node:crypto";

import {
  checkAttachment,
  MAX_ATTACHMENTS_PER_EXPENSE,
} from "../../../shared/attachments.ts";
import { AppError } from "../../lib/app-error.ts";
import { deleteAttachments, insertAttachment } from "./repository.ts";

import type { StoreExecutor } from "../../session/session-store.ts";
import type { IStoredFile } from "./repository.ts";

/** An upload after its schema: a cleaned name and the bytes. */
export interface IUpload {
  readonly fileName: string;
  readonly content: Uint8Array;
}

/**
 * Checks new files before the transaction (MASTERPLAN 2.4): the type by
 * signature, never by name or extension, the size, and that the same file
 * is not sent twice. Hashing 50 MB takes a moment, so it happens here and
 * not while the database is locked.
 *
 * @throws AppError `ATTACHMENT_TYPE_UNSUPPORTED`, `ATTACHMENT_TOO_LARGE` or
 *   `ATTACHMENT_DUPLICATE`.
 */
export function prepareUploads(uploads: readonly IUpload[]): IStoredFile[] {
  const files: IStoredFile[] = [];
  for (const upload of uploads) {
    const check = checkAttachment(upload.content);
    if (!check.ok) {
      throw new AppError(check.problem);
    }
    const sha256 = createHash("sha256").update(upload.content).digest("hex");
    if (files.some((file) => file.sha256 === sha256)) {
      throw new AppError("ATTACHMENT_DUPLICATE");
    }
    files.push({
      fileName: upload.fileName,
      mimeType: check.mimeType,
      sha256,
      content: upload.content,
    });
  }
  return files;
}

/** An expense's attachments as they are now: ids and hashes. */
export interface IExistingFile {
  readonly id: number;
  readonly sha256: string;
}

/** What one save changes in an expense's attachments. */
export interface IAttachmentChange {
  readonly existing: readonly IExistingFile[];
  readonly removeIds: readonly number[];
  readonly add: readonly IStoredFile[];
}

/**
 * Applies a save's attachment changes inside its transaction: every id to
 * remove must belong to the expense, the result may hold at most five files
 * (MASTERPLAN 2.4), and none twice.
 *
 * @throws AppError `NOT_FOUND`, `ATTACHMENT_LIMIT` or `ATTACHMENT_DUPLICATE`.
 */
export function applyAttachmentChange(
  tx: StoreExecutor,
  expenseId: number,
  change: IAttachmentChange,
  now: string
): void {
  const existingIds = new Set(change.existing.map((file) => file.id));
  if (!change.removeIds.every((id) => existingIds.has(id))) {
    throw new AppError("NOT_FOUND");
  }
  const removed = new Set(change.removeIds);
  const kept = change.existing.filter((file) => !removed.has(file.id));
  if (kept.length + change.add.length > MAX_ATTACHMENTS_PER_EXPENSE) {
    throw new AppError("ATTACHMENT_LIMIT", {
      params: { max: MAX_ATTACHMENTS_PER_EXPENSE },
    });
  }
  const keptHashes = new Set(kept.map((file) => file.sha256));
  if (change.add.some((file) => keptHashes.has(file.sha256))) {
    throw new AppError("ATTACHMENT_DUPLICATE");
  }
  if (removed.size > 0) {
    deleteAttachments(tx, expenseId, [...removed]);
  }
  for (const file of change.add) {
    insertAttachment(tx, expenseId, file, now);
  }
}
