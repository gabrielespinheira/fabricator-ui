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

function getTitle({ api, selection }: CanvasController) {
  const { nodeIds, edgeIds, inner } = selection
  const count = nodeIds.length + edgeIds.length
  if (count === 0) return "Wireframe"
  if (count > 1) return `${count} selected`
  const node = nodeIds[0] ? api.getNode(nodeIds[0]) : undefined
  const kind = node && api.getKind(node.type)
  // The element picked inside a screen goes by its own name.
  const element = inner && kind?.parts?.getName(node?.data ?? {}, inner.id)
  return element || kind?.label || "Link"
}

/** The panel beside the canvas: what's picked, or what the wireframe holds. */
export function WireframeDetails({
  canvas: controller,
}: {
  canvas: CanvasController
}) {
  const canvas = useCanvas(controller)
  const { nodeIds, edgeIds } = canvas.selection
  return (
    <>
      <AppShellPanelHeader className="ps-(--density-16)">
        <AppShellPanelTitle>{getTitle(canvas)}</AppShellPanelTitle>
        <AppShellPanelClose />
      </AppShellPanelHeader>
      <AppShellPanelContent className="px-(--density-4) pt-(--density-4) pb-(--density-gap-24)">
        {nodeIds.length + edgeIds.length > 0 ? (
          <CanvasInspectorFields controller={controller} />
        ) : (
          <WireframeSummary canvas={canvas} />
        )}
      </AppShellPanelContent>
    </>
  )
}

function WireframeSummary({ canvas }: { canvas: CanvasController }) {
  const screens = canvas.nodes.filter(({ type }) => type === "screen")
  return (
    <div className="flex flex-col gap-(--density-16) px-(--density-12)">
      <p className="text-pretty text-muted-foreground">
        Pick a screen or something on it to change it. Drag from a button to
        another screen to link them.
      </p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-(--density-16) gap-y-(--density-6)">
        <dt className="text-muted-foreground">Screens</dt>
        <dd className="tabular-nums">{screens.length}</dd>
        <dt className="text-muted-foreground">Links</dt>
        <dd className="tabular-nums">{canvas.edges.length}</dd>
      </dl>
    </div>
  )
}
