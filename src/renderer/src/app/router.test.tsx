import { render, screen } from "@testing-library/react";
import { RouterProvider } from "react-router/dom";
import { afterEach, describe, expect, it } from "vitest";

import { createAppRouter } from "./router.tsx";

describe("createAppRouter", () => {
  afterEach(() => {
    window.location.hash = "";
  });

  it("renders the blank page at the root route", async () => {
    render(<RouterProvider router={createAppRouter()} />);

    expect(await screen.findByRole("main")).toBeEmptyDOMElement();
  });
});
