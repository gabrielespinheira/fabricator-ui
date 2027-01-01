// How a Data Table draws a row's tint and holds its pinned columns: a head, a
// cell and a total are all one frame at their column's width.
import * as React from "react"
import { type RowData } from "@tanstack/react-table"
import { cn } from "cn"
import { Animated, View } from "react-native"
import { useCSSVariable } from "uniwind"

import { parseNumber } from "@/registry/native/lib/motion-tokens"
import {
  type DataTableColumn,
  getColumnAlign,
  getPinEdge,
  useDataTableLayout,
  useDataTableLine,
  useDataTableView,
} from "@/registry/native/ui/data-table-context"

type DataTableTint = "open" | "selected" | "pressed" | "striped" | false

/** The wash of the row around a cell; a pinned one draws it over its own surface. */
const DataTableTintContext = React.createContext<DataTableTint>(false)

function DataTableTintLayer({ tint }: { tint: DataTableTint }) {
  if (!tint) return null
  return (
    <View
      pointerEvents="none"
      data-tint={tint}
      className="cn-data-table-tint absolute inset-0"
    />
  )
}

/**
 * A head, a cell or a total at its column's width. A pinned one rides the
 * scroll offset so it holds its edge, over its own surface and the row's
 * tint, with a hairline that shows once rows pass under it.
 */
function DataTableCellFrame<TData extends RowData>({
  column,
  className,
  children,
  ...props
}: React.ComponentProps<typeof View> & { column: DataTableColumn<TData> }) {
  const { widths, pins } = useDataTableLayout("A cell")
  const { variant, view } = useDataTableView("DataTableContent")
  const tint = React.use(DataTableTintContext)
  const width = widths[column.id] ?? column.getSize()
  const pin = column.getIsPinned()
  const kind = column.columnDef.meta?.kind
  const align = getColumnAlign(column)
  const shared = {
    "data-grid": view.lines === "grid",
    "data-kind": kind,
    "data-align": align,
  }
  const classes = cn(
    "justify-center",
    align === "end" && "items-end",
    align === "center" && "items-center",
    className
  )
  if (!pin)
    return (
      <View {...shared} style={{ width }} className={classes} {...props}>
        {children}
      </View>
    )
  const edge = getPinEdge(column)
  return (
    <Animated.View
      {...shared}
      data-pinned
      data-variant={variant}
      style={{
        width,
        zIndex: 2,
        transform: [{ translateX: pin === "start" ? pins.start : pins.end }],
      }}
      className={cn("cn-data-table-pinned", classes)}
      {...props}
    >
      <DataTableTintLayer tint={tint} />
      {children}
      {edge ? (
        <Animated.View
          pointerEvents="none"
          data-pin-edge={edge}
          className="cn-data-table-pin-edge"
          style={{ opacity: edge === "start" ? pins.startEdge : pins.endEdge }}
        />
      ) : null}
    </Animated.View>
  )
}

/**
 * One line of the table: a cell for each column it draws, and the exact room
 * of the ones out of view.
 */
function DataTableLine<TData extends RowData>({
  children,
}: {
  children: (column: DataTableColumn<TData>) => React.ReactNode
}) {
  const { widths } = useDataTableLayout("A row")
  const { columns, tracks } = useDataTableLine<TData>("A row")
  return tracks.map((track) => {
    // The columns share the width left over, so there's no empty one.
    if (track.kind === "filler") return null
    if (track.kind === "gap")
      return (
        <DataTableGap
          key={`gap-${track.from}`}
          width={getColumnsWidth(columns, widths, track.from, track.span)}
        />
      )
    const column = columns[track.index]
    return column ? (
      <React.Fragment key={column.id}>{children(column)}</React.Fragment>
    ) : null
  })
}

/** The room of columns that aren't drawn. */
function DataTableGap({ width }: { width: number }) {
  return <View aria-hidden data-slot="data-table-gap" style={{ width }} />
}

/** How wide some columns are together. */
function getColumnsWidth<TData extends RowData>(
  columns: readonly DataTableColumn<TData>[],
  widths: Readonly<Record<string, number>>,
  from: number,
  span: number
) {
  return columns
    .slice(from, from + span)
    .reduce((sum, column) => sum + (widths[column.id] ?? column.getSize()), 0)
}

/** Across every column, in view however far the table scrolls sideways. */
function DataTableSpanFrame({
  style,
  ...props
}: React.ComponentProps<typeof Animated.View>) {
  const { pins, viewportWidth } = useDataTableLayout("A row's span")
  return (
    <Animated.View
      style={[
        {
          width: viewportWidth || undefined,
          transform: [{ translateX: pins.start }],
        },
        style,
      ]}
      {...props}
    />
  )
}

function useDataTableIconSizes() {
  const [icon16, icon14] = useCSSVariable([
    "--density-icon-16",
    "--density-icon-14",
  ])
  return { icon: parseNumber(icon16, 16), small: parseNumber(icon14, 14) }
}

export {
  DataTableCellFrame,
  DataTableGap,
  DataTableLine,
  DataTableSpanFrame,
  DataTableTintContext,
  DataTableTintLayer,
  getColumnsWidth,
  useDataTableIconSizes,
  type DataTableTint,
}
