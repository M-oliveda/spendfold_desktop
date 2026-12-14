import { describe, expect, it } from "vitest";

import {
  checkAttachment,
  detectMimeType,
  FALLBACK_FILE_NAME,
  FILE_NAME_MAX_LENGTH,
  isImageType,
  MAX_ATTACHMENT_BYTES,
  sanitizeFileName,
} from "./attachments.ts";

function bytes(...values: readonly (number | string)[]): Uint8Array {
  const out: number[] = [];
  for (const value of values) {
    if (typeof value === "string") {
      out.push(...new TextEncoder().encode(value));
    } else {
      out.push(value);
    }
  }
  return new Uint8Array(out);
}

const PNG = bytes(0x89, "PNG", 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13);
const JPEG = bytes(0xff, 0xd8, 0xff, 0xe0, 0, 16, "JFIF");
const WEBP = bytes("RIFF", 26, 0, 0, 0, "WEBPVP8L");
const PDF = bytes("%PDF-1.7\n%âãÏÓ\n");

describe("detectMimeType", () => {
  it.each([
    ["PNG", PNG, "image/png"],
    ["JPEG", JPEG, "image/jpeg"],
    ["WebP", WEBP, "image/webp"],
    ["PDF", PDF, "application/pdf"],
    [
      "PDF after a few bytes",
      bytes(0xef, 0xbb, 0xbf, "%PDF-1.4"),
      "application/pdf",
    ],
  ])("recognizes %s by its signature", (_name, file, mimeType) => {
    expect(detectMimeType(file)).toBe(mimeType);
  });

  it("finds a PDF header at the end of the first 1024 bytes, not after", () => {
    const at = (offset: number): Uint8Array => {
      const file = new Uint8Array(offset + 8);
      file.set(bytes("%PDF-1.4"), offset);
      return file;
    };
    expect(detectMimeType(at(1019))).toBe("application/pdf");
    expect(detectMimeType(at(1020))).toBeUndefined();
  });

  it.each([
    ["an empty file", bytes()],
    ["a short file", bytes(0x89, "PN")],
    ["a GIF", bytes("GIF89a")],
    ["a RIFF that is not WebP", bytes("RIFF", 26, 0, 0, 0, "WAVEfmt ")],
    ["text named .png", bytes("hello, this is not an image")],
    ["an executable", bytes("MZ", 0x90, 0)],
  ])("refuses %s", (_name, file) => {
    expect(detectMimeType(file)).toBeUndefined();
  });
});

describe("isImageType", () => {
  it("tells images from PDFs", () => {
    expect(isImageType("image/webp")).toBe(true);
    expect(isImageType("application/pdf")).toBe(false);
  });
});

describe("checkAttachment", () => {
  it("accepts a known type up to 10 MB", () => {
    const file = new Uint8Array(MAX_ATTACHMENT_BYTES);
    file.set(PNG);
    expect(checkAttachment(file)).toStrictEqual({
      ok: true,
      mimeType: "image/png",
    });
  });

  it("refuses a larger file before looking at its type", () => {
    const file = new Uint8Array(MAX_ATTACHMENT_BYTES + 1);
    file.set(PNG);
    expect(checkAttachment(file)).toStrictEqual({
      ok: false,
      problem: "ATTACHMENT_TOO_LARGE",
    });
  });

  it("refuses an unknown type", () => {
    expect(checkAttachment(bytes("GIF89a"))).toStrictEqual({
      ok: false,
      problem: "ATTACHMENT_TYPE_UNSUPPORTED",
    });
  });
});

describe("sanitizeFileName", () => {
  it.each([
    ["receipt.pdf", "receipt.pdf"],
    ["C:\\Users\\me\\Scans\\receipt.pdf", "receipt.pdf"],
    ["/home/me/scans/receipt.png", "receipt.png"],
    ["  Factura n.º 12.pdf  ", "Factura n.º 12.pdf"],
    ["Cafe\u0301.jpg", "Café.jpg"],
    ["bill\u0000\u0007.png", "bill.png"],
    ["photo\u202Egpj.exe", "photogpj.exe"],
    ["scan.pdf. . ", "scan.pdf"],
    ["", FALLBACK_FILE_NAME],
    ["...", FALLBACK_FILE_NAME],
    ["folder/", FALLBACK_FILE_NAME],
  ])("cleans %j to %j", (name, cleaned) => {
    expect(sanitizeFileName(name)).toBe(cleaned);
  });

  it("keeps names at the limit, counted in characters", () => {
    const name = `${"é".repeat(FILE_NAME_MAX_LENGTH - 4)}.pdf`;
    expect(sanitizeFileName(name)).toBe(name);
  });

  it("shortens long names and keeps a short extension", () => {
    const cleaned = sanitizeFileName(`${"😀".repeat(300)}.jpeg`);
    expect(Array.from(cleaned)).toHaveLength(FILE_NAME_MAX_LENGTH);
    expect(cleaned.endsWith("😀.jpeg")).toBe(true);
  });

  it("cuts a long name without an extension, or with a long one", () => {
    expect(sanitizeFileName("x".repeat(300))).toBe("x".repeat(255));
    expect(sanitizeFileName(`.${"y".repeat(300)}`)).toBe(`.${"y".repeat(254)}`);
    expect(sanitizeFileName(`a.${"z".repeat(300)}`)).toBe(
      `a.${"z".repeat(253)}`
    );
  });
});
