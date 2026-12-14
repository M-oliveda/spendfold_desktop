import {
  ATTACHMENT_MIME_TYPES,
  MAX_ATTACHMENTS_PER_EXPENSE,
  sanitizeFileName,
} from "../attachments.ts";
import { z } from "../zod.ts";
import { rowIdSchema } from "./paging.ts";

// Attachments (MASTERPLAN 4.3, D14, ADR 0003). The file bytes cross IPC as
// a Uint8Array (structured clone). Size, type and duplicates are checked by
// the service, which answers with their own error codes (SPF-4002 to
// SPF-4005) instead of a generic validation failure.

/** A new attachment: its name as the user's file had it, and its bytes. */
export const attachmentUploadSchema = z.strictObject({
  /** Cleaned by {@link sanitizeFileName}; the original path never travels. */
  fileName: z.string().max(4096).transform(sanitizeFileName),
  content: z.instanceof(Uint8Array),
});

/** A new attachment. */
export type AttachmentUpload = z.input<typeof attachmentUploadSchema>;

/** The new attachments of one save, at most five. */
export const attachmentUploadsSchema = z
  .array(attachmentUploadSchema)
  .max(MAX_ATTACHMENTS_PER_EXPENSE)
  .default([]);

/** An attachment's type. */
export const attachmentMimeTypeSchema = z.enum(ATTACHMENT_MIME_TYPES);

/** What lists and the side sheet know of an attachment: no content. */
export const attachmentMetaSchema = z.strictObject({
  id: rowIdSchema,
  fileName: z.string(),
  mimeType: attachmentMimeTypeSchema,
  sizeBytes: z.int().positive(),
  /** ISO 8601 UTC. */
  createdAt: z.string(),
});

/** An attachment without its content. */
export type AttachmentMeta = z.infer<typeof attachmentMetaSchema>;

/** `attachments:get` and `attachments:saveCopy`. */
export const attachmentIdSchema = z.strictObject({ id: rowIdSchema });

/** Which attachment. */
export type AttachmentIdInput = z.input<typeof attachmentIdSchema>;

/** `attachments:get`: the attachment with its bytes, for the preview. */
export const attachmentContentSchema = attachmentMetaSchema.extend({
  content: z.instanceof(Uint8Array),
});

/** An attachment with its bytes. */
export type AttachmentContent = z.infer<typeof attachmentContentSchema>;
