import { useTranslation } from "react-i18next";

import { useAppInfo } from "@/app/use-app-info.ts";
import { Kbd } from "@/components/ui/kbd.tsx";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table.tsx";
import {
  SHORTCUT_GROUPS,
  SHORTCUTS,
  shortcutLabel,
} from "@shared/shortcuts.ts";

import { HelpPage } from "./help-pages.tsx";

/**
 * `/help/keyboard-shortcuts`: the menu's shortcuts for this OS, built from
 * `src/shared/shortcuts.ts`, the list the native menu uses, so the page
 * can never disagree with the menu.
 */
export function ShortcutsPage(): React.JSX.Element {
  const { t } = useTranslation();
  const { data: info } = useAppInfo();
  return (
    <HelpPage title={t("help:topics.keyboard-shortcuts.title")}>
      <p className="text-sm">{t("help:shortcuts.intro")}</p>
      {info === undefined
        ? null
        : SHORTCUT_GROUPS.map((group) => {
            const menu = t(`help:shortcuts.groups.${group}`);
            return (
              <section
                key={group}
                aria-labelledby={`shortcuts-${group}`}
                className="flex flex-col gap-2"
              >
                <h2
                  id={`shortcuts-${group}`}
                  className="font-heading text-lg font-medium tracking-tight"
                >
                  {menu}
                </h2>
                <Table>
                  <TableCaption className="sr-only">
                    {t("help:shortcuts.caption", { menu })}
                  </TableCaption>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("help:shortcuts.command")}</TableHead>
                      <TableHead className="w-32">
                        {t("help:shortcuts.keys")}
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {SHORTCUTS.filter((item) => item.group === group).map(
                      (item) => (
                        <TableRow key={item.id}>
                          <TableCell>
                            {t(item.label).replace(/…$/u, "")}
                          </TableCell>
                          <TableCell>
                            <Kbd>{shortcutLabel(item.id, info.platform)}</Kbd>
                          </TableCell>
                        </TableRow>
                      )
                    )}
                  </TableBody>
                </Table>
              </section>
            );
          })}
    </HelpPage>
  );
}
