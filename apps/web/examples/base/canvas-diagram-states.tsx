"use client"

import {
  Canvas,
  type CanvasEdgeRecord,
  type CanvasNodeRecord,
} from "@/styles/base-fabricator/ui/canvas"
import { diagramKit } from "@/styles/base-fabricator/ui/canvas-diagram"

function state(
  id: string,
  text: string,
  x: number,
  y: number,
  color?: CanvasNodeRecord["color"]
): CanvasNodeRecord {
  return { id, type: "pill", position: { x, y }, color, data: { text } }
}

const nodes = [
  state("draft", "Draft", 0, 120),
  state("review", "In review", 280, 120, "yellow"),
  state("scheduled", "Scheduled", 560, 20, "blue"),
  state("live", "Live", 560, 220, "green"),
  state("archived", "Archived", 840, 220),
]

/** What happens, and the state it leads to. */
function change(
  source: string,
  label: string,
  target: string
): CanvasEdgeRecord {
  return {
    id: `${source}-${target}`,
    type: "bezier",
    source,
    target,
    label,
    markers: { end: "arrow" },
  }
}

const edges = [
  change("draft", "Submit", "review"),
  change("review", "Ask for changes", "draft"),
  change("review", "Approve for later", "scheduled"),
  change("review", "Approve", "live"),
  change("scheduled", "Time comes", "live"),
  change("live", "Edit", "live"),
  change("live", "Retire", "archived"),
]

export function CanvasDiagramStates() {
  return (
    <Canvas
      defaultNodes={nodes}
      defaultEdges={edges}
      kits={[diagramKit]}
      guides
      label="Article states"
      className="h-[480px] w-full rounded-xl"
    />
  )
}
