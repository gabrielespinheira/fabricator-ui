"use client"

import { ArmchairIcon } from "@fabricator-ui/icons"

import {
  Canvas,
  type CanvasNodeRecord,
  type CanvasRule,
  defineCanvasKit,
  defineCanvasNode,
  defineCanvasTool,
  useCanvasController,
  useCanvasValue,
} from "@/styles/base-fabricator/ui/canvas"
import { exportKit } from "@/styles/base-fabricator/ui/canvas-export"
import { CanvasInspector } from "@/styles/base-fabricator/ui/canvas-inspector"

type TableData = { name: string; shape: "round" | "long"; seats: number }

const CHAIR = 10
const REACH = 26 // from a table's edge to the far side of its chairs
const DEPTH = 72 // of a long table

function circle(x: number, y: number, radius: number) {
  const arc = `A${radius} ${radius} 0 1 1`
  return `M${x - radius} ${y}${arc} ${x + radius} ${y}${arc} ${x - radius} ${y}Z`
}

/** How big a table is with its chairs around it, and what to draw. */
function getTable({ shape, seats }: TableData) {
  if (shape === "round") {
    const radius = Math.max(44, seats * 5)
    const middle = radius + REACH
    const chairs = Array.from({ length: seats }, (_, index) => {
      const angle = (index / seats) * 2 * Math.PI - Math.PI / 2
      const away = middle - CHAIR
      return circle(
        middle + Math.cos(angle) * away,
        middle + Math.sin(angle) * away,
        CHAIR
      )
    })
    return {
      size: { width: middle * 2, height: middle * 2 },
      path: circle(middle, middle, radius) + chairs.join(""),
    }
  }
  const across = Math.ceil(seats / 2)
  const width = Math.max(112, across * 32)
  const chairs = Array.from({ length: seats }, (_, index) => {
    const isBelow = index >= across
    const inRow = isBelow ? seats - across : across
    const step = width / inRow
    return circle(
      step * ((isBelow ? index - across : index) + 0.5),
      isBelow ? DEPTH + REACH * 2 - CHAIR : CHAIR,
      CHAIR
    )
  })
  return {
    size: { width, height: DEPTH + REACH * 2 },
    path: `M0 ${REACH}H${width}V${REACH + DEPTH}H0Z${chairs.join("")}`,
  }
}

function isTable(node: CanvasNodeRecord): node is CanvasNodeRecord<TableData> {
  return node.type === "table"
}

const ROUND: TableData = { name: "Table", shape: "round", seats: 6 }

// No component: a kind with an outline is drawn from it, on the web, on React
// Native and in an exported picture.
const table = defineCanvasNode<TableData>({
  type: "table",
  label: "Table",
  icon: <ArmchairIcon />,
  data: ROUND,
  color: "teal",
  isColorable: true,
  anchors: "none",
  size: (data) => getTable(data).size,
  outline: (_, data) => ({ path: getTable(data).path }),
  text: "name",
  getDescription: ({ seats }) => `${seats} seats`,
  validate: ({ seats }) => seats > 1 || "One guest would sit alone.",
  fields: [
    { type: "text", name: "name", label: "Name" },
    {
      type: "segmented",
      name: "shape",
      label: "Shape",
      options: [
        { value: "round", label: "Round" },
        { value: "long", label: "Long" },
      ],
    },
    { type: "number", name: "seats", label: "Seats", min: 1, max: 16 },
  ],
})

const tableTool = defineCanvasTool({
  id: "table",
  label: "Table",
  icon: <ArmchairIcon />,
  shortcut: "t",
  gesture: "place",
  size: getTable(ROUND).size,
  commit: ({ rect }, { api }) => {
    const id = api.createId()
    const name = `Table ${api.getNodes().filter(isTable).length + 1}`
    const isAdded = api.addNodes([
      {
        id,
        type: "table",
        position: { x: rect.x, y: rect.y },
        color: "teal",
        data: { ...ROUND, name },
      },
    ])
    if (isAdded) api.select({ nodeIds: [id] })
  },
})

/** Asked before a table lands, whoever or whatever moves it. */
const tablesStayApart: CanvasRule = ({ kind, nodes, graph }) => {
  if (kind === "delete") return true
  const tables = graph.nodes.filter(isTable)
  for (const moved of nodes.filter(isTable)) {
    const { width, height } = getTable(moved.data).size
    const { x, y } = moved.position
    const other = tables.find(({ id, position, data }) => {
      const { size } = getTable(data)
      return (
        id !== moved.id &&
        x < position.x + size.width &&
        position.x < x + width &&
        y < position.y + size.height &&
        position.y < y + height
      )
    })
    if (other) return `${moved.data.name} would touch ${other.data.name}.`
  }
  return true
}

const seatingKit = defineCanvasKit({
  name: "seating",
  nodes: [table],
  tools: [tableTool],
  rules: [tablesStayApart],
  labels: { node: "table", nodes: "Tables" },
  empty: { title: "Place your first table" },
})

const kits = [seatingKit, exportKit]

const nodes: CanvasNodeRecord<TableData>[] = [
  {
    id: "family",
    type: "table",
    position: { x: 0, y: 0 },
    color: "orange",
    data: { name: "Family", shape: "long", seats: 10 },
  },
  {
    id: "friends",
    type: "table",
    position: { x: 232, y: -8 },
    color: "teal",
    data: { name: "Friends", shape: "round", seats: 8 },
  },
  {
    id: "work",
    type: "table",
    position: { x: 8, y: 176 },
    color: "teal",
    data: { name: "Work", shape: "round", seats: 6 },
  },
]

export function CanvasSeatingPlan() {
  const canvas = useCanvasController({ kits, defaultNodes: nodes })
  const seats = useCanvasValue(canvas, (state) =>
    state.nodes.filter(isTable).reduce((sum, { data }) => sum + data.seats, 0)
  )
  return (
    <div className="flex w-full flex-col gap-(--density-gap-12)">
      <p className="type-sm text-muted-foreground tabular-nums">
        {seats} seats
      </p>
      <div className="flex h-[520px] w-full gap-(--density-gap-12)">
        <Canvas
          controller={canvas}
          label="Seating plan"
          className="min-w-0 flex-1 rounded-xl"
        />
        <CanvasInspector controller={canvas} className="w-64 shrink-0" />
      </div>
    </div>
  )
}
