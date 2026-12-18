import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { renderPrintout } from "./print-page.ts";

import type { SpendfoldPrintApi } from "@shared/ipc/api.ts";
import type { PrintModel } from "@shared/schemas/print.ts";

const MODEL: PrintModel = {
  language: "es",
  paper: "A4",
  orientation: "portrait",
  title: "Casa <b>",
  heading: "Gastos",
  details: ["Periodo: 1 dic – 31 dic", "Generado el 14 dic"],
  caption: "Gastos del periodo",
  columns: [
    { label: "Fecha", align: "start", wrap: "none" },
    { label: "Clase", align: "start", wrap: "words" },
    { label: "Notas", align: "start", wrap: "anywhere" },
    { label: "Importe", align: "end", wrap: "none" },
  ],
  rows: [["1 dic", "Comida", "Una nota", "1.234,56 €"]],
  summary: [{ label: "Total", value: "1.234,56 €" }],
  note: "1 gasto oculto al imprimir.",
  empty: "Ningún gasto coincide.",
};

describe("renderPrintout", () => {
  it("lays the printout out as text, never as HTML", () => {
    const container = document.createElement("main");
    renderPrintout(container, MODEL);
    expect(document.documentElement.lang).toBe("es");
    expect(document.title).toBe("Casa <b> · Gastos");
    expect(container.querySelector("h1")?.textContent).toBe("Casa <b>");
    expect(container.querySelector("b")).toBeNull();
    expect(
      [...container.querySelectorAll("li")].map((item) => item.textContent)
    ).toStrictEqual(MODEL.details);
    expect(container.querySelector("caption")?.textContent).toBe(
      "Gastos del periodo"
    );
    const headers = [...container.querySelectorAll("th")];
    expect(headers.map((cell) => [cell.textContent, cell.className])).toEqual([
      ["Fecha", "nowrap"],
      ["Clase", ""],
      ["Notas", "fill"],
      ["Importe", "end nowrap"],
    ]);
    expect(headers[0]?.scope).toBe("col");
    expect(
      [...container.querySelectorAll("td")].map((cell) => cell.className)
    ).toStrictEqual(["nowrap", "", "fill", "end nowrap"]);
    expect(container.querySelector("dt")?.textContent).toBe("Total");
    expect(container.querySelector(".note")?.textContent).toBe(
      "1 gasto oculto al imprimir."
    );
  });

  it("says when nothing matches and leaves out an empty note", () => {
    const container = document.createElement("main");
    renderPrintout(container, { ...MODEL, rows: [], note: null });
    expect(container.querySelector("table")).toBeNull();
    expect(container.querySelector(".empty")?.textContent).toBe(
      "Ningún gasto coincide."
    );
    expect(container.querySelector(".note")).toBeNull();
  });
});

describe("print page", () => {
  beforeEach(() => {
    vi.resetModules();
    document.body.innerHTML = "";
    // jsdom has no font loading: the bundled font is "ready" at once.
    Object.defineProperty(document, "fonts", {
      value: { ready: Promise.resolve() },
      configurable: true,
    });
  });

  afterEach(() => {
    document.body.innerHTML = "";
  });

  function api(ok: boolean): SpendfoldPrintApi & {
    readonly rendered: ReturnType<typeof vi.fn>;
  } {
    return {
      getModel: vi.fn(() =>
        Promise.resolve(
          ok
            ? { ok: true as const, data: MODEL }
            : { ok: false as const, error: { code: "SPF-3001" as const } }
        )
      ),
      rendered: vi.fn(() => Promise.resolve({ ok: true as const, data: null })),
    };
  }

  it("renders the model, waits for the font, then tells main", async () => {
    const container = document.createElement("main");
    container.id = "printout";
    document.body.append(container);
    const print = api(true);
    vi.stubGlobal("spendfoldPrint", print);
    await (
      await import("./main.ts")
    ).PRINTED;
    expect(container.querySelector("h1")?.textContent).toBe("Casa <b>");
    expect(print.rendered).toHaveBeenCalledOnce();
  });

  it("does nothing when main cannot answer", async () => {
    const { printPage } = await (async () => {
      const container = document.createElement("main");
      container.id = "printout";
      document.body.append(container);
      vi.stubGlobal("spendfoldPrint", api(true));
      return import("./main.ts");
    })();
    const container = document.createElement("main");
    const print = api(false);
    await printPage(container, print, Promise.resolve());
    expect(container.childElementCount).toBe(0);
    expect(print.rendered).not.toHaveBeenCalled();
  });

  it("needs the print preload and the container", async () => {
    const container = document.createElement("main");
    container.id = "printout";
    document.body.append(container);
    vi.stubGlobal("spendfoldPrint", api(true));
    const { printPage } = await import("./main.ts");
    await expect(
      printPage(container, undefined, Promise.resolve())
    ).rejects.toThrow("The print page needs the print preload.");
    vi.resetModules();
    document.body.innerHTML = "";
    await expect(import("./main.ts")).rejects.toThrow(
      "The #printout element is missing from print.html."
    );
  });
});
