import { checkAttachment, MAX_ATTACHMENT_BYTES } from "@shared/attachments.ts";
import { ERROR_CODES } from "@shared/errors.ts";

import type { AttachmentMimeType } from "@shared/attachments.ts";
import type { ErrorCode } from "@shared/errors.ts";

/** A file chosen in the side sheet, not saved yet. */
export interface IPendingFile {
  /** Unique within the sheet, for React keys and removal. */
  readonly key: string;
  readonly fileName: string;
  readonly mimeType: AttachmentMimeType;
  readonly content: Uint8Array<ArrayBuffer>;
}

/** A file that cannot be attached, and why (an `SPF-4xxx` code). */
export interface IRejectedFile {
  readonly fileName: string;
  readonly code: ErrorCode;
}

/** What {@link readAttachments} found. */
export interface IReadFiles {
  readonly accepted: IPendingFile[];
  readonly rejected: IRejectedFile[];
}

let nextKey = 0;

/**
 * Reads files the user chose or dropped (MASTERPLAN 2.4) and checks them as
 * main will: the size first, without reading a file that is too large,
 * then the type from its first bytes. At most `room` files are accepted;
 * the rest are refused as over the limit. Main checks everything again.
 */
export async function readAttachments(
  files: readonly File[],
  room: number
): Promise<IReadFiles> {
  const accepted: IPendingFile[] = [];
  const rejected: IRejectedFile[] = [];
  for (const file of files) {
    if (file.size > MAX_ATTACHMENT_BYTES) {
      rejected.push({
        fileName: file.name,
        code: ERROR_CODES.ATTACHMENT_TOO_LARGE,
      });
      continue;
    }
    const content = new Uint8Array(await file.arrayBuffer());
    const check = checkAttachment(content);
    if (!check.ok) {
      rejected.push({ fileName: file.name, code: ERROR_CODES[check.problem] });
    } else if (accepted.length >= room) {
      rejected.push({
        fileName: file.name,
        code: ERROR_CODES.ATTACHMENT_LIMIT,
      });
    } else {
      nextKey += 1;
      accepted.push({
        key: `pending-${String(nextKey)}`,
        fileName: file.name,
        mimeType: check.mimeType,
        content,
      });
    }
  }
  return { accepted, rejected };
}
