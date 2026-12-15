// Attachments (MASTERPLAN 2.4, D14, ADR 0003): PNG, JPEG, WebP and PDF
// files, at most 10 MB each and 5 per expense, recognized by their content,
// never by their extension. Pure code with no Node or DOM APIs, so the
// renderer refuses a file early and main checks it again before storing it.

/** The file types an attachment may have (MASTERPLAN 2.4). */
export const ATTACHMENT_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/pdf",
] as const;

/** An attachment's file type. */
export type AttachmentMimeType = (typeof ATTACHMENT_MIME_TYPES)[number];

/** Largest attachment, in bytes (MASTERPLAN 2.4: 10 MB). */
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

/** Most attachments one expense may have (MASTERPLAN 2.4). */
export const MAX_ATTACHMENTS_PER_EXPENSE = 5;

/** Longest stored file name, in characters. */
export const FILE_NAME_MAX_LENGTH = 255;

/** The name given to a file whose name has nothing left after cleaning. */
export const FALLBACK_FILE_NAME = "attachment";

/** Whether the bytes at `offset` are `signature`. */
function startsWith(
  bytes: Uint8Array,
  signature: readonly number[],
  offset = 0
): boolean {
  return signature.every((byte, index) => bytes[offset + index] === byte);
}

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPEG = [0xff, 0xd8, 0xff];
/** `RIFF` at 0 and `WEBP` at 8. */
const RIFF = [0x52, 0x49, 0x46, 0x46];
const WEBP = [0x57, 0x45, 0x42, 0x50];
/** `%PDF-`. */
const PDF = [0x25, 0x50, 0x44, 0x46, 0x2d];
/**
 * PDF readers accept the header within the first 1024 bytes (some scanners
 * write a few bytes before it), so the check does too.
 */
const PDF_HEADER_WINDOW = 1024;

/**
 * The type of a file from its first bytes (its signature), or `undefined`
 * when it is not one of {@link ATTACHMENT_MIME_TYPES}.
 */
export function detectMimeType(
  bytes: Uint8Array
): AttachmentMimeType | undefined {
  if (startsWith(bytes, PNG)) {
    return "image/png";
  }
  if (startsWith(bytes, JPEG)) {
    return "image/jpeg";
  }
  if (startsWith(bytes, RIFF) && startsWith(bytes, WEBP, 8)) {
    return "image/webp";
  }
  const window = Math.min(bytes.length, PDF_HEADER_WINDOW) - PDF.length;
  for (let offset = 0; offset <= window; offset += 1) {
    if (startsWith(bytes, PDF, offset)) {
      return "application/pdf";
    }
  }
  return undefined;
}

/** Whether a type is shown as an image (the rest are PDFs). */
export function isImageType(mimeType: AttachmentMimeType): boolean {
  return mimeType !== "application/pdf";
}

/** Why a file cannot be attached; names of `ERROR_CODES`. */
export type AttachmentProblem =
  "ATTACHMENT_TYPE_UNSUPPORTED" | "ATTACHMENT_TOO_LARGE";

/** What {@link checkAttachment} finds. */
export type AttachmentCheck =
  | { readonly ok: true; readonly mimeType: AttachmentMimeType }
  | { readonly ok: false; readonly problem: AttachmentProblem };

/** Checks a file's size and type, as main does before storing it. */
export function checkAttachment(bytes: Uint8Array): AttachmentCheck {
  if (bytes.length > MAX_ATTACHMENT_BYTES) {
    return { ok: false, problem: "ATTACHMENT_TOO_LARGE" };
  }
  const mimeType = detectMimeType(bytes);
  return mimeType === undefined
    ? { ok: false, problem: "ATTACHMENT_TYPE_UNSUPPORTED" }
    : { ok: true, mimeType };
}

/**
 * Control characters and invisible format characters, bidirectional
 * overrides included (they can disguise `gpj.exe` as `exe.jpg`).
 */
const UNSAFE_CHARS = /[\p{Cc}\p{Cf}]/gu;

/**
 * Cleans a file name for storage and display: the last path segment only,
 * NFC-normalized, without control or format characters, without the
 * spaces and dots Windows drops at the end, and at most
 * {@link FILE_NAME_MAX_LENGTH} characters, keeping the extension.
 */
export function sanitizeFileName(name: string): string {
  const base = name.slice(
    Math.max(name.lastIndexOf("/"), name.lastIndexOf("\\")) + 1
  );
  const cleaned = base
    .normalize("NFC")
    .replaceAll(UNSAFE_CHARS, "")
    .trim()
    .replace(/[. ]+$/u, "");
  const chars = Array.from(cleaned);
  if (chars.length === 0) {
    return FALLBACK_FILE_NAME;
  }
  if (chars.length <= FILE_NAME_MAX_LENGTH) {
    return cleaned;
  }
  const dot = cleaned.lastIndexOf(".");
  const extension = dot > 0 ? Array.from(cleaned.slice(dot)) : [];
  const keep = extension.length < 16 ? extension : [];
  return [...chars.slice(0, FILE_NAME_MAX_LENGTH - keep.length), ...keep].join(
    ""
  );
}
