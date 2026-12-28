"use client"

import {
  Canvas,
  type CanvasEdgeRecord,
  type CanvasNodeRecord,
} from "@/styles/base-fabricator/ui/canvas"
import {
  type DiagramIcon,
  diagramKit,
} from "@/styles/base-fabricator/ui/canvas-diagram"

/** Part of the system, drawn as its icon over its name. */
function part(
  id: string,
  icon: DiagramIcon,
  label: string,
  x: number,
  y: number,
  extra?: Partial<CanvasNodeRecord>
): CanvasNodeRecord {
  return {
    id,
    type: "icon",
    position: { x, y },
    data: { icon, label },
    ...extra,
  }
}

const inCloud = { parentId: "cloud" }

const nodes: CanvasNodeRecord[] = [
  {
    id: "cloud",
    type: "group",
    position: { x: 200, y: 0 },
    width: 600,
    height: 400,
    data: { label: "Production" },
  },
  part("browser", "browser", "Storefront", 0, 64),
  part("phone", "phone", "Phone app", 0, 256),
  part("api", "server", "Orders API", 48, 144, { ...inCloud, color: "blue" }),
  part("cache", "cache", "Sessions", 240, 32, { ...inCloud, color: "orange" }),
  part("db", "database", "Postgres", 240, 160, { ...inCloud, color: "green" }),
  part("queue", "queue", "Order events", 240, 288, {
    ...inCloud,
    color: "purple",
  }),
  part("worker", "function", "Receipts", 448, 288, {
    ...inCloud,
    color: "purple",
  }),
  part("mail", "mail", "Email service", 880, 288),
]

function calls(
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

const later = { line: { dash: "dashed" as const } }

const edges = [
  // A shape takes a line anywhere on its edge; naming a side holds it there.
  calls("browser", "api", { sourceHandle: "right", targetHandle: "left" }),
  calls("phone", "api", { sourceHandle: "right", targetHandle: "left" }),
  calls("api", "cache"),
  calls("api", "db"),
  calls("api", "queue", later),
  calls("queue", "worker", later),
  calls("worker", "mail"),
]

export function CanvasDiagramSystem() {
  return (
    <Canvas
      defaultNodes={nodes}
      defaultEdges={edges}
      kits={[diagramKit]}
      guides
      label="Order system"
      className="h-[520px] w-full rounded-xl"
    />
  )
}
