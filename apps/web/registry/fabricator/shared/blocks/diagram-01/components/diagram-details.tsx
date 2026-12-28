"use client"

import {
  AppShellPanelClose,
  AppShellPanelContent,
  AppShellPanelHeader,
  AppShellPanelTitle,
} from "@/registry/bases/__base__/ui/app-shell"
import {
  type CanvasController,
  useCanvas,
} from "@/registry/bases/__base__/ui/canvas"
import { CanvasInspectorFields } from "@/registry/bases/__base__/ui/canvas-inspector"

/** The panel beside the canvas: what's selected, or what the diagram holds. */
export function DiagramDetails({
  canvas: controller,
}: {
  canvas: CanvasController
}) {
  const canvas = useCanvas(controller)
  const { nodeIds, edgeIds } = canvas.selection
  const count = nodeIds.length + edgeIds.length
  const [nodeId] = nodeIds
  const kind =
    count === 1 && nodeId ? canvas.getKind(canvas.getNode(nodeId)?.type) : null
  const title =
    count === 0
      ? "Diagram"
      : count > 1
        ? `${count} selected`
        : (kind?.label ?? "Line")
  return (
    <>
      <AppShellPanelHeader className="ps-(--density-16)">
        <AppShellPanelTitle>{title}</AppShellPanelTitle>
        <AppShellPanelClose />
      </AppShellPanelHeader>
      <AppShellPanelContent className="px-(--density-4) pt-(--density-4) pb-(--density-gap-24)">
        {count > 0 ? (
          <CanvasInspectorFields controller={controller} />
        ) : (
          <DiagramSummary canvas={canvas} />
        )}
      </AppShellPanelContent>
    </>
  )
}

function DiagramSummary({ canvas }: { canvas: CanvasController }) {
  const shapes = canvas.nodes.filter(
    ({ id, type }) => type !== "table" && !canvas.isContainer(id)
  )
  const facts = [
    { label: "Shapes", value: shapes.length },
    {
      label: "Tables",
      value: canvas.nodes.filter(({ type }) => type === "table").length,
    },
    { label: "Lines", value: canvas.edges.length },
  ]
  return (
    <div className="flex flex-col gap-(--density-16) px-(--density-12)">
      <p className="text-pretty text-muted-foreground">
        Pick a shape or a line to change it, or choose a tool and draw one.
      </p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-(--density-16) gap-y-(--density-6)">
        {facts.map(({ label, value }) => (
          <div key={label} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
