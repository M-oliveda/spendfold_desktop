import {
  EllipsisIcon,
  FolderPlusIcon,
  ListIcon,
  PencilIcon,
  Trash2Icon,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";

import { DataTable } from "@/components/data/data-table.tsx";
import { ExportCsvButton } from "@/components/data/export-csv-button.tsx";
import {
  ListEmpty,
  ListError,
  ListLoading,
} from "@/components/data/list-states.tsx";
import { SearchField } from "@/components/data/search-field.tsx";
import { TablePagination } from "@/components/data/table-pagination.tsx";
import { Button } from "@/components/ui/button.tsx";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu.tsx";
import { useSessionUser } from "@/features/auth/hooks.ts";
import { useListParams } from "@/hooks/use-list-params.ts";
import { useNumberFormat } from "@/hooks/use-number-format.ts";
import { hasRole } from "@shared/roles.ts";

import { DeleteFamilyDialog, FamilyDialog } from "./family-dialogs.tsx";
import { useExportFamilies, useFamilies } from "./hooks.ts";
import { familyListQuerySchema } from "./zod.ts";

import type { IDataColumn } from "@/components/data/data-table.tsx";
import type { FamilyRow, FamilySort } from "@shared/schemas/family.ts";

/** Which dialog of the screen is open. */
type OpenDialog =
  | { readonly kind: "create" }
  | { readonly kind: "edit" | "delete"; readonly family: FamilyRow };

const NUMERIC_PARAMS = ["page", "pageSize"] as const;

function RowActions({
  family,
  canEdit,
  open,
}: {
  readonly family: FamilyRow;
  readonly canEdit: boolean;
  readonly open: (dialog: OpenDialog) => void;
}): React.JSX.Element {
  const { t } = useTranslation();
  const navigate = useNavigate();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("app:catalog.actions", { name: family.name })}
          />
        }
      >
        <EllipsisIcon aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          onClick={() => {
            void navigate(`/classes?familyId=${String(family.id)}`);
          }}
        >
          <ListIcon aria-hidden="true" />
          {t("app:families.viewClasses")}
        </DropdownMenuItem>
        {canEdit ? (
          <>
            <DropdownMenuItem
              onClick={() => {
                open({ kind: "edit", family });
              }}
            >
              <PencilIcon aria-hidden="true" />
              {t("app:catalog.edit")}
            </DropdownMenuItem>
            <DropdownMenuItem
              variant="destructive"
              onClick={() => {
                open({ kind: "delete", family });
              }}
            >
              <Trash2Icon aria-hidden="true" />
              {t("app:catalog.delete")}
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * Families (MASTERPLAN 4.6 `/families`): search, sort, usage counts, paging
 * and CSV for every role; create, edit and delete for editors and admins.
 */
export function FamiliesPage(): React.JSX.Element {
  const { t } = useTranslation();
  const user = useSessionUser();
  const canEdit = user !== undefined && hasRole(user.role, "EDITOR");
  const { query, update } = useListParams(
    familyListQuerySchema,
    NUMERIC_PARAMS
  );
  const families = useFamilies(query);
  const exporter = useExportFamilies();
  const formatNumber = useNumberFormat();
  const [dialog, setDialog] = useState<OpenDialog | undefined>();
  const close = (): void => {
    setDialog(undefined);
  };

  const columns = useMemo(
    (): IDataColumn<FamilyRow, FamilySort>[] => [
      {
        id: "name",
        header: t("app:catalog.name"),
        sortKey: "name",
        wrap: true,
        cell: (row) => <span className="font-medium">{row.name}</span>,
      },
      {
        id: "description",
        header: t("app:catalog.description"),
        wrap: true,
        cell: (row) => (
          <span className="line-clamp-2 text-muted-foreground">
            {row.description}
          </span>
        ),
      },
      {
        id: "classCount",
        header: t("app:catalog.classes"),
        sortKey: "classCount",
        numeric: true,
        cell: (row) => formatNumber(row.classCount),
      },
      {
        id: "expenseCount",
        header: t("app:catalog.expenses"),
        sortKey: "expenseCount",
        numeric: true,
        cell: (row) => formatNumber(row.expenseCount),
      },
      {
        id: "actions",
        header: t("app:catalog.actionsColumn"),
        hideHeader: true,
        numeric: true,
        cell: (row) => (
          <RowActions
            family={row}
            canEdit={canEdit}
            open={setDialog}
          />
        ),
      },
    ],
    [t, canEdit, formatNumber]
  );

  function list(): React.JSX.Element {
    if (families.isPending) {
      return <ListLoading label={t("app:families.loading")} />;
    }
    if (families.isError) {
      return (
        <ListError
          error={families.error}
          onRetry={() => {
            void families.refetch();
          }}
        />
      );
    }
    const page = families.data;
    if (page.total === 0) {
      return query.search === undefined ? (
        <ListEmpty
          title={t("app:families.empty.title")}
          description={t(
            canEdit
              ? "app:families.empty.description"
              : "app:families.empty.readOnly"
          )}
        />
      ) : (
        <ListEmpty
          title={t("app:table.noMatches.title")}
          description={t("app:table.noMatches.description")}
        />
      );
    }
    return (
      <div className="flex flex-col gap-4">
        <DataTable
          caption={t("app:families.caption")}
          columns={columns}
          rows={page.rows}
          getRowId={(row) => String(row.id)}
          sort={query.sort}
          direction={query.direction}
          onSortChange={(sort, direction) => {
            update({ sort, direction });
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
          {t("common:nav.families")}
        </h1>
        <div className="flex flex-wrap gap-2">
          <ExportCsvButton
            exporter={exporter}
            input={{
              search: query.search,
              sort: query.sort,
              direction: query.direction,
            }}
          />
          {canEdit ? (
            <Button
              onClick={() => {
                setDialog({ kind: "create" });
              }}
            >
              <FolderPlusIcon aria-hidden="true" />
              {t("app:families.create.action")}
            </Button>
          ) : null}
        </div>
      </div>
      <SearchField
        label={t("app:families.search")}
        value={query.search ?? ""}
        onSearch={(search) => {
          update({ search });
        }}
      />
      {list()}
      {dialog?.kind === "create" ? <FamilyDialog onClose={close} /> : null}
      {dialog?.kind === "edit" ? (
        <FamilyDialog
          family={dialog.family}
          onClose={close}
        />
      ) : null}
      {dialog?.kind === "delete" ? (
        <DeleteFamilyDialog
          family={dialog.family}
          onClose={close}
        />
      ) : null}
    </div>
  );
}
