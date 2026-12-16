import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { unzipSync, Zip, ZipPassThrough, zipSync } from "fflate";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  digestBytes,
  digestFile,
  readStoredZip,
  writeStoredZip,
  ZIP_MAX_BYTES,
} from "./bundle.ts";

import type { IReadEntry, IZipEntry } from "./bundle.ts";

let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "spendfold-bundle-"));
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

const LIMITS = { "a.json": 64, "b.db": 4096 } as const;

/** Bytes that hold the zip data descriptor's signature, as random data may. */
function trickyBytes(): Buffer {
  const bytes = Buffer.alloc(3000, 7);
  bytes.set([0x50, 0x4b, 0x07, 0x08], 400);
  bytes.set([0x50, 0x4b, 0x01, 0x02], 1200);
  return bytes;
}

async function zipOf(entries: readonly IZipEntry[]): Promise<string> {
  const target = join(dir, `${String(Math.random()).slice(2)}.zip`);
  await writeStoredZip(target, entries, new Date(2026, 11, 14, 10, 30, 7));
  return target;
}

function memoryEntry(name: string, bytes: Uint8Array): IZipEntry {
  return { name, digest: digestBytes(bytes), source: bytes };
}

type Read = Promise<Record<keyof typeof LIMITS, IReadEntry>>;

async function read(source: string): Read {
  return readStoredZip({
    source,
    limits: LIMITS,
    onDisk: ["b.db"],
    tooLargeIsSize: ["b.db"],
    folder: dir,
  });
}

/** Writes `bytes` to a file and reads it back as a zip. */
async function readBytes(bytes: Uint8Array): Read {
  const source = join(dir, "given.zip");
  await writeFile(source, bytes);
  return read(source);
}

describe("digests", () => {
  it("agree for bytes and files", async () => {
    const bytes = trickyBytes();
    const file = join(dir, "data.bin");
    await writeFile(file, bytes);
    expect(await digestFile(file)).toStrictEqual(digestBytes(bytes));
    expect(digestBytes(Buffer.alloc(0))).toStrictEqual({
      size: 0,
      crc32: 0,
      sha256:
        "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    });
  });
});

describe("writeStoredZip and readStoredZip", () => {
  it("round-trips entries, even data that looks like zip records", async () => {
    const data = trickyBytes();
    const file = join(dir, "source.db");
    await writeFile(file, data);
    const manifest = Buffer.from('{"ok":true}');
    const zip = await zipOf([
      memoryEntry("a.json", manifest),
      { name: "b.db", digest: await digestFile(file), source: { file } },
    ]);

    const entries = await read(zip);
    expect(entries["a.json"]).toMatchObject({
      size: manifest.length,
      sha256: digestBytes(manifest).sha256,
    });
    expect(entries["a.json"].bytes.equals(manifest)).toBe(true);
    expect(entries["b.db"]).toMatchObject({
      size: data.length,
      sha256: digestBytes(data).sha256,
      file: join(dir, "b.db"),
    });
    expect((await readFile(join(dir, "b.db"))).equals(data)).toBe(true);
    // Any zip tool reads it: the whole-file reader checks the CRCs.
    const unzipped = unzipSync(await readFile(zip));
    expect(Buffer.from(unzipped["b.db"] ?? []).equals(data)).toBe(true);
  });

  it("streams an entry larger than one read to disk", async () => {
    const data = Buffer.alloc(2.5 * 1024 * 1024, 3);
    const zip = await zipOf([memoryEntry("b.db", data)]);
    const entries = await readStoredZip({
      source: zip,
      limits: { "b.db": data.length },
      onDisk: ["b.db"],
      tooLargeIsSize: [],
      folder: dir,
    });
    expect(entries["b.db"].sha256).toBe(digestBytes(data).sha256);
    expect((await readFile(join(dir, "b.db"))).equals(data)).toBe(true);
  });

  it("reads an empty entry", async () => {
    const entries = await readBytes(
      zipSync(
        { "a.json": new Uint8Array(0), "b.db": new Uint8Array(0) },
        { level: 0 }
      )
    );
    expect(entries["a.json"].size).toBe(0);
    expect(entries["b.db"].size).toBe(0);
  });

  it("stamps dates before 1980 as 1980", async () => {
    const target = join(dir, "old.zip");
    await writeStoredZip(
      target,
      [memoryEntry("a.json", Buffer.from("{}"))],
      new Date(1970, 0, 1)
    );
    const view = await readFile(target);
    expect(view.readUInt16LE(12) >> 9).toBe(0);
  });

  it("refuses a zip of 4 GiB or more before writing", async () => {
    const target = join(dir, "big.zip");
    await expect(
      writeStoredZip(
        target,
        [
          {
            name: "b.db",
            digest: { size: ZIP_MAX_BYTES, crc32: 0, sha256: "" },
            source: Buffer.alloc(0),
          },
        ],
        new Date()
      )
    ).rejects.toMatchObject({ code: "SPF-5004" });
    await expect(readFile(target)).rejects.toMatchObject({ code: "ENOENT" });
  });

  it("fails when a file changes after its digest", async () => {
    const file = join(dir, "source.db");
    await writeFile(file, "before");
    const digest = await digestFile(file);
    await writeFile(file, "after!");
    await expect(
      zipOf([{ name: "b.db", digest, source: { file } }])
    ).rejects.toThrow(/changed/u);
    await writeFile(file, "longer than before");
    await expect(
      zipOf([{ name: "b.db", digest, source: { file } }])
    ).rejects.toThrow(/changed/u);
  });
});

describe("readStoredZip refuses", () => {
  const good = { "a.json": Buffer.from("{}"), "b.db": Buffer.from("db") };

  it.each([
    ["an unknown entry", { ...good, "c.txt": Buffer.from("x") }],
    [
      "two unknown entries",
      { "x.txt": Buffer.from("x"), "y.txt": Buffer.from("y") },
    ],
    ["a missing entry", { "a.json": good["a.json"] }],
    ["an entry over its limit", { ...good, "a.json": Buffer.alloc(65, 32) }],
  ])("%s", async (_label, files) => {
    await expect(readBytes(zipSync(files, { level: 0 }))).rejects.toMatchObject(
      { code: "SPF-5001" }
    );
  });

  it("a compressed entry", async () => {
    await expect(
      readBytes(
        zipSync({ ...good, "b.db": Buffer.alloc(2000, 1) }, { level: 9 })
      )
    ).rejects.toMatchObject({ code: "SPF-5001" });
  });

  it("the same entry twice", async () => {
    const once = zipSync({ "a.json": good["a.json"] }, { level: 0 });
    // Two local records of a.json, then the rest.
    const end = once.findIndex(
      (_byte, at) =>
        at > 0 &&
        once[at] === 0x50 &&
        once[at + 1] === 0x4b &&
        once[at + 2] === 1
    );
    const record = once.subarray(0, end);
    await expect(
      readBytes(Buffer.concat([record, record, zipSync(good, { level: 0 })]))
    ).rejects.toMatchObject({ code: "SPF-5001" });
  });

  it("entries without their sizes in the header", async () => {
    const chunks: Uint8Array[] = [];
    const zip = new Zip((_error, data) => {
      chunks.push(data);
    });
    for (const [name, bytes] of Object.entries(good)) {
      const file = new ZipPassThrough(name);
      zip.add(file);
      file.push(bytes, true);
    }
    zip.end();
    await expect(readBytes(Buffer.concat(chunks))).rejects.toMatchObject({
      code: "SPF-5001",
    });
  });

  it("a file that is not a zip", async () => {
    await expect(
      readBytes(Buffer.from("not a zip at all"))
    ).rejects.toMatchObject({ code: "SPF-5001" });
  });

  it("a broken local header", async () => {
    const bytes = Buffer.from(zipSync(good, { level: 0 }));
    // An extra field that claims a ZIP64 record it does not hold.
    bytes.writeUInt16LE(0xff_ff, 28);
    await expect(readBytes(bytes)).rejects.toMatchObject({ code: "SPF-5001" });
  });

  it("an oversized size entry as too large", async () => {
    await expect(
      readBytes(zipSync({ ...good, "b.db": Buffer.alloc(4097) }, { level: 0 }))
    ).rejects.toMatchObject({ code: "SPF-5004" });
  });
});
