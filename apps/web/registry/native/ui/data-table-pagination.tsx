// The pages of a Data Table: which rows show, and how many at a time.
import * as React from "react"
import {
  ChevronLeftIcon,
  ChevronRightIcon,
} from "@fabricator-ui/icons-react-native"
import { type RowData } from "@tanstack/react-table"
import { cn } from "cn"
import { View } from "react-native"

import { getDataTableRows } from "@/registry/fabricator/shared/hooks/use-data-table"
import { getPageRowRange } from "@/registry/fabricator/shared/lib/data-table-model"
import { ControlSheet } from "@/registry/native/lib/control-sheet"
import { Button } from "@/registry/native/ui/button"
import {
  type DataTableTable,
  formatCount,
  getLabels,
  useDataTablePart,
} from "@/registry/native/ui/data-table-context"
import { Text } from "@/registry/native/ui/text"

function DataTablePagination<TData extends RowData>({
  table: ownTable,
  pageSizes = [10, 25, 50, 100],
  className,
  ...props
}: React.ComponentProps<typeof View> & {
  table?: DataTableTable<TData>
  pageSizes?: number[]
}) {
  const table = useDataTablePart("DataTablePagination", ownTable)
  const labels = getLabels(table)
  const [isOpen, setOpen] = React.useState(false)
  const { pageSize } = table.state.pagination
  // With groups, folded ones take no room on a page.
  const { pageIndex, pageCount, rowCount } = getDataTableRows(table)
  const range = getPageRowRange(pageIndex, pageSize, rowCount)
  const size = formatCount(table, pageSize)
  return (
    <View
      data-slot="data-table-pagination"
      className={cn(
        "cn-data-table-pagination flex-row items-center justify-between",
        className
      )}
      {...props}
    >
      <Button
        data-slot="data-table-pagination-size"
        size="sm"
        variant="ghost"
        accessibilityLabel={labels.rowsPerPage}
        accessibilityValue={{ text: size }}
        accessibilityHint={labels.pageSizeHint}
        onPress={() => setOpen(true)}
      >
        {labels.pageSize(size)}
      </Button>
      <View
        accessibilityLabel={labels.pagination}
        className="cn-data-table-pagination-pages flex-row items-center"
      >
        <Text className="cn-data-table-pagination-range">
          {labels.pageRange(
            formatCount(table, range.start),
            formatCount(table, range.end),
            formatCount(table, rowCount)
          )}
        </Text>
        <Button
          variant="ghost"
          size="icon-sm"
          accessibilityLabel={labels.previousPage}
          disabled={pageIndex <= 0}
          onPress={() => table.setPageIndex(pageIndex - 1)}
        >
          <ChevronLeftIcon />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          accessibilityLabel={labels.nextPage}
          disabled={pageCount !== -1 && pageIndex >= pageCount - 1}
          onPress={() => table.setPageIndex(pageIndex + 1)}
        >
          <ChevronRightIcon />
        </Button>
      </View>
      <ControlSheet
        open={isOpen}
        onOpenChange={setOpen}
        label={labels.rowsPerPage}
        groups={[
          {
            id: "sizes",
            items: pageSizes.map((option) => ({
              type: "check",
              id: String(option),
              label: formatCount(table, option),
              isChecked: option === pageSize,
              onSelect: () => table.setPageSize(option),
            })),
          },
        ]}
      />
    </View>
  )
}

export { DataTablePagination }
