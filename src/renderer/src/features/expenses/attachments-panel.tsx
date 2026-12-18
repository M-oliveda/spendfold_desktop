import {
  DownloadIcon,
  EyeIcon,
  FileTextIcon,
  ImageIcon,
  PaperclipIcon,
  Undo2Icon,
  XIcon,
} from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { Alert, AlertDescription } from "@/components/ui/alert.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Button } from "@/components/ui/button.tsx";
import { showToast } from "@/components/ui/toast.tsx";
import { errorToastLink } from "@/features/help/error-help.ts";
import { useNumberFormat } from "@/hooks/use-number-format.ts";
import { useRegional } from "@/hooks/use-regional.ts";
import { errorCodeOf } from "@/lib/errors.ts";
import { cn } from "@/lib/utils.ts";
import {
  ATTACHMENT_MIME_TYPES,
  isImageType,
  MAX_ATTACHMENT_BYTES,
  MAX_ATTACHMENTS_PER_EXPENSE,
} from "@shared/attachments.ts";

import { readAttachments } from "./attachment-files.ts";
import { useSaveAttachmentCopy } from "./hooks.ts";

import type { IPendingFile, IRejectedFile } from "./attachment-files.ts";
import type { PreviewTarget } from "./attachment-preview-dialog.tsx";
import type { AttachmentMimeType } from "@shared/attachments.ts";
import type { AttachmentMeta } from "@shared/schemas/attachment.ts";

/** What an editor can change in the attachments; viewers get none. */
export interface IAttachmentEditing {
  /** Saved attachments to delete when the form is saved. */
  readonly removedIds: ReadonlySet<number>;
  readonly onToggleRemove: (id: number) => void;
  /** Files chosen in this sheet, not saved yet. */
  readonly pending: readonly IPendingFile[];
  readonly onAdd: (files: readonly IPendingFile[]) => void;
  readonly onRemovePending: (key: string) => void;
}

/** Props of {@link AttachmentsPanel}. */
export interface IAttachmentsPanelProps {
  /** The expense's saved attachments. */
  readonly saved: readonly AttachmentMeta[];
  readonly onPreview: (target: PreviewTarget) => void;
  /** Without it the panel is read-only: preview and "Save a copy" only. */
  readonly editing?: IAttachmentEditing | undefined;
}

function FileIcon({
  mimeType,
}: {
  readonly mimeType: AttachmentMimeType;
}): React.JSX.Element {
  const Icon = isImageType(mimeType) ? ImageIcon : FileTextIcon;
  return (
    <Icon
      aria-hidden="true"
      className="size-4 shrink-0 text-muted-foreground"
    />
  );
}

/** The size of a file in kB or MB, in the regional format (D13). */
function useFileSize(): (bytes: number) => string {
  const { locale } = useRegional();
  return (bytes) => {
    const megabytes = bytes >= 1024 * 1024;
    const value = bytes / (megabytes ? 1024 * 1024 : 1024);
    // Sizes are approximate: at most one decimal.
    return new Intl.NumberFormat(locale, {
      style: "unit",
      unit: megabytes ? "megabyte" : "kilobyte",
      maximumFractionDigits: 1,
    }).format(value);
  };
}

/** The files of a list of files (a drop or the file picker). */
function filesOf(list: FileList | null | undefined): File[] {
  return list === null || list === undefined ? [] : [...list];
}

/** The "Save a copy" button of a saved attachment (owner decision, Phase 7). */
function SaveCopyButton({
  file,
}: {
  readonly file: AttachmentMeta;
}): React.JSX.Element {
  const { t } = useTranslation();
  const saveCopy = useSaveAttachmentCopy();
  return (
    <Button
      variant="ghost"
      size="icon"
      disabled={saveCopy.isPending}
      aria-label={t("app:attachments.saveCopy", { name: file.fileName })}
      onClick={() => {
        saveCopy.mutate(
          { id: file.id },
          {
            onSuccess: (result) => {
              if (result.saved) {
                showToast({
                  type: "success",
                  title: t("app:attachments.copySaved"),
                });
              }
            },
            onError: (error) => {
              showToast({
                type: "error",
                title: t(`errors:${errorCodeOf(error)}`),
                link: errorToastLink(errorCodeOf(error), t),
              });
            },
          }
        );
      }}
    >
      <DownloadIcon aria-hidden="true" />
    </Button>
  );
}

/**
 * Where an editor adds files: a drop zone and a file picker. Files are
 * checked as they arrive (type by content, size, at most five), and main
 * checks them again on save. Dropping is a pointer-only extra; the button
 * is the way in for the keyboard.
 */
function AttachmentDropZone({
  editing,
  savedCount,
}: {
  readonly editing: IAttachmentEditing;
  readonly savedCount: number;
}): React.JSX.Element {
  const { t } = useTranslation();
  const fileSize = useFileSize();
  const formatNumber = useNumberFormat();
  const input = useRef<HTMLInputElement>(null);
  const [rejected, setRejected] = useState<readonly IRejectedFile[]>([]);
  const [dragging, setDragging] = useState(false);
  const room =
    MAX_ATTACHMENTS_PER_EXPENSE -
    (savedCount - editing.removedIds.size) -
    editing.pending.length;

  async function add(files: readonly File[]): Promise<void> {
    const read = await readAttachments(files, room);
    setRejected(read.rejected);
    if (read.accepted.length > 0) {
      editing.onAdd(read.accepted);
    }
  }
  const addLatest = useRef(add);
  useEffect(() => {
    addLatest.current = add;
  });

  // The listeners are attached to the element directly, so the zone stays
  // a plain container for assistive technology (React 19 callback ref with
  // its cleanup).
  const dropZone = useCallback((zone: HTMLDivElement) => {
    const over = (event: DragEvent): void => {
      event.preventDefault();
      setDragging(true);
    };
    const leave = (): void => {
      setDragging(false);
    };
    const drop = (event: DragEvent): void => {
      event.preventDefault();
      setDragging(false);
      void addLatest.current(filesOf(event.dataTransfer?.files));
    };
    zone.addEventListener("dragover", over);
    zone.addEventListener("dragleave", leave);
    zone.addEventListener("drop", drop);
    return () => {
      zone.removeEventListener("dragover", over);
      zone.removeEventListener("dragleave", leave);
      zone.removeEventListener("drop", drop);
    };
  }, []);

  return (
    <>
      <div
        ref={dropZone}
        data-slot="drop-zone"
        data-dragging={dragging}
        className="flex flex-col items-center gap-2 rounded-lg border border-dashed p-4 text-center text-sm data-[dragging=true]:border-ring data-[dragging=true]:bg-muted"
      >
        <PaperclipIcon
          aria-hidden="true"
          className="size-5 text-muted-foreground"
        />
        <p className="text-muted-foreground">
          {t("app:attachments.hint", {
            size: fileSize(MAX_ATTACHMENT_BYTES),
            count: formatNumber(MAX_ATTACHMENTS_PER_EXPENSE),
          })}
        </p>
        <input
          ref={input}
          type="file"
          multiple
          accept={ATTACHMENT_MIME_TYPES.join(",")}
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(event) => {
            const files = filesOf(event.target.files);
            event.target.value = "";
            void add(files);
          }}
        />
        <Button
          variant="outline"
          size="sm"
          disabled={room <= 0}
          onClick={() => {
            input.current?.click();
          }}
        >
          {t("app:attachments.choose")}
        </Button>
        {room <= 0 ? (
          <p className="text-xs text-muted-foreground">
            {t("app:attachments.full")}
          </p>
        ) : null}
      </div>
      {rejected.length === 0 ? null : (
        <Alert variant="destructive">
          <AlertDescription>
            <ul>
              {rejected.map((file, index) => (
                <li key={`${file.fileName}-${String(index)}`}>
                  {t("app:attachments.rejected", {
                    name: file.fileName,
                    reason: t(`errors:${file.code}`),
                  })}
                </li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}
    </>
  );
}

/**
 * An expense's attachments in the side sheet (MASTERPLAN 4.6, D14): the
 * saved files with preview and "Save a copy", and for editors the files
 * chosen now, removal, and the drop zone.
 */
export function AttachmentsPanel({
  saved,
  onPreview,
  editing,
}: IAttachmentsPanelProps): React.JSX.Element {
  const { t } = useTranslation();
  const id = useId();
  const fileSize = useFileSize();
  const pending = editing?.pending ?? [];
  const empty = saved.length === 0 && pending.length === 0;
  return (
    <section
      aria-labelledby={`${id}-title`}
      className="flex flex-col gap-3"
    >
      <h3
        id={`${id}-title`}
        className="text-sm font-medium"
      >
        {t("app:attachments.title")}
      </h3>
      {empty ? (
        <p className="text-sm text-muted-foreground">
          {t("app:attachments.none")}
        </p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {saved.map((file) => {
            const removed = editing?.removedIds.has(file.id) === true;
            return (
              <li
                key={file.id}
                className="flex items-center gap-2 rounded-md border px-2 py-1"
              >
                <FileIcon mimeType={file.mimeType} />
                <span
                  className={cn(
                    "min-w-0 flex-1 truncate",
                    removed && "text-muted-foreground line-through"
                  )}
                >
                  {file.fileName}
                </span>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {fileSize(file.sizeBytes)}
                </span>
                {removed ? (
                  <Badge variant="outline">
                    {t("app:attachments.willBeRemoved")}
                  </Badge>
                ) : null}
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t("app:attachments.preview", {
                    name: file.fileName,
                  })}
                  onClick={() => {
                    onPreview({ kind: "saved", ...file });
                  }}
                >
                  <EyeIcon aria-hidden="true" />
                </Button>
                <SaveCopyButton file={file} />
                {editing === undefined ? null : (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t(
                      removed
                        ? "app:attachments.keep"
                        : "app:attachments.remove",
                      { name: file.fileName }
                    )}
                    onClick={() => {
                      editing.onToggleRemove(file.id);
                    }}
                  >
                    {removed ? (
                      <Undo2Icon aria-hidden="true" />
                    ) : (
                      <XIcon aria-hidden="true" />
                    )}
                  </Button>
                )}
              </li>
            );
          })}
          {editing?.pending.map((file) => (
            <li
              key={file.key}
              className="flex items-center gap-2 rounded-md border border-dashed px-2 py-1"
            >
              <FileIcon mimeType={file.mimeType} />
              <span className="min-w-0 flex-1 truncate">{file.fileName}</span>
              <span className="text-xs text-muted-foreground tabular-nums">
                {fileSize(file.content.length)}
              </span>
              <Badge variant="outline">{t("app:attachments.new")}</Badge>
              <Button
                variant="ghost"
                size="icon"
                aria-label={t("app:attachments.preview", {
                  name: file.fileName,
                })}
                onClick={() => {
                  onPreview({ kind: "pending", ...file });
                }}
              >
                <EyeIcon aria-hidden="true" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={t("app:attachments.remove", {
                  name: file.fileName,
                })}
                onClick={() => {
                  editing.onRemovePending(file.key);
                }}
              >
                <XIcon aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}
      {editing === undefined ? null : (
        <AttachmentDropZone
          editing={editing}
          savedCount={saved.length}
        />
      )}
    </section>
  );
}
