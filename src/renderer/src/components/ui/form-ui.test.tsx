import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { errorCodeOf, validationKey } from "@/lib/errors.ts";
import { IpcError } from "@/lib/ipc.ts";

import { Alert } from "./alert.tsx";
import { Badge } from "./badge.tsx";
import { Field, FieldError } from "./field.tsx";
import { onSelectValue } from "./select.tsx";
import { Spinner } from "./spinner.tsx";

describe("form components", () => {
  it("renders a horizontal, invalid field and hides an empty error", () => {
    render(
      <Field
        orientation="horizontal"
        invalid
      >
        <FieldError />
        <FieldError>{""}</FieldError>
        <FieldError>Broken</FieldError>
      </Field>
    );
    const field = screen.getByRole("group");
    expect(field).toHaveAttribute("data-orientation", "horizontal");
    expect(field).toHaveAttribute("data-invalid", "true");
    expect(screen.getAllByRole("alert")).toHaveLength(1);
  });

  it("announces alerts unless told otherwise", () => {
    render(
      <>
        <Alert>Interrupting</Alert>
        <Alert role="note">Quiet</Alert>
        <Badge>Plain</Badge>
      </>
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Interrupting");
    expect(screen.getByRole("note")).toHaveTextContent("Quiet");
    expect(screen.getByText("Plain")).toHaveAttribute("data-slot", "badge");
  });

  it("shows a spinner only while visible, labelled when not decorative", () => {
    const { container, rerender } = render(<Spinner visible={false} />);
    expect(container).toBeEmptyDOMElement();
    rerender(<Spinner decorative={false} />);
    expect(container.querySelector("svg")).toHaveAttribute(
      "aria-hidden",
      "false"
    );
  });

  it("ignores a cleared select", () => {
    const handler = vi.fn();
    onSelectValue(handler)(null);
    onSelectValue(handler)("USD");
    expect(handler).toHaveBeenCalledExactlyOnceWith("USD");
  });
});

describe("error helpers", () => {
  it("reads an IPC error's code, else the unexpected one", () => {
    expect(errorCodeOf(new IpcError({ code: "SPF-3004" }))).toBe("SPF-3004");
    expect(errorCodeOf(new Error("x"))).toBe("SPF-9001");
  });

  it("maps only known messages to their own key", () => {
    expect(validationKey("required")).toBe("app:validation.required");
    expect(validationKey("Too small: expected string")).toBe(
      "app:validation.invalid"
    );
    expect(validationKey(undefined)).toBe("app:validation.invalid");
  });
});
