import { EllipsisIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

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
import { useFamilyOptions } from "@/features/families/hooks.ts";
import { useListParams } from "@/hooks/use-list-params.ts";
import { useNumberFormat } from "@/hooks/use-number-format.ts";
import { hasRole } from "@shared/roles.ts";

import { ClassDialog, DeleteClassDialog } from "./class-dialogs.tsx";
import { ALL_FAMILIES, FamilySelect } from "./family-select.tsx";
import { useClasses, useExportClasses } from "./hooks.ts";
import { classListQuerySchema } from "./zod.ts";

import type { IDataColumn } from "@/components/data/data-table.tsx";
import type { ClassRow, ClassSort } from "@shared/schemas/class.ts";

/** Which dialog of the screen is open. */
type OpenDialog =
  | { readonly kind: "create" }
  | { readonly kind: "edit" | "delete"; readonly klass: ClassRow };

const NUMERIC_PARAMS = ["page", "pageSize", "familyId"] as const;

function RowActions({
  klass,
  open,
}: {
  readonly klass: ClassRow;
  readonly open: (dialog: OpenDialog) => void;
}): React.JSX.Element {
  const { t } = useTranslation();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("app:catalog.actions", { name: klass.name })}
          />
        }
      >
        <EllipsisIcon aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          onClick={() => {
            open({ kind: "edit", klass });
          }}
        >
          <PencilIcon aria-hidden="true" />
          {t("app:catalog.edit")}
        </DropdownMenuItem>
        <DropdownMenuItem
          variant="destructive"
          onClick={() => {
            open({ kind: "delete", klass });
          }}
        >
          <Trash2Icon aria-hidden="true" />
          {t("app:catalog.delete")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * Classes (MASTERPLAN 4.6 `/classes`): search, a family filter, sort, usage
 * counts, paging and CSV for every role; create, edit, move and delete for
 * editors and admins.
 */
export function ClassesPage(): React.JSX.Element {
  const { t } = useTranslation();
  const user = useSessionUser();
  const canEdit = user !== undefined && hasRole(user.role, "EDITOR");
  const { query, update } = useListParams(classListQuerySchema, NUMERIC_PARAMS);
  const classes = useClasses(query);
  const families = useFamilyOptions();
  const exporter = useExportClasses();
  const formatNumber = useNumberFormat();
  const [dialog, setDialog] = useState<OpenDialog | undefined>();
  const close = (): void => {
    setDialog(undefined);
  };
  const familyList = families.data ?? [];
  const noFamilies = families.isSuccess && familyList.length === 0;

  const columns = useMemo((): IDataColumn<ClassRow, ClassSort>[] => {
    const shown: IDataColumn<ClassRow, ClassSort>[] = [
      {
        id: "name",
        header: t("app:catalog.name"),
        sortKey: "name",
        wrap: true,
        cell: (row) => <span className="font-medium">{row.name}</span>,
      },
      {
        id: "family",
        header: t("app:catalog.family"),
        sortKey: "family",
        wrap: true,
        cell: (row) => row.familyName,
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
        id: "expenseCount",
        header: t("app:catalog.expenses"),
        sortKey: "expenseCount",
        numeric: true,
        cell: (row) => formatNumber(row.expenseCount),
      },
    ];
    if (canEdit) {
      shown.push({
        id: "actions",
        header: t("app:catalog.actionsColumn"),
        hideHeader: true,
        numeric: true,
        cell: (row) => (
          <RowActions
            klass={row}
            open={setDialog}
          />
        ),
      });
    }
    return shown;
  }, [t, canEdit, formatNumber]);

  function emptyState(): React.JSX.Element {
    if (noFamilies) {
      return (
        <ListEmpty
          title={t("app:classes.noFamilies.title")}
          description={t("app:classes.noFamilies.description")}
          action={
            <Button
              variant="outline"
              nativeButton={false}
              render={<Link to="/families" />}
            >
              {t("common:nav.families")}
            </Button>
          }
        />
      );
    }
    return query.search === undefined && query.familyId === undefined ? (
      <ListEmpty
        title={t("app:classes.empty.title")}
        description={t(
          canEdit
            ? "app:classes.empty.description"
            : "app:classes.empty.readOnly"
        )}
      />
    ) : (
      <ListEmpty
        title={t("app:table.noMatches.title")}
        description={t("app:table.noMatches.description")}
      />
    );
  }

  function list(): React.JSX.Element {
    if (classes.isPending) {
      return <ListLoading label={t("app:classes.loading")} />;
    }
    if (classes.isError) {
      return (
        <ListError
          error={classes.error}
          onRetry={() => {
            void classes.refetch();
          }}
        />
      );
    }
    const page = classes.data;
    if (page.total === 0) {
      return emptyState();
    }
    return (
      <div className="flex flex-col gap-4">
        <DataTable
          caption={t("app:classes.caption")}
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
          {t("common:nav.classes")}
        </h1>
        <div className="flex flex-wrap gap-2">
          <ExportCsvButton
            exporter={exporter}
            input={{
              search: query.search,
              familyId: query.familyId,
              sort: query.sort,
              direction: query.direction,
            }}
          />
          {canEdit ? (
            <Button
              disabled={!families.isSuccess || noFamilies}
              onClick={() => {
                setDialog({ kind: "create" });
              }}
            >
              <PlusIcon aria-hidden="true" />
              {t("app:classes.create.action")}
            </Button>
          ) : null}
        </div>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <SearchField
          label={t("app:classes.search")}
          value={query.search ?? ""}
          onSearch={(search) => {
            update({ search });
          }}
        />
        <div className="w-full max-w-xs">
          <FamilySelect
            label={t("app:classes.filterLabel")}
            families={familyList}
            value={query.familyId ?? ALL_FAMILIES}
            allowAll
            onChange={(familyId) => {
              update({
                familyId: familyId === ALL_FAMILIES ? undefined : familyId,
              });
            }}
          />
        </div>
      </div>
      {list()}
      {dialog?.kind === "create" ? (
        <ClassDialog
          families={familyList}
          defaultFamilyId={query.familyId}
          onClose={close}
        />
      ) : null}
      {dialog?.kind === "edit" ? (
        <ClassDialog
          klass={dialog.klass}
          families={familyList}
          onClose={close}
        />
      ) : null}
      {dialog?.kind === "delete" ? (
        <DeleteClassDialog
          klass={dialog.klass}
          onClose={close}
        />
      ) : null}
    </div>
  );
}
