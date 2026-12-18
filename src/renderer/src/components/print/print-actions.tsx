import { FileDownIcon, PrinterIcon } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button.tsx";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog.tsx";
import {
  Field,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field.tsx";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";
import { showToast } from "@/components/ui/toast.tsx";
import { errorToastLink } from "@/features/help/error-help.ts";
import { errorCodeOf } from "@/lib/errors.ts";
import { useUiStore } from "@/stores/ui.ts";
import { ORIENTATIONS } from "@shared/schemas/print.ts";

import type {
  Orientation,
  PrintAction,
  PrintResult,
} from "@shared/schemas/print.ts";
import type { UseMutationResult } from "@tanstack/react-query";

/** What a screen prints: its action and the paper orientation. */
export interface IPrintRequest {
  readonly action: PrintAction;
  readonly orientation: Orientation;
}

/** Props of {@link PrintActions}. */
export interface IPrintActionsProps {
  /** `print:expenses` or `print:report`, with the screen's filters. */
  readonly printer: UseMutationResult<PrintResult, Error, IPrintRequest>;
  /** The orientation offered first (owner decision, Phase 8). */
  readonly defaultOrientation: Orientation;
  /** Nothing to print yet (still loading, or no rows). */
  readonly disabled?: boolean;
}

/**
 * "Print…" and "Save as PDF…" (MASTERPLAN 4.8): each asks for the paper
 * orientation, then main lays the printout out in its hidden window and
 * opens the system print dialog or the save dialog. While mounted and
 * enabled, File → Print… and the palette open the same dialog. The result
 * is a toast; a cancelled dialog says nothing.
 */
export function PrintActions({
  printer,
  defaultOrientation,
  disabled = false,
}: IPrintActionsProps): React.JSX.Element {
  const { t } = useTranslation();
  const id = useId();
  const [action, setAction] = useState<PrintAction | undefined>();
  const [orientation, setOrientation] =
    useState<Orientation>(defaultOrientation);
  const setPrintHandler = useUiStore((state) => state.setPrintHandler);
  const busy = printer.isPending;

  useEffect(() => {
    if (disabled) {
      return undefined;
    }
    setPrintHandler(() => {
      setAction("print");
    });
    return () => {
      setPrintHandler(undefined);
    };
  }, [disabled, setPrintHandler]);

  function run(chosen: PrintAction): void {
    setAction(undefined);
    printer.mutate(
      { action: chosen, orientation },
      {
        onSuccess: (result) => {
          if (result.done && chosen === "pdf") {
            showToast({ type: "success", title: t("app:print.pdfSaved") });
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
  }

  return (
    <>
      <Button
        variant="outline"
        disabled={disabled || busy}
        onClick={() => {
          setAction("print");
        }}
      >
        {busy ? <Spinner /> : <PrinterIcon aria-hidden="true" />}
        {t("app:print.print")}
      </Button>
      <Button
        variant="outline"
        disabled={disabled || busy}
        onClick={() => {
          setAction("pdf");
        }}
      >
        <FileDownIcon aria-hidden="true" />
        {t("app:print.pdf")}
      </Button>
      {action === undefined ? null : (
        <Dialog
          open
          // Open while an action is chosen: any change is a request to close.
          onOpenChange={() => {
            setAction(undefined);
          }}
        >
          <DialogContent closeLabel={t("app:dialog.close")}>
            <DialogHeader>
              <DialogTitle>{t(`app:print.dialog.title.${action}`)}</DialogTitle>
              <DialogDescription>
                {t("app:print.dialog.description")}
              </DialogDescription>
            </DialogHeader>
            <FieldSet>
              <FieldLegend>{t("app:print.dialog.orientation")}</FieldLegend>
              <RadioGroup
                aria-label={t("app:print.dialog.orientation")}
                value={orientation}
                onValueChange={(next) => {
                  setOrientation(
                    next === "landscape" ? "landscape" : "portrait"
                  );
                }}
              >
                {ORIENTATIONS.map((choice) => (
                  <Field
                    key={choice}
                    orientation="horizontal"
                  >
                    <RadioGroupItem
                      id={`${id}-${choice}`}
                      value={choice}
                    />
                    <FieldLabel htmlFor={`${id}-${choice}`}>
                      {t(`app:print.dialog.${choice}`)}
                    </FieldLabel>
                  </Field>
                ))}
              </RadioGroup>
            </FieldSet>
            <DialogFooter>
              <DialogClose render={<Button variant="outline" />}>
                {t("app:dialog.cancel")}
              </DialogClose>
              <Button
                onClick={() => {
                  run(action);
                }}
              >
                {t(`app:print.dialog.confirm.${action}`)}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
