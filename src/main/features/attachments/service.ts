import { writeFile } from "node:fs/promises";

import { AppError } from "../../lib/app-error.ts";
import { requireFound } from "../catalog/write.ts";
import { findAttachmentContent } from "./repository.ts";

import type { AttachmentMimeType } from "../../../shared/attachments.ts";
import type {
  AttachmentContent,
  attachmentIdSchema,
} from "../../../shared/schemas/attachment.ts";
import type { ExportResult } from "../../../shared/schemas/paging.ts";
import type { z } from "../../../shared/zod.ts";
import type { ChooseSavePath, ISaveFileType } from "../../app/save-dialog.ts";
import type { ISessionStore } from "../../session/session-store.ts";

type IdInput = z.output<typeof attachmentIdSchema>;

/** The save dialog's file filter for each type. */
const FILE_TYPES: Readonly<Record<AttachmentMimeType, ISaveFileType>> = {
  "image/png": {
    titleKey: "app:attachments.saveTitle",
    nameKey: "app:attachments.fileTypes.png",
    extensions: ["png"],
  },
  "image/jpeg": {
    titleKey: "app:attachments.saveTitle",
    nameKey: "app:attachments.fileTypes.jpeg",
    extensions: ["jpg", "jpeg"],
  },
  "image/webp": {
    titleKey: "app:attachments.saveTitle",
    nameKey: "app:attachments.fileTypes.webp",
    extensions: ["webp"],
  },
  "application/pdf": {
    titleKey: "app:attachments.saveTitle",
    nameKey: "app:attachments.fileTypes.pdf",
    extensions: ["pdf"],
  },
};

/** What {@link createAttachmentsService} needs. */
export interface IAttachmentsServiceDeps {
  readonly session: ISessionStore;
  /** The native save dialog (src/main/app/save-dialog.ts). */
  readonly choosePath: ChooseSavePath;
  /** `fs.promises.writeFile`; replaced in tests. */
  readonly write?: (path: string, data: Uint8Array) => Promise<void>;
}

/** Reading attachments (MASTERPLAN 4.6); every role may. */
export interface IAttachmentsService {
  /** The file with its bytes, for the in-app preview. */
  get: (input: IdInput) => AttachmentContent;
  /**
   * Asks where to save, then writes a copy of the file there (owner
   * decision, Phase 7). The copy is the decrypted file, written only where
   * the user chose.
   *
   * @throws AppError `EXPORT_WRITE_FAILED` when it cannot be written.
   */
  saveCopy: (input: IdInput) => Promise<ExportResult>;
}

/** Creates the attachments service. Electron-free: the dialog is injected. */
export function createAttachmentsService(
  deps: IAttachmentsServiceDeps
): IAttachmentsService {
  const write = deps.write ?? ((path, data) => writeFile(path, data));
  const get = (input: IdInput): AttachmentContent =>
    requireFound(findAttachmentContent(deps.session.db(), input.id));
  return {
    get,
    saveCopy: async (input) => {
      const file = get(input);
      const path = await deps.choosePath(
        file.fileName,
        FILE_TYPES[file.mimeType]
      );
      if (path === undefined) {
        return { saved: false };
      }
      try {
        await write(path, file.content);
      } catch (error) {
        // The path is not kept: it holds the OS user name.
        throw new AppError("EXPORT_WRITE_FAILED", { cause: error });
      }
      return { saved: true };
    },
  };
}
