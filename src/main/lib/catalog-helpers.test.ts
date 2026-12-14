import { describe, expect, it } from "vitest";

import { escapeLike } from "../features/catalog/search.ts";
import { CSV_BOM, csvCell, toCsv } from "./csv.ts";
import { nameKey } from "./name-key.ts";
import { constraintFailure, withConstraintErrors } from "./sqlite-errors.ts";

describe("csvCell (MASTERPLAN 4.8)", () => {
  it.each([
    ["plain", "plain"],
    ["a,b", '"a,b"'],
    ['say "hi"', '"say ""hi"""'],
    ["two\nlines", '"two\nlines"'],
    ["cr\rlf", '"cr\rlf"'],
    ["Educación", "Educación"],
  ])("writes %j as %s", (cell, expected) => {
    expect(csvCell(cell)).toBe(expected);
  });

  it.each([
    ["=SUM(A1)", "'=SUM(A1)"],
    ["+1", "'+1"],
    ["-1", "'-1"],
    ["@cmd", "'@cmd"],
    ["\tTab", "'\tTab"],
    ["\rCR", '"\'\rCR"'],
    ['=HYPERLINK("x")', `"'=HYPERLINK(""x"")"`],
  ])("guards the formula %j", (cell, expected) => {
    expect(csvCell(cell)).toBe(expected);
  });

  it("writes numbers as numbers and null as empty", () => {
    expect(csvCell(-3)).toBe("-3");
    expect(csvCell(0)).toBe("0");
    expect(csvCell(null)).toBe("");
  });

  it("builds a document with a BOM and CRLF line ends", () => {
    expect(
      toCsv(
        ["Name", "Count"],
        [
          ["a", 1],
          ["b", null],
        ]
      )
    ).toBe(`${CSV_BOM}Name,Count\r\na,1\r\nb,\r\n`);
    expect(toCsv(["Name"], [])).toBe(`${CSV_BOM}Name\r\n`);
  });
});

describe("nameKey (D11)", () => {
  it("ignores case beyond ASCII and composition", () => {
    expect(nameKey("EDUCACIÓN")).toBe(nameKey("educación"));
    expect(nameKey("Hogar")).not.toBe(nameKey("Hogares"));
  });
});

describe("escapeLike", () => {
  it("escapes the LIKE wildcards and the escape character", () => {
    expect(escapeLike("50%_a\\b")).toBe("50\\%\\_a\\\\b");
  });
});

describe("constraintFailure", () => {
  it.each([
    [{ code: "SQLITE_CONSTRAINT_UNIQUE" }, "unique"],
    [{ code: "SQLITE_CONSTRAINT_FOREIGNKEY" }, "foreignKey"],
    [{ cause: { code: "SQLITE_CONSTRAINT_UNIQUE" } }, "unique"],
    [{ code: "SQLITE_CONSTRAINT_CHECK" }, undefined],
    [{ code: "toString" }, undefined],
    [{ code: 19 }, undefined],
    [new Error("plain"), undefined],
    [undefined, undefined],
  ])("reads %j as %s", (error, expected) => {
    expect(constraintFailure(error)).toBe(expected);
  });

  it("stops following causes after a few levels", () => {
    const deep = {
      cause: {
        cause: { cause: { cause: { code: "SQLITE_CONSTRAINT_UNIQUE" } } },
      },
    };
    expect(constraintFailure(deep)).toBeUndefined();
  });
});

describe("withConstraintErrors", () => {
  const codes = { unique: "FAMILY_NAME_TAKEN" } as const;

  it("returns what the write returns", () => {
    expect(withConstraintErrors(codes, () => 7)).toBe(7);
  });

  it("turns a named constraint into its stable error", () => {
    expect(() =>
      withConstraintErrors(codes, () => {
        throw Object.assign(new Error("x"), {
          code: "SQLITE_CONSTRAINT_UNIQUE",
        });
      })
    ).toThrow(expect.objectContaining({ code: "SPF-2004" }) as Error);
  });

  it("rethrows other failures unchanged", () => {
    const foreign = Object.assign(new Error("fk"), {
      code: "SQLITE_CONSTRAINT_FOREIGNKEY",
    });
    expect(() =>
      withConstraintErrors(codes, () => {
        throw foreign;
      })
    ).toThrow(foreign);
    const other = new Error("other");
    expect(() =>
      withConstraintErrors(codes, () => {
        throw other;
      })
    ).toThrow(other);
  });
});
