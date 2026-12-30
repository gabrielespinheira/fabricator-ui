"use client"

// The pages under a paginated Data Table.
import * as React from "react"
import { type RowData } from "@tanstack/react-table"
import { cn } from "cn"

import { getDataTableRows } from "@/registry/bases/__base__/hooks/use-data-table"
import {
  getPageRange,
  getPageRowRange,
} from "@/registry/bases/__base__/lib/data-table-model"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  type DataTableTable,
  formatCount,
  getLabels,
  useDataTablePart,
} from "@/registry/bases/__base__/ui/data-table-context"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/registry/bases/__base__/ui/select"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

/** Rows per page, the range in view and page buttons, for paginated tables. */
function DataTablePagination<TData extends RowData>({
  table: ownTable,
  pageSizes = [10, 25, 50, 100],
  className,
  ...props
}: React.ComponentProps<"div"> & {
  table?: DataTableTable<TData>
  pageSizes?: number[]
}) {
  const table = useDataTablePart("DataTablePagination", ownTable)
  const labels = getLabels(table)
  const id = React.useId()
  const { pageSize } = table.state.pagination
  // With groups, folded ones take no room on a page.
  const { pageIndex, pageCount, rowCount } = getDataTableRows(table)
  const hasPrevious = pageIndex > 0
  const hasNext = pageCount === -1 || pageIndex < pageCount - 1
  const range = getPageRowRange(pageIndex, pageSize, rowCount)
  const sizes = pageSizes.map((value) => ({ value, label: String(value) }))

  return (
    <div
      data-slot="data-table-pagination"
      className={cn(
        "cn-data-table-pagination flex flex-wrap items-center justify-between",
        className
      )}
      {...props}
    >
      <div className="cn-data-table-pagination-size flex items-center">
        <span id={`${id}-size`}>{labels.rowsPerPage}</span>
        <Select
          items={sizes}
          value={pageSize}
          onValueChange={(value) => table.setPageSize(Number(value))}
        >
          <SelectTrigger size="sm" aria-labelledby={`${id}-size`}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {sizes.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <p aria-live="polite" className="cn-data-table-pagination-range">
        {labels.pageRange(
          formatCount(table, range.start),
          formatCount(table, range.end),
          formatCount(table, rowCount)
        )}
      </p>
      <nav
        aria-label={labels.pagination}
        className="cn-data-table-pagination-pages flex items-center"
      >
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={labels.firstPage}
          disabled={!hasPrevious}
          onClick={() => table.setPageIndex(0)}
        >
          <IconPlaceholder
            lucide="ChevronsLeftIcon"
            tabler="IconChevronsLeft"
            hugeicons="ArrowLeftDoubleIcon"
            phosphor="CaretDoubleLeftIcon"
            remixicon="RiSkipLeftLine"
          />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={labels.previousPage}
          disabled={!hasPrevious}
          onClick={() => table.setPageIndex(pageIndex - 1)}
        >
          <IconPlaceholder
            lucide="ChevronLeftIcon"
            tabler="IconChevronLeft"
            hugeicons="ArrowLeft01Icon"
            phosphor="CaretLeftIcon"
            remixicon="RiArrowLeftSLine"
          />
        </Button>
        {getPageRange(pageIndex, pageCount).map((item) =>
          typeof item === "number" ? (
            <Button
              key={item}
              variant={item === pageIndex ? "secondary" : "ghost"}
              size="icon-sm"
              aria-label={labels.page(formatCount(table, item + 1))}
              aria-current={item === pageIndex ? "page" : undefined}
              onClick={() => table.setPageIndex(item)}
              className="cn-data-table-page"
            >
              {formatCount(table, item + 1)}
            </Button>
          ) : (
            <span
              key={item}
              aria-hidden
              className="cn-data-table-pagination-ellipsis"
            >
              …
            </span>
          )
        )}
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={labels.nextPage}
          disabled={!hasNext}
          onClick={() => table.setPageIndex(pageIndex + 1)}
        >
          <IconPlaceholder
            lucide="ChevronRightIcon"
            tabler="IconChevronRight"
            hugeicons="ArrowRight01Icon"
            phosphor="CaretRightIcon"
            remixicon="RiArrowRightSLine"
          />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={labels.lastPage}
          disabled={!hasNext}
          onClick={() => table.setPageIndex(pageCount - 1)}
        >
          <IconPlaceholder
            lucide="ChevronsRightIcon"
            tabler="IconChevronsRight"
            hugeicons="ArrowRightDoubleIcon"
            phosphor="CaretDoubleRightIcon"
            remixicon="RiSkipRightLine"
          />
        </Button>
      </nav>
    </div>
  )
}

export { DataTablePagination }
