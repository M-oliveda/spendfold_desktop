import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { Spinner } from "@/components/ui/spinner.tsx";
import { useNumberFormat } from "@/hooks/use-number-format.ts";

import type { PDFDocumentProxy } from "pdfjs-dist";

// PDF.js runs its worker from the app's own bundle (`app://spendfold/`,
// allowed by `default-src 'self'`) without WebAssembly, which the CSP
// forbids (ADR 0005, Phase 7 spike). This module is loaded only when a PDF
// is opened, so the app's first load does not carry PDF.js.
GlobalWorkerOptions.workerSrc = workerUrl;

/** How much larger than 72 dpi pages are drawn, for sharp text. */
const SCALE = 1.5;

function PdfPage({
  document,
  number,
  label,
}: {
  readonly document: PDFDocumentProxy;
  readonly number: number;
  readonly label: string;
}): React.JSX.Element {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let cancel = (): void => undefined;
    void document.getPage(number).then((page) => {
      const element = canvas.current;
      if (element === null) {
        return;
      }
      const viewport = page.getViewport({ scale: SCALE });
      element.width = viewport.width;
      element.height = viewport.height;
      const task = page.render({ canvas: element, viewport });
      cancel = () => {
        task.cancel();
      };
      // A cancelled render rejects; nothing is left to draw then.
      task.promise.catch(() => undefined);
    });
    return () => {
      cancel();
    };
  }, [document, number]);
  return (
    <div
      role="img"
      aria-label={label}
    >
      <canvas
        ref={canvas}
        aria-hidden="true"
        className="h-auto w-full rounded-md border bg-white"
      />
    </div>
  );
}

/** Props of {@link PdfPreview}. */
export interface IPdfPreviewProps {
  /** The PDF's bytes; copied, because PDF.js takes them to its worker. */
  readonly data: Uint8Array<ArrayBuffer>;
}

/**
 * Draws every page of a PDF on canvases (owner decision, Phase 7: PDF.js,
 * canvas only, no text layer). Each page is an image named by its number.
 */
export function PdfPreview({ data }: IPdfPreviewProps): React.JSX.Element {
  const { t } = useTranslation();
  const formatNumber = useNumberFormat();
  const [document, setDocument] = useState<PDFDocumentProxy | undefined>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const task = getDocument({ data: data.slice(), useWasm: false });
    task.promise.then(setDocument, () => {
      setFailed(true);
    });
    return () => {
      void task.destroy();
    };
  }, [data]);

  if (failed) {
    return (
      <p
        role="alert"
        className="text-sm"
      >
        {t("app:attachments.pdfFailed")}
      </p>
    );
  }
  if (document === undefined) {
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
  return (
    <div className="flex flex-col gap-3">
      {Array.from({ length: document.numPages }, (_, index) => (
        <PdfPage
          key={index + 1}
          document={document}
          number={index + 1}
          label={t("app:attachments.pdfPage", {
            page: formatNumber(index + 1),
            count: formatNumber(document.numPages),
          })}
        />
      ))}
    </div>
  );
}
