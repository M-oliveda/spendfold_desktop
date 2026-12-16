import { useMemo } from "react";
import { useTranslation } from "react-i18next";

import { DataTable } from "@/components/data/data-table.tsx";
import { ExportCsvButton } from "@/components/data/export-csv-button.tsx";
import {
  ListEmpty,
  ListError,
  ListLoading,
} from "@/components/data/list-states.tsx";
import { PeriodField } from "@/components/data/period-field.tsx";
import { TablePagination } from "@/components/data/table-pagination.tsx";
import { ChoiceSelect } from "@/components/form/choice-select.tsx";
import { useUsers } from "@/features/users/hooks.ts";
import { useListParams } from "@/hooks/use-list-params.ts";
import { useRegional } from "@/hooks/use-regional.ts";
import { resolvePeriod } from "@/lib/period.ts";
import { AUDIT_ACTIONS, AUDIT_ENTITY_VALUES } from "@shared/audit.ts";
import { formatDateTime, toLocalIsoDate } from "@shared/dates.ts";

import { useAuditEvents, useExportAudit } from "./hooks.ts";
import { AUDIT_NUMERIC_PARAMS, auditUrlSchema, toAuditQuery } from "./zod.ts";

import type { IDataColumn } from "@/components/data/data-table.tsx";
import type { AuditRow } from "@shared/schemas/audit.ts";

/** The value of the filters' "all" choice. */
const ALL = "all";

/** The one sortable column: time. */
type AuditSort = "at";

/**
 * The audit log (F5, MASTERPLAN 4.6 `/audit`; owner decision, Phase 9):
 * who created, changed, deleted, signed in, exported or imported what, for
 * admins, filtered by period, account, action and entity, newest first.
 * The filters live in the address.
 */
export function AuditPage(): React.JSX.Element {
  const { t } = useTranslation();
  const { locale } = useRegional();
  const { query, update } = useListParams(auditUrlSchema, AUDIT_NUMERIC_PARAMS);
  const today = toLocalIsoDate(new Date());
  const listQuery = useMemo(() => toAuditQuery(query, today), [query, today]);
  const events = useAuditEvents(listQuery);
  const users = useUsers();
  const exporter = useExportAudit();

  const columns = useMemo(
    (): IDataColumn<AuditRow, AuditSort>[] => [
      {
        id: "at",
        header: t("app:audit.columns.time"),
        sortKey: "at",
        cell: (row) => formatDateTime(row.at, locale),
      },
      {
        id: "user",
        header: t("app:audit.columns.user"),
        cell: (row) => row.userName ?? t("app:audit.app"),
      },
      {
        id: "action",
        header: t("app:audit.columns.action"),
        cell: (row) => t(`common:auditAction.${row.action}`),
      },
      {
        id: "entity",
        header: t("app:audit.columns.entity"),
        cell: (row) => t(`common:auditEntity.${row.entity}`),
      },
      {
        id: "entityId",
        header: t("app:audit.columns.entityId"),
        numeric: true,
        cell: (row) => (row.entityId === null ? "" : String(row.entityId)),
      },
    ],
    [t, locale]
  );

  function content(): React.JSX.Element {
    if (events.error !== null) {
      return (
        <ListError
          error={events.error}
          onRetry={() => {
            void events.refetch();
          }}
        />
      );
    }
    if (events.data === undefined) {
      return <ListLoading label={t("app:audit.loading")} />;
    }
    const page = events.data;
    if (page.total === 0) {
      return (
        <ListEmpty
          title={t("app:audit.empty.title")}
          description={t("app:audit.empty.description")}
        />
      );
    }
    return (
      <div className="flex flex-col gap-3">
        <DataTable
          caption={t("app:audit.caption")}
          columns={columns}
          rows={page.rows}
          getRowId={(row) => String(row.id)}
          sort="at"
          direction={query.direction}
          onSortChange={(_sort, direction) => {
            update({ direction });
          }}
        />
        <TablePagination
          page={page.page}
          pageSize={page.pageSize}
          total={page.total}
          onPageChange={(next) => {
            update({ page: next });
          }}
          onPageSizeChange={(pageSize) => {
            update({ pageSize });
          }}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-heading text-xl font-semibold">
          {t("common:nav.audit")}
        </h1>
        <ExportCsvButton
          exporter={exporter}
          input={listQuery}
        />
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <PeriodField
          query={query}
          range={resolvePeriod(query, today)}
          onChange={update}
        />
        <div className="w-full sm:w-48">
          <ChoiceSelect
            label={t("app:audit.filters.user")}
            items={[
              { value: ALL, label: t("app:audit.filters.allUsers") },
              ...(users.data ?? []).map((user) => ({
                value: String(user.id),
                label: user.displayName,
              })),
            ]}
            value={query.userId === undefined ? ALL : String(query.userId)}
            onChange={(value) => {
              update({ userId: value === ALL ? undefined : Number(value) });
            }}
          />
        </div>
        <div className="w-full sm:w-44">
          <ChoiceSelect
            label={t("app:audit.filters.action")}
            items={[
              { value: ALL, label: t("app:audit.filters.allActions") },
              ...AUDIT_ACTIONS.map((action) => ({
                value: action,
                label: t(`common:auditAction.${action}`),
              })),
            ]}
            value={query.action ?? ALL}
            onChange={(value) => {
              update({ action: value === ALL ? undefined : value });
            }}
          />
        </div>
        <div className="w-full sm:w-48">
          <ChoiceSelect
            label={t("app:audit.filters.entity")}
            items={[
              { value: ALL, label: t("app:audit.filters.allEntities") },
              ...AUDIT_ENTITY_VALUES.map((entity) => ({
                value: entity,
                label: t(`common:auditEntity.${entity}`),
              })),
            ]}
            value={query.entity ?? ALL}
            onChange={(value) => {
              update({ entity: value === ALL ? undefined : value });
            }}
          />
        </div>
      </div>
      {content()}
    </div>
  );
}
