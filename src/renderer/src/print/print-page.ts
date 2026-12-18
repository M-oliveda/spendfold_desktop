import type { PrintModel } from "@shared/schemas/print.ts";

// Lays a printout out (MASTERPLAN 4.8). Every text arrives translated and
// formatted from main (`printout:getModel`) and is set with
// `textContent`, never parsed as HTML.

function element<K extends keyof HTMLElementTagNameMap>(
  document: Document,
  tag: K,
  text?: string,
  className?: string
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (text !== undefined) {
    node.textContent = text;
  }
  if (className !== undefined) {
    node.className = className;
  }
  return node;
}

function table(document: Document, model: PrintModel): HTMLTableElement {
  const result = element(document, "table");
  result.append(element(document, "caption", model.caption));
  // `print.css` sizes the columns from these classes: `end` and `nowrap`
  // keep numbers and dates on one line, and `fill` gives the free text the
  // width the other columns leave.
  const classes = model.columns.map((column) =>
    [
      column.align === "end" ? "end" : "",
      column.wrap === "none" ? "nowrap" : "",
      column.wrap === "anywhere" ? "fill" : "",
    ]
      .filter((name) => name !== "")
      .join(" ")
  );
  const classOf = (index: number): string | undefined => classes[index];

  const head = element(document, "thead");
  const headRow = element(document, "tr");
  model.columns.forEach((column, index) => {
    const cell = element(document, "th", column.label, classOf(index));
    cell.scope = "col";
    headRow.append(cell);
  });
  head.append(headRow);

  const body = element(document, "tbody");
  for (const row of model.rows) {
    const line = element(document, "tr");
    row.forEach((text, index) => {
      line.append(element(document, "td", text, classOf(index)));
    });
    body.append(line);
  }
  result.append(head, body);
  return result;
}

/** Fills `container` with the printout and sets the page's language and title. */
export function renderPrintout(
  container: HTMLElement,
  model: PrintModel
): void {
  const document = container.ownerDocument;
  document.documentElement.lang = model.language;
  document.title = `${model.title} · ${model.heading}`;

  const details = element(document, "ul", undefined, "details");
  for (const line of model.details) {
    details.append(element(document, "li", line));
  }

  const summary = element(document, "dl", undefined, "summary");
  for (const item of model.summary) {
    const pair = element(document, "div");
    pair.append(
      element(document, "dt", item.label),
      element(document, "dd", item.value)
    );
    summary.append(pair);
  }

  container.replaceChildren(
    element(document, "h1", model.title, "title"),
    element(document, "p", model.heading, "heading"),
    details,
    model.rows.length === 0
      ? element(document, "p", model.empty, "empty")
      : table(document, model),
    summary,
    ...(model.note === null ? [] : [element(document, "p", model.note, "note")])
  );
}
