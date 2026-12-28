import { Example, ExampleWrapper } from "@/examples/native/example"

import {
  Canvas,
  type CanvasEdgeRecord,
  type CanvasNodeRecord,
} from "@/registry/native/ui/canvas"
import {
  type DiagramIcon,
  diagramKit,
  type DiagramTableRow,
} from "@/registry/native/ui/canvas-diagram"
import { Toaster } from "@/registry/native/ui/toast"

const kits = [diagramKit]

function arrow(
  source: string,
  target: string,
  extra?: Partial<CanvasEdgeRecord>
): CanvasEdgeRecord {
  return {
    id: `${source}-${target}`,
    type: "orthogonal",
    source,
    target,
    markers: { end: "arrow" },
    ...extra,
  }
}

const flowNodes: CanvasNodeRecord[] = [
  {
    id: "placed",
    type: "pill",
    position: { x: 0, y: 0 },
    color: "green",
    data: { text: "Order placed" },
  },
  {
    id: "stock",
    type: "diamond",
    position: { x: -4, y: 108 },
    width: 152,
    height: 108,
    color: "orange",
    data: { text: "In stock?" },
  },
  {
    id: "pack",
    type: "rectangle",
    position: { x: 0, y: 272 },
    data: { text: "Pack the order" },
  },
  {
    id: "late",
    type: "rectangle",
    position: { x: 216, y: 132 },
    color: "blue",
    data: { text: "Email a new date" },
  },
  {
    id: "warehouse",
    type: "cylinder",
    position: { x: 232, y: 260 },
    width: 112,
    height: 84,
    color: "teal",
    data: { text: "Stock" },
  },
]

const flowEdges = [
  arrow("placed", "stock"),
  arrow("stock", "pack", { label: "Yes" }),
  arrow("stock", "late", { label: "No" }),
  arrow("pack", "warehouse", { line: { dash: "dashed" } }),
]

/** Rows as "name type", with the row's key when it has one. */
function rows(
  ...columns: [string, string, DiagramTableRow["key"]?][]
): DiagramTableRow[] {
  return columns.map(([name, type, key]) => ({ id: name, name, type, key }))
}

const tables: CanvasNodeRecord[] = [
  {
    id: "customers",
    type: "table",
    position: { x: 0, y: 0 },
    data: {
      title: "customers",
      rows: rows(
        ["id", "uuid", "primary"],
        ["email", "text", "unique"],
        ["name", "text"]
      ),
    },
  },
  {
    id: "orders",
    type: "table",
    position: { x: 72, y: 208 },
    color: "blue",
    data: {
      title: "orders",
      rows: rows(
        ["id", "uuid", "primary"],
        ["customer_id", "uuid", "foreign"],
        ["total", "numeric"]
      ),
    },
  },
]

const relations: CanvasEdgeRecord[] = [
  {
    id: "orders-customers",
    type: "relation",
    source: "orders",
    sourceHandle: "customer_id",
    target: "customers",
    targetHandle: "id",
    markers: { start: "many", end: "one" },
  },
]

type Color = CanvasNodeRecord["color"]

function topic(
  id: string,
  text: string,
  x: number,
  y: number,
  color?: Color
): CanvasNodeRecord {
  return { id, type: "topic", position: { x, y }, color, data: { text } }
}

function branch(
  source: string,
  target: string,
  color: string
): CanvasEdgeRecord {
  return {
    id: `${source}-${target}`,
    type: "branch",
    source,
    target,
    line: { color },
    markers: { start: "none", end: "none" },
  }
}

// The tree arranges itself after each change.
const topics = [
  topic("launch", "Launch", 0, 0),
  topic("product", "Product", 170, -50, "blue"),
  topic("pricing", "Pricing page", 320, -80, "blue"),
  topic("phone", "Phone app", 320, -30, "blue"),
  topic("people", "People", 170, 50, "purple"),
  topic("support", "Support hours", 320, 30, "purple"),
  topic("training", "Train the sales team", 320, 80, "purple"),
]

const branches = [
  branch("launch", "product", "blue"),
  branch("product", "pricing", "blue"),
  branch("product", "phone", "blue"),
  branch("launch", "people", "purple"),
  branch("people", "support", "purple"),
  branch("people", "training", "purple"),
]

/** Part of the system, drawn as its icon over its name. */
function part(
  id: string,
  icon: DiagramIcon,
  label: string,
  x: number,
  y: number,
  color?: Color
): CanvasNodeRecord {
  return { id, type: "icon", position: { x, y }, color, data: { icon, label } }
}

const parts = [
  part("phone", "phone", "Phone app", 0, 80),
  part("api", "server", "Orders API", 152, 80, "blue"),
  part("cache", "cache", "Sessions", 304, 0, "orange"),
  part("db", "database", "Postgres", 304, 160, "green"),
]

const calls = [arrow("phone", "api"), arrow("api", "cache"), arrow("api", "db")]

function CanvasDiagramExample() {
  return (
    <ExampleWrapper fit>
      <Toaster />
      <Example title="Flowchart">
        <Canvas
          defaultNodes={flowNodes}
          defaultEdges={flowEdges}
          kits={kits}
          label="Order fulfilment"
          className="h-[560px] w-full rounded-xl"
        />
      </Example>
      <Example title="Entities">
        <Canvas
          defaultNodes={tables}
          defaultEdges={relations}
          kits={kits}
          label="Store database"
          className="h-[520px] w-full rounded-xl"
        />
      </Example>
      <Example title="Mind map">
        <Canvas
          defaultNodes={topics}
          defaultEdges={branches}
          kits={kits}
          label="Launch plan"
          className="h-[420px] w-full rounded-xl"
        />
      </Example>
      <Example title="System">
        <Canvas
          defaultNodes={parts}
          defaultEdges={calls}
          kits={kits}
          label="How orders are placed"
          className="h-[420px] w-full rounded-xl"
        />
      </Example>
    </ExampleWrapper>
  )
}

export { CanvasDiagramExample }
