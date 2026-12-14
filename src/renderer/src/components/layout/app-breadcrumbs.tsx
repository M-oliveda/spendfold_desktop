import { Fragment } from "react";
import { useTranslation } from "react-i18next";
import { Link, useMatches } from "react-router";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb.tsx";
import { navLabelKey } from "@shared/navigation.ts";

import type { NavRouteId } from "@shared/navigation.ts";

/** What a route declares in its `handle` to appear in the breadcrumbs. */
export interface IRouteHandle {
  readonly crumb: NavRouteId;
}

function isRouteHandle(handle: unknown): handle is IRouteHandle {
  return (
    typeof handle === "object" &&
    handle !== null &&
    typeof Reflect.get(handle, "crumb") === "string"
  );
}

/**
 * The trail of the current screen, from the `handle.crumb` of each matched
 * route (React Router `useMatches`). The last step is the current page.
 */
export function AppBreadcrumbs(): React.JSX.Element {
  const { t } = useTranslation();
  const crumbs = useMatches().flatMap((match) =>
    isRouteHandle(match.handle)
      ? [{ id: match.handle.crumb, path: match.pathname }]
      : []
  );
  return (
    <Breadcrumb aria-label={t("app:shell.breadcrumb")}>
      <BreadcrumbList>
        {crumbs.map((crumb, index) => {
          const label = t(`common:${navLabelKey(crumb.id)}`);
          const last = index === crumbs.length - 1;
          return (
            <Fragment key={crumb.path}>
              {index > 0 ? <BreadcrumbSeparator /> : null}
              <BreadcrumbItem>
                {last ? (
                  <BreadcrumbPage>{label}</BreadcrumbPage>
                ) : (
                  <BreadcrumbLink render={<Link to={crumb.path} />}>
                    {label}
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
            </Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
