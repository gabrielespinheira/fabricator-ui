"use client"

import {
  Canvas,
  type CanvasEdgeRecord,
  type CanvasNodeRecord,
} from "@/styles/base-fabricator/ui/canvas"
import { diagramKit } from "@/styles/base-fabricator/ui/canvas-diagram"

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

function branch(source: string, target: string, color: string) {
  return {
    id: `${source}-${target}`,
    type: "branch",
    source,
    target,
    line: { color },
    markers: { start: "none", end: "none" },
  } satisfies CanvasEdgeRecord
}

// The tree arranges itself after each change. With a topic selected, Tab adds
// one under it and Enter adds one beside it.
const nodes = [
  topic("launch", "Launch", 0, 0),
  topic("product", "Product", 170, -80, "blue"),
  topic("pricing", "Pricing page", 320, -130, "blue"),
  topic("import", "Import from a file", 320, -80, "blue"),
  topic("phone", "Phone app", 320, -30, "blue"),
  topic("people", "People", 170, 60, "purple"),
  topic("support", "Support hours", 320, 40, "purple"),
  topic("training", "Train the sales team", 320, 90, "purple"),
  topic("news", "News", -170, -60, "green"),
  topic("email", "Email to customers", -380, -80, "green"),
  topic("press", "Press kit", -380, -30, "green"),
  topic("risks", "Risks", -170, 60, "orange"),
  topic("traffic", "Traffic on day one", -380, 40, "orange"),
  topic("refunds", "Refund rules", -380, 90, "orange"),
]

const edges = [
  branch("launch", "product", "blue"),
  branch("product", "pricing", "blue"),
  branch("product", "import", "blue"),
  branch("product", "phone", "blue"),
  branch("launch", "people", "purple"),
  branch("people", "support", "purple"),
  branch("people", "training", "purple"),
  branch("launch", "news", "green"),
  branch("news", "email", "green"),
  branch("news", "press", "green"),
  branch("launch", "risks", "orange"),
  branch("risks", "traffic", "orange"),
  branch("risks", "refunds", "orange"),
]

export function CanvasDiagramMindMap() {
  return (
    <Canvas
      defaultNodes={nodes}
      defaultEdges={edges}
      kits={[diagramKit]}
      label="Launch plan"
      className="h-[480px] w-full rounded-xl"
    />
  )
}
