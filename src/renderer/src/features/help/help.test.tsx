import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it } from "vitest";

import { stubSpendfold, unlocked } from "@/test/fake-api.ts";
import { renderApp, renderWithProviders } from "@/test/render-app.tsx";
import { ERROR_CODES } from "@shared/errors.ts";
import { SOURCE_RESOURCES } from "@shared/i18n/resources.ts";

import { buildArticles, HELP_ARTICLES } from "./articles.ts";
import { ErrorCodesPage } from "./error-codes-page.tsx";
import { errorGroupOf, groupedErrorCodes } from "./error-groups.ts";
import { ErrorHelpLink } from "./error-help-link.tsx";
import { errorHelpHref, errorToastLink } from "./error-help.ts";
import {
  HelpMarkdown,
  helpUrlTransform,
  resolveHelpHref,
} from "./help-markdown.tsx";
import { HelpArticlePage } from "./help-pages.tsx";
import { foldForSearch, markdownToText, searchHelp } from "./search.ts";
import { ShortcutsPage } from "./shortcuts-page.tsx";
import {
  ARTICLE_TOPICS,
  errorHelpPath,
  HELP_BASES,
  HELP_TOPICS,
  helpPath,
  isArticleTopic,
  isGuidePath,
  guideToShell,
  helpBaseFor,
  topicsFor,
} from "./topics.ts";

import type { TFunction } from "i18next";

afterEach(() => {
  window.location.hash = "";
});

describe("topics", () => {
  it("names the help pages and their paths", () => {
    expect(isArticleTopic("backup")).toBe(true);
    expect(isArticleTopic("about")).toBe(false);
    expect(topicsFor(HELP_BASES.shell)).toStrictEqual(HELP_TOPICS);
    expect(topicsFor(HELP_BASES.guide)).not.toContain("about");
    expect(helpPath(HELP_BASES.guide, "backup")).toBe("/guide/backup");
    expect(errorHelpPath(HELP_BASES.shell, "SPF-3004")).toBe(
      "/help/error-codes/SPF-3004"
    );
  });

  it("tells the two help bases apart and maps one to the other", () => {
    expect(isGuidePath("/guide")).toBe(true);
    expect(isGuidePath("/guide/backup")).toBe(true);
    expect(isGuidePath("/guidebook")).toBe(false);
    expect(guideToShell("/guide/backup")).toBe("/help/backup");
    expect(helpBaseFor(undefined)).toBe("/guide");
    expect(helpBaseFor({ status: "locked" })).toBe("/guide");
    expect(helpBaseFor(unlocked({ mustChangePassword: true }))).toBe("/guide");
    expect(helpBaseFor(unlocked())).toBe("/help");
  });
});

describe("articles", () => {
  it("sorts the bundled files by language and topic", () => {
    const files = Object.fromEntries(
      ["en", "es", "fr", "pt"].flatMap((language) =>
        ARTICLE_TOPICS.map((topic) => [
          `/locales/${language}/help/${topic}.md`,
          `${language} ${topic}`,
        ])
      )
    );
    const articles = buildArticles({ ...files, "/README.md": "ignored" });
    expect(articles.fr.backup).toBe("fr backup");
  });

  it("refuses a language without an article", () => {
    expect(() => buildArticles({})).toThrow(
      "Missing help article: en/getting-started"
    );
  });

  it("links only to help pages and error codes that exist", () => {
    const codes: ReadonlySet<string> = new Set(Object.values(ERROR_CODES));
    for (const language of ["en", "es", "fr", "pt"] as const) {
      for (const markdown of Object.values(HELP_ARTICLES[language])) {
        for (const [, target = ""] of markdown.matchAll(
          /\]\(help:([^)]+)\)/gu
        )) {
          const [topic = "", code] = target.split("/");
          expect(HELP_TOPICS as readonly string[]).toContain(topic);
          if (code !== undefined) {
            expect(topic).toBe("error-codes");
            expect(codes.has(code)).toBe(true);
          }
        }
      }
    }
  });
});

describe("search", () => {
  const documents = [
    { path: "/a", title: "Backup", summary: "Export your data", body: "" },
    { path: "/b", title: "Settings", summary: "", body: "Make a backup here" },
    { path: "/c", title: "Educación", summary: "", body: "" },
  ];

  it("reads the words of Markdown without its markup", () => {
    expect(
      markdownToText(
        "## Title\n\n- **Bold** [link](help:backup) `code`\n1. Two"
      )
    ).toBe("Title Bold link code Two");
  });

  it("folds case and accents", () => {
    expect(foldForSearch("ÉDUCATION Ação", "fr")).toBe("education acao");
  });

  it("finds pages holding every word, title matches first", () => {
    expect(searchHelp(documents, "  ", "en")).toStrictEqual([]);
    expect(
      searchHelp(documents, "backup", "en").map((item) => item.path)
    ).toStrictEqual(["/a", "/b"]);
    expect(
      searchHelp(documents, "here backup", "en").map((item) => item.path)
    ).toStrictEqual(["/b"]);
    expect(
      searchHelp(documents, "educacion", "es").map((item) => item.path)
    ).toStrictEqual(["/c"]);
  });
});

describe("error groups", () => {
  it("lists every error code once, by range", () => {
    const codes = groupedErrorCodes().flatMap((group) => group.codes);
    expect(codes.toSorted()).toStrictEqual(
      Object.values(ERROR_CODES).toSorted()
    );
    expect(errorGroupOf("SPF-5003")).toBe("backup");
    // Every code has its cause and action (check:locales covers the others).
    const entries: unknown = Reflect.get(SOURCE_RESOURCES.help, "errors");
    for (const code of codes) {
      expect(entries).toHaveProperty([code, "cause"], expect.any(String));
      expect(entries).toHaveProperty([code, "action"], expect.any(String));
    }
    expect(() => errorGroupOf("SPF-7001")).toThrow(
      "No range for error code SPF-7001"
    );
  });
});

describe("HelpMarkdown", () => {
  it("keeps help links and the repository's, and drops the rest", () => {
    expect(helpUrlTransform("help:backup")).toBe("help:backup");
    expect(
      helpUrlTransform("https://github.com/M-oliveda/spendfold_desktop")
    ).toBe("https://github.com/M-oliveda/spendfold_desktop");
    expect(
      helpUrlTransform(
        "https://github.com/M-oliveda/spendfold_desktop/releases"
      )
    ).not.toBe("");
    expect(helpUrlTransform("https://example.com")).toBe("");
    expect(helpUrlTransform("javascript:alert(1)")).toBe("");
    expect(resolveHelpHref("help:backup", HELP_BASES.guide)).toBe(
      "/guide/backup"
    );
    expect(resolveHelpHref("https://x.test", HELP_BASES.shell)).toBe(
      "https://x.test"
    );
  });

  it("renders text and safe links only: no raw HTML, no images", () => {
    const router = createMemoryRouter([
      {
        path: "*",
        element: (
          <HelpMarkdown>
            {[
              "## Section",
              "",
              "See [backup](help:backup), [the code](https://github.com/M-oliveda/spendfold_desktop) and [elsewhere](https://example.com).",
              "",
              '<b class="x">raw</b> ![receipt](receipt.png) `code`',
              "",
              "1. one",
            ].join("\n")}
          </HelpMarkdown>
        ),
      },
    ]);
    const { container } = render(<RouterProvider router={router} />);
    expect(screen.getByRole("heading", { name: "Section" })).toBeVisible();
    expect(screen.getByRole("link", { name: "backup" })).toHaveAttribute(
      "href",
      "/help/backup"
    );
    expect(screen.getByRole("link", { name: "the code" })).toHaveAttribute(
      "target",
      "_blank"
    );
    expect(
      screen.queryByRole("link", { name: "elsewhere" })
    ).not.toBeInTheDocument();
    expect(screen.getByText(/elsewhere/u)).toBeVisible();
    expect(container.querySelector("b, img")).toBeNull();
    expect(screen.getByText("code").tagName).toBe("CODE");
  });
});

describe("error help links", () => {
  it("links an error code to its help entry", () => {
    const t = ((key: string) => key) as unknown as TFunction;
    expect(errorHelpHref("SPF-3004")).toBe("#/help/error-codes/SPF-3004");
    expect(errorHelpHref("SPF-3004", HELP_BASES.guide)).toBe(
      "#/guide/error-codes/SPF-3004"
    );
    expect(errorToastLink("SPF-3004", t)).toStrictEqual({
      href: "#/help/error-codes/SPF-3004",
      label: "SPF-3004 · help:errors.link",
    });
    renderWithProviders(<ErrorHelpLink code="SPF-3004" />);
    expect(
      screen.getByRole("link", { name: "SPF-3004 · What does this mean?" })
    ).toHaveAttribute("href", "#/help/error-codes/SPF-3004");
  });
});

describe("help center", () => {
  it("lists the topics and opens an article", async () => {
    const user = userEvent.setup();
    renderApp("/help", stubSpendfold({ session: unlocked() }));
    const main = await screen.findByRole("main");
    expect(
      within(main).getByRole("heading", { name: "Help center", level: 1 })
    ).toBeVisible();
    await user.click(
      within(main).getByRole("link", { name: /Export your data/u })
    );
    expect(
      await screen.findByRole("heading", { name: "Backup", level: 1 })
    ).toBeVisible();
    expect(screen.getByRole("heading", { name: "Importing" })).toBeVisible();
    const crumbs = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(crumbs).getByText("Help center")).toBeVisible();
    expect(within(crumbs).getByText("Backup")).toBeVisible();
  });

  it("searches the help and says how many pages match", async () => {
    const user = userEvent.setup();
    renderApp("/help", stubSpendfold({ session: unlocked() }));
    const topics = await screen.findByRole("navigation", {
      name: "Help topics",
    });
    await user.type(
      within(topics).getByRole("searchbox", { name: "Search help" }),
      "recovery key"
    );
    expect(within(topics).getByRole("status")).toHaveTextContent(/results?$/u);
    expect(
      within(topics).getByRole("link", {
        name: /Security and the recovery key/u,
      })
    ).toBeVisible();
    await user.clear(within(topics).getByRole("searchbox"));
    await user.type(within(topics).getByRole("searchbox"), "zzqx");
    expect(within(topics).getByRole("status")).toHaveTextContent(
      "Nothing matches “zzqx”. Try other words."
    );
    await user.clear(within(topics).getByRole("searchbox"));
    expect(
      within(topics).getByRole("link", { name: "Getting started" })
    ).toBeVisible();
  });

  it("finds an error entry by its code", async () => {
    const user = userEvent.setup();
    renderApp("/help", stubSpendfold({ session: unlocked() }));
    const topics = await screen.findByRole("navigation", {
      name: "Help topics",
    });
    await user.type(within(topics).getByRole("searchbox"), "spf-5003");
    expect(
      within(topics).getByRole("link", { name: /^SPF-5003/u })
    ).toHaveAttribute("href", "#/help/error-codes/SPF-5003");
  });

  it("says when a help page does not exist", async () => {
    renderApp("/help/nope", stubSpendfold({ session: unlocked() }));
    expect(
      await screen.findByText(
        "This help page does not exist. Choose a topic from the list."
      )
    ).toBeVisible();
  });

  it("lists the shortcuts of this OS from the menu's own list", async () => {
    renderApp(
      "/help/keyboard-shortcuts",
      stubSpendfold({ session: unlocked() })
    );
    const view = await screen.findByRole("table", {
      name: "Shortcuts of the View menu",
    });
    expect(
      within(view).getByRole("row", { name: /Command Palette/u })
    ).toHaveTextContent("Ctrl+K");
    const help = screen.getByRole("table", {
      name: "Shortcuts of the Help menu",
    });
    expect(within(help).getByText("F1")).toBeVisible();
    expect(
      screen.getByRole("table", { name: "Shortcuts of the File menu" })
    ).toHaveTextContent("Print");
  });

  it("explains every error code and focuses the one asked for", async () => {
    renderApp(
      "/help/error-codes/SPF-3004",
      stubSpendfold({ session: unlocked() })
    );
    const entry = await screen.findByRole("region", { name: "SPF-3004" });
    await waitFor(() => {
      expect(entry).toHaveFocus();
    });
    expect(entry).toHaveTextContent("The username or password is not correct.");
    expect(entry).toHaveTextContent(/Check Caps Lock/u);
    expect(
      screen.getAllByRole("region", { name: /^SPF-\d{4}$/u })
    ).toHaveLength(Object.values(ERROR_CODES).length);
  });

  it("lists the shortcuts once the app info arrives", () => {
    renderWithProviders(<ShortcutsPage />, stubSpendfold(), {
      cacheAppInfo: false,
    });
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("focuses no entry when no code is asked for", () => {
    const router = createMemoryRouter([
      { path: "*", element: <ErrorCodesPage /> },
    ]);
    renderWithProviders(<RouterProvider router={router} />);
    expect(screen.getByRole("region", { name: "SPF-3004" })).not.toHaveFocus();
  });

  it("shows the third-party notices on About", async () => {
    renderApp("/help/about", stubSpendfold({ session: unlocked() }));
    expect(
      await screen.findByRole("heading", { name: "Third-party notices" })
    ).toBeVisible();
    expect(await screen.findByText("react-markdown")).toBeVisible();
  });

  it("opens the help without an account from the lock screen", async () => {
    const user = userEvent.setup();
    renderApp("/lock", stubSpendfold({ session: { status: "locked" } }));
    await user.click(await screen.findByRole("link", { name: "Help center" }));
    expect(
      await screen.findByRole("heading", { name: "Help center", level: 1 })
    ).toBeVisible();
    expect(window.location.hash).toBe("#/guide");
    const topics = screen.getByRole("navigation", { name: "Help topics" });
    expect(
      within(topics).queryByRole("link", { name: "About Spendfold" })
    ).not.toBeInTheDocument();
    await user.click(
      within(topics).getByRole("link", {
        name: "Security and the recovery key",
      })
    );
    expect(window.location.hash).toBe("#/guide/security-and-recovery");
    await user.click(screen.getByRole("link", { name: "backup" }));
    expect(window.location.hash).toBe("#/guide/backup");
    await user.click(screen.getByRole("link", { name: "Back to Spendfold" }));
    expect(
      await screen.findByRole("heading", { name: "Sign in" })
    ).toBeVisible();
  });

  it("shows the article page's fallback without a topic", () => {
    const router = createMemoryRouter([
      { path: "*", element: <HelpArticlePage /> },
    ]);
    renderWithProviders(<RouterProvider router={router} />);
    expect(
      screen.getByText(
        "This help page does not exist. Choose a topic from the list."
      )
    ).toBeVisible();
  });

  it("shows articles in the UI language", async () => {
    const fake = stubSpendfold({ session: unlocked() });
    const { i18n } = renderApp("/help/getting-started", fake);
    await screen.findByRole("heading", { name: "Getting started", level: 1 });
    await act(async () => {
      await i18n.changeLanguage("es");
    });
    expect(
      await screen.findByRole("heading", { name: "Primeros pasos", level: 1 })
    ).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "Primer inicio" })
    ).toBeVisible();
  });
});
