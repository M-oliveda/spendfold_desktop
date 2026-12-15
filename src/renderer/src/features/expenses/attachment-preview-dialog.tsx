import { lazy, Suspense } from "react";
import { useTranslation } from "react-i18next";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";
import { FormError } from "@/features/auth/form-error.tsx";
import { useObjectUrl } from "@/hooks/use-object-url.ts";
import { isImageType } from "@shared/attachments.ts";

import { useAttachmentContent } from "./hooks.ts";

import type { AttachmentMimeType } from "@shared/attachments.ts";

// PDF.js is large: it loads only when a PDF is opened.
const PdfPreview = lazy(() =>
  import("./pdf-preview.tsx").then((module) => ({
    default: module.PdfPreview,
  }))
);

/** What to preview: a saved attachment (loaded by id) or a chosen file. */
export type PreviewTarget =
  | {
      readonly kind: "saved";
      readonly id: number;
      readonly fileName: string;
      readonly mimeType: AttachmentMimeType;
    }
  | {
      readonly kind: "pending";
      readonly fileName: string;
      readonly mimeType: AttachmentMimeType;
      readonly content: Uint8Array<ArrayBuffer>;
    };

function Loading(): React.JSX.Element {
  const { t } = useTranslation();
  return (
    <p
      role="status"
      className="flex items-center gap-2 text-sm text-muted-foreground"
    >
      <Spinner />
      {t("app:attachments.loading")}
    </p>
  );
}

function PreviewBody({
  fileName,
  mimeType,
  content,
}: {
  readonly fileName: string;
  readonly mimeType: AttachmentMimeType;
  readonly content: Uint8Array<ArrayBuffer>;
}): React.JSX.Element {
  const url = useObjectUrl(
    isImageType(mimeType) ? content : undefined,
    mimeType
  );
  if (!isImageType(mimeType)) {
    return (
      <Suspense fallback={<Loading />}>
        <PdfPreview data={content} />
      </Suspense>
    );
  }
  return url === undefined ? (
    <Loading />
  ) : (
    <img
      src={url}
      alt={fileName}
      className="mx-auto h-auto max-w-full rounded-md border"
    />
  );
}

function SavedPreview({
  target,
}: {
  readonly target: Extract<PreviewTarget, { kind: "saved" }>;
}): React.JSX.Element {
  const file = useAttachmentContent(target.id);
  if (file.isError) {
    return <FormError error={file.error} />;
  }
  return file.data === undefined ? (
    <Loading />
  ) : (
    <PreviewBody
      fileName={file.data.fileName}
      mimeType={file.data.mimeType}
      content={file.data.content}
    />
  );
}

/**
 * Shows an attachment inside the app (MASTERPLAN 4.6): images from a
 * `blob:` URL, PDFs drawn by PDF.js. The decrypted file stays in memory;
 * nothing is written to disk to show it.
 */
export function AttachmentPreviewDialog({
  target,
  onClose,
}: {
  readonly target: PreviewTarget;
  readonly onClose: () => void;
}): React.JSX.Element {
  const { t } = useTranslation();
  return (
    <Dialog
      open
      // Open while mounted: any change is a request to close.
      onOpenChange={onClose}
    >
      <DialogContent
        closeLabel={t("app:dialog.close")}
        className="max-h-[calc(100dvh-4rem)] overflow-y-auto sm:max-w-3xl"
      >
        <DialogHeader>
          <DialogTitle className="truncate pr-8">{target.fileName}</DialogTitle>
          <DialogDescription>
            {t("app:attachments.previewDescription")}
          </DialogDescription>
        </DialogHeader>
        {target.kind === "saved" ? (
          <SavedPreview target={target} />
        ) : (
          <PreviewBody
            fileName={target.fileName}
            mimeType={target.mimeType}
            content={target.content}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
