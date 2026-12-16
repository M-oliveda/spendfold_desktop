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
import type { Params } from "react-router";

/**
 * What a route declares in its `handle` to appear in the breadcrumbs: a
 * screen of the navigation, or a function of the route's parameters that
 * gives a translation key (`undefined`: no step, such as an unknown help
 * topic).
 */
export interface IRouteHandle {
  readonly crumb: NavRouteId | ((params: Params) => string | undefined);
}

function isRouteHandle(handle: unknown): handle is IRouteHandle {
  if (typeof handle !== "object" || handle === null) {
    return false;
  }
  const crumb: unknown = Reflect.get(handle, "crumb");
  return typeof crumb === "string" || typeof crumb === "function";
}

/** The translation key of a route's step, if it has one. */
function crumbKey(handle: IRouteHandle, params: Params): string | undefined {
  return typeof handle.crumb === "function"
    ? handle.crumb(params)
    : `common:${navLabelKey(handle.crumb)}`;
}

/**
 * The trail of the current screen, from the `handle.crumb` of each matched
 * route (React Router `useMatches`). The last step is the current page.
 */
export function AppBreadcrumbs(): React.JSX.Element {
  const { t } = useTranslation();
  const crumbs = useMatches().flatMap((match) => {
    if (!isRouteHandle(match.handle)) {
      return [];
    }
    const key = crumbKey(match.handle, match.params);
    return key === undefined ? [] : [{ key, path: match.pathname }];
  });
  return (
    <Breadcrumb aria-label={t("app:shell.breadcrumb")}>
      <BreadcrumbList>
        {crumbs.map((crumb, index) => {
          const label = t(crumb.key);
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
