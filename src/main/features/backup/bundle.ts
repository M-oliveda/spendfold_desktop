import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { open } from "node:fs/promises";
import { join } from "node:path";
import { crc32 } from "node:zlib";

import { Unzip } from "fflate";

import { AppError } from "../../lib/app-error.ts";

import type { FileHandle } from "node:fs/promises";

// The backup file's container (MASTERPLAN 4.10, ADR 0010): a zip whose
// entries are stored, not compressed (the database is encrypted, so it does
// not compress), without ZIP64, so a backup stays under 4 GiB.
//
// The writer is ours, because fflate's streaming writer leaves the sizes
// out of each entry's local header (it writes them after the data), and
// fflate's streaming reader then finds the end of such an entry by looking
// for the descriptor's signature in the data: random encrypted bytes hold
// it by chance (about once per 4 GiB), which cuts the entry short. Here the
// local header carries the CRC and sizes, so the reader never scans.

/** The largest zip, or entry, without ZIP64: 4 GiB minus one byte. */
export const ZIP_MAX_BYTES = 0xff_ff_ff_ff;

/** How much is read from disk at a time. */
const CHUNK_BYTES = 1024 * 1024;

/** A file's size and checksums. */
export interface IDigest {
  readonly size: number;
  /** CRC-32, for the zip. */
  readonly crc32: number;
  /** SHA-256 in hex, for the manifest. */
  readonly sha256: string;
}

/** The digest of bytes in memory. */
export function digestBytes(bytes: Uint8Array): IDigest {
  return {
    size: bytes.length,
    crc32: crc32(bytes),
    sha256: createHash("sha256").update(bytes).digest("hex"),
  };
}

/** The digest of a file, read in chunks. */
export async function digestFile(path: string): Promise<IDigest> {
  const hash = createHash("sha256");
  let size = 0;
  let crc = 0;
  for await (const chunk of createReadStream(path, {
    highWaterMark: CHUNK_BYTES,
  }) as AsyncIterable<Buffer>) {
    size += chunk.length;
    crc = crc32(chunk, crc);
    hash.update(chunk);
  }
  return { size, crc32: crc, sha256: hash.digest("hex") };
}

/** One entry to write: bytes in memory or a file, with its digest. */
export interface IZipEntry {
  readonly name: string;
  readonly digest: IDigest;
  readonly source: Uint8Array | { readonly file: string };
}

/** MS-DOS date and time, as the zip format stores them (local time). */
function dosDateTime(date: Date): { time: number; date: number } {
  const year = Math.min(Math.max(date.getFullYear(), 1980), 2107);
  return {
    time:
      (date.getHours() << 11) |
      (date.getMinutes() << 5) |
      Math.floor(date.getSeconds() / 2),
    date: ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
  };
}

/** The fields the local and central headers share. */
function commonFields(
  view: DataView,
  at: number,
  entry: IZipEntry,
  stamp: { time: number; date: number },
  nameLength: number
): void {
  view.setUint16(at, 20, true); // version needed: 2.0
  view.setUint16(at + 2, 0, true); // flags: sizes in the header, ASCII name
  view.setUint16(at + 4, 0, true); // method: stored
  view.setUint16(at + 6, stamp.time, true);
  view.setUint16(at + 8, stamp.date, true);
  view.setUint32(at + 10, entry.digest.crc32, true);
  view.setUint32(at + 14, entry.digest.size, true); // compressed size
  view.setUint32(at + 18, entry.digest.size, true); // uncompressed size
  view.setUint16(at + 22, nameLength, true);
  view.setUint16(at + 24, 0, true); // extra field length
}

function localHeader(
  entry: IZipEntry,
  name: Buffer,
  stamp: { time: number; date: number }
): Buffer {
  const header = Buffer.alloc(30 + name.length);
  const view = new DataView(header.buffer, header.byteOffset, header.length);
  view.setUint32(0, 0x04_03_4b_50, true);
  commonFields(view, 4, entry, stamp, name.length);
  name.copy(header, 30);
  return header;
}

function centralHeader(
  entry: IZipEntry,
  name: Buffer,
  stamp: { time: number; date: number },
  offset: number
): Buffer {
  const header = Buffer.alloc(46 + name.length);
  const view = new DataView(header.buffer, header.byteOffset, header.length);
  view.setUint32(0, 0x02_01_4b_50, true);
  view.setUint16(4, 20, true); // version made by: 2.0, MS-DOS
  commonFields(view, 6, entry, stamp, name.length);
  // Comment length, disk, internal and external attributes stay 0.
  view.setUint32(42, offset, true);
  name.copy(header, 46);
  return header;
}

function endOfCentralDirectory(
  count: number,
  size: number,
  offset: number
): Buffer {
  const record = Buffer.alloc(22);
  const view = new DataView(record.buffer, record.byteOffset, record.length);
  view.setUint32(0, 0x06_05_4b_50, true);
  view.setUint16(8, count, true);
  view.setUint16(10, count, true);
  view.setUint32(12, size, true);
  view.setUint32(16, offset, true);
  return record;
}

/** Copies a file into the zip and checks it did not change since digested. */
async function copyFile(
  handle: FileHandle,
  entry: IZipEntry,
  file: string
): Promise<void> {
  let size = 0;
  let crc = 0;
  for await (const chunk of createReadStream(file, {
    highWaterMark: CHUNK_BYTES,
  }) as AsyncIterable<Buffer>) {
    size += chunk.length;
    crc = crc32(chunk, crc);
    await handle.write(chunk);
  }
  if (size !== entry.digest.size || crc !== entry.digest.crc32) {
    throw new Error("A backup entry changed while it was written.");
  }
}

/**
 * Writes a zip of stored entries to `target` and flushes it to disk. The
 * caller names a temporary file and renames it when this resolves.
 *
 * @throws AppError `BACKUP_TOO_LARGE` when the zip would reach 4 GiB
 *   (nothing is written); any error of the file system otherwise.
 */
export async function writeStoredZip(
  target: string,
  entries: readonly IZipEntry[],
  modified: Date
): Promise<void> {
  const stamp = dosDateTime(modified);
  const named = entries.map((entry) => ({
    entry,
    name: Buffer.from(entry.name, "ascii"),
  }));
  const total = named.reduce(
    (sum, { entry, name }) =>
      sum + 30 + 46 + 2 * name.length + entry.digest.size,
    22
  );
  if (total > ZIP_MAX_BYTES) {
    throw new AppError("BACKUP_TOO_LARGE");
  }
  const handle = await open(target, "wx", 0o600);
  try {
    const central: Buffer[] = [];
    let offset = 0;
    for (const { entry, name } of named) {
      central.push(centralHeader(entry, name, stamp, offset));
      const header = localHeader(entry, name, stamp);
      await handle.write(header);
      if (entry.source instanceof Uint8Array) {
        await handle.write(entry.source);
      } else {
        await copyFile(handle, entry, entry.source.file);
      }
      offset += header.length + entry.digest.size;
    }
    const directory = Buffer.concat(central);
    await handle.write(directory);
    await handle.write(
      endOfCentralDirectory(entries.length, directory.length, offset)
    );
    await handle.sync();
  } finally {
    await handle.close();
  }
}

/** An entry read from the zip. */
export interface IReadEntry {
  readonly size: number;
  readonly sha256: string;
  /** The bytes of an entry kept in memory; empty for one on disk. */
  readonly bytes: Buffer;
  /** Where an entry on disk was written. */
  readonly file: string;
}

/** One entry while it is read. */
interface IEntryState {
  readonly hash: ReturnType<typeof createHash>;
  readonly chunks: Buffer[];
  readonly onDisk: boolean;
  readonly file: string;
  handle?: FileHandle;
  size: number;
  done: boolean;
}

/** What {@link readStoredZip} reads. */
export interface IReadZipInput<Name extends string> {
  readonly source: string;
  /** The entries the zip must hold, each with its largest size. */
  readonly limits: Readonly<Record<Name, number>>;
  /** The entries written to files in `folder`; others stay in memory. */
  readonly onDisk: readonly NoInfer<Name>[];
  /** The entries whose size limit is `BACKUP_TOO_LARGE`, not invalid. */
  readonly tooLargeIsSize: readonly NoInfer<Name>[];
  readonly folder: string;
}

function invalid(): AppError {
  return new AppError("BACKUP_INVALID");
}

/**
 * Reads a zip of stored entries from `source` with fflate's streaming
 * reader, which needs each entry's size in its local header. Every entry
 * must be one of `limits`' names, once, and no larger than its limit. Each
 * entry's SHA-256 is computed on the way.
 *
 * @throws AppError `BACKUP_INVALID` for anything else in the file (an
 *   unknown, repeated, compressed or missing entry, an entry without its
 *   size in the header, or a file that is not a zip), `BACKUP_TOO_LARGE`
 *   when an entry of `tooLargeIsSize` passes its limit.
 */
export async function readStoredZip<Name extends string>(
  input: IReadZipInput<Name>
): Promise<Record<Name, IReadEntry>> {
  const limits: Readonly<Record<string, number>> = input.limits;
  const isName = (name: string): name is Name => Object.hasOwn(limits, name);
  const states = new Map<string, IEntryState>();
  const queue: { state: IEntryState; data: Uint8Array }[] = [];
  let failure: AppError | undefined;

  function fail(error: AppError): void {
    failure ??= error;
  }

  // Only stored entries can be read: fflate's reader knows no other method
  // until one is registered, and reports it through `ondata`.
  const unzip = new Unzip((file) => {
    const name = file.name;
    if (!isName(name) || states.has(name) || file.size === undefined) {
      fail(invalid());
      return;
    }
    if (file.size > input.limits[name]) {
      fail(
        input.tooLargeIsSize.includes(name)
          ? new AppError("BACKUP_TOO_LARGE")
          : invalid()
      );
      return;
    }
    const state: IEntryState = {
      hash: createHash("sha256"),
      chunks: [],
      onDisk: input.onDisk.includes(name),
      file: join(input.folder, name),
      size: 0,
      done: false,
    };
    states.set(name, state);
    file.ondata = (error, data, final) => {
      if (error !== null) {
        fail(invalid());
        return;
      }
      state.size += data.length;
      state.hash.update(data);
      queue.push({ state, data });
      state.done = final;
    };
    file.start();
  });

  const opened: FileHandle[] = [];
  async function drain(): Promise<void> {
    for (const { state, data } of queue.splice(0)) {
      if (!state.onDisk) {
        state.chunks.push(Buffer.from(data));
        continue;
      }
      if (state.handle === undefined) {
        state.handle = await open(state.file, "wx", 0o600);
        opened.push(state.handle);
      }
      await state.handle.write(data);
    }
  }

  function push(chunk: Uint8Array, final: boolean): void {
    try {
      unzip.push(chunk, final);
    } catch {
      fail(invalid());
    }
    if (failure !== undefined) {
      throw failure;
    }
  }

  try {
    for await (const chunk of createReadStream(input.source, {
      highWaterMark: CHUNK_BYTES,
    }) as AsyncIterable<Buffer>) {
      push(chunk, false);
      await drain();
    }
    push(new Uint8Array(0), true);
    await drain();
    for (const handle of opened) {
      await handle.sync();
    }
  } finally {
    for (const handle of opened) {
      await handle.close();
    }
  }

  const entries = new Map<string, IReadEntry>();
  for (const name of Object.keys(limits)) {
    const state = states.get(name);
    if (state?.done !== true) {
      throw invalid();
    }
    entries.set(name, {
      size: state.size,
      sha256: state.hash.digest("hex"),
      bytes: Buffer.concat(state.chunks),
      file: state.file,
    });
  }
  return Object.fromEntries(entries) as Record<Name, IReadEntry>;
}
