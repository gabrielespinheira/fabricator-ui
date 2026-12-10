import * as React from "react"

import {
  FluidHoverHighlight,
  useFluidHover,
} from "@/registry/bases/__base__/lib/fluid-hover"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/registry/bases/__base__/ui/table"

import { Counted, mountFixture } from "./mount"

const rows = Array.from({ length: 2000 }, (_, index) => index)

// The children are made once, so only the container's own renders show.
const items = rows.map((row) => (
  <button key={row} type="button" data-slot="row">
    Row {row}
  </button>
))

function List() {
  const fluid = useFluidHover<HTMLDivElement>({ items: "[data-slot=row]" })
  return (
    <div id="list" ref={fluid.attach} {...fluid.props}>
      <FluidHoverHighlight hover={fluid.hover} />
      <Counted>{items}</Counted>
    </div>
  )
}

const tableRows = rows.map((row) => (
  <TableRow key={row}>
    <TableCell>Row {row}</TableCell>
    <TableCell>Open</TableCell>
    <TableCell>{row * 3}</TableCell>
  </TableRow>
))

// React Aria's header holds its columns directly and names a row header.
const isAria = window.__perf.base === "aria"
const rowHeader = isAria ? { isRowHeader: true } : {}
const columns = (
  <>
    <TableHead {...rowHeader}>Name</TableHead>
    <TableHead>State</TableHead>
    <TableHead>Count</TableHead>
  </>
)

function Strip() {
  const fluid = useFluidHover<HTMLDivElement>({
    items: "[data-slot=row]",
    selected: "[data-slot=row][aria-pressed=true]",
    axis: "x",
  })
  return (
    <div data-strip="" ref={fluid.attach} {...fluid.props}>
      <FluidHoverHighlight hover={fluid.hover} />
      <button type="button" data-slot="row" aria-pressed="true">
        One
      </button>
      <button type="button" data-slot="row">
        Two
      </button>
      <button type="button" data-slot="row">
        Three
      </button>
    </div>
  )
}

const strips = Array.from({ length: 300 }, (_, index) => index)

mountFixture({
  // A page of small strips: tab lists, toggle groups, menus.
  strips: () => (
    <div id="strips">
      {strips.map((strip) => (
        <Strip key={strip} />
      ))}
    </div>
  ),
  list: () => <List />,
  table: () => (
    <Table id="table" aria-label="Rows">
      <TableHeader>
        {isAria ? columns : <TableRow>{columns}</TableRow>}
      </TableHeader>
      <TableBody>{tableRows}</TableBody>
    </Table>
  ),
})
