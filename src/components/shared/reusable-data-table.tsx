"use client";

import * as React from "react";
import { Frame, FramePanel } from "@/components/reui/frame";
import { DataTablePaginationControls } from "@/components/ui/data-table-pagination";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export type ReusableDataTableColumn<TData> = {
  id: string;
  header: React.ReactNode;
  cell: (row: TData, index: number) => React.ReactNode;
  headerClassName?: string;
  className?: string;
};

export type ReusableDataTableProps<TData> = {
  data: readonly TData[];
  columns: readonly ReusableDataTableColumn<TData>[];
  getRowId: (row: TData) => React.Key;
  emptyState: React.ReactNode;
  ariaLabel?: string;
  errorState?: React.ReactNode;
  isLoading?: boolean;
  loadingRowCount?: number;
  pageSizeOptions?: number[];
  initialPageSize?: number;
  resetKey?: string | number;
  showRowNumbers?: boolean;
};

export function ReusableDataTable<TData>({
  data,
  columns,
  getRowId,
  emptyState,
  ariaLabel = "Data table",
  errorState,
  isLoading = false,
  loadingRowCount = 5,
  pageSizeOptions = [10, 20, 50],
  initialPageSize = 10,
  resetKey,
  showRowNumbers = true,
}: ReusableDataTableProps<TData>) {
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(initialPageSize);

  React.useEffect(() => {
    setPage(1);
  }, [resetKey]);

  const totalPages = Math.max(1, Math.ceil(data.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pageStartIndex = (currentPage - 1) * pageSize;
  const pageRows = data.slice(pageStartIndex, pageStartIndex + pageSize);

  if (errorState != null) return <>{errorState}</>;
  if (!isLoading && data.length === 0) return <>{emptyState}</>;

  return (
    <Frame spacing="xs">
      <FramePanel className="p-0!">
        {isLoading ? (
          <TableSkeleton
            ariaLabel={ariaLabel}
            columns={columns}
            loadingRowCount={loadingRowCount}
            showRowNumbers={showRowNumbers}
          />
        ) : (
          <>
            <Table aria-label={ariaLabel} className="min-w-[720px]">
              <TableHeader>
                <TableRow>
                  {showRowNumbers ? (
                    <TableHead className="w-12">#</TableHead>
                  ) : null}
                  {columns.map((column) => (
                    <TableHead
                      key={column.id}
                      className={column.headerClassName}
                    >
                      {column.header}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {pageRows.map((row, index) => (
                  <TableRow key={getRowId(row)}>
                    {showRowNumbers ? (
                      <TableCell className="tabular-nums text-muted-foreground">
                        {pageStartIndex + index + 1}
                      </TableCell>
                    ) : null}
                    {columns.map((column) => (
                      <TableCell key={column.id} className={column.className}>
                        {column.cell(row, pageStartIndex + index)}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <DataTablePaginationControls
              currentPage={currentPage}
              totalPages={totalPages}
              pageSize={pageSize}
              pageSizeOptions={pageSizeOptions}
              startItem={pageStartIndex + 1}
              endItem={Math.min(pageStartIndex + pageSize, data.length)}
              totalCount={data.length}
              showPageSizeSelector
              showTotalCount
              onPageChange={setPage}
              onPageSizeChange={(nextPageSize) => {
                setPageSize(nextPageSize);
                setPage(1);
              }}
            />
          </>
        )}
      </FramePanel>
    </Frame>
  );
}

function TableSkeleton<TData>({
  ariaLabel,
  columns,
  loadingRowCount,
  showRowNumbers,
}: {
  ariaLabel: string;
  columns: readonly ReusableDataTableColumn<TData>[];
  loadingRowCount: number;
  showRowNumbers: boolean;
}) {
  return (
    <div role="status" aria-label={`Loading ${ariaLabel}`}>
      <Table aria-busy="true" className="min-w-[720px]">
        <TableHeader>
          <TableRow>
            {showRowNumbers ? <TableHead className="w-12">#</TableHead> : null}
            {columns.map((column) => (
              <TableHead key={column.id} className={column.headerClassName}>
                {column.header}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {Array.from({ length: loadingRowCount }, (_, index) => (
            <TableRow key={index}>
              {showRowNumbers ? (
                <TableCell><Skeleton className="h-4 w-4" /></TableCell>
              ) : null}
              {columns.map((column) => (
                <TableCell key={column.id}>
                  <Skeleton className="h-4 w-24" />
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
