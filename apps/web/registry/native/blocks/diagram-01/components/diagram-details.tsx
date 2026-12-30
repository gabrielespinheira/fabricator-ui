import { View } from "react-native"

import {
  AppShellPanelClose,
  AppShellPanelContent,
  AppShellPanelHeader,
  AppShellPanelTitle,
} from "@/registry/native/ui/app-shell"
import { type CanvasController, useCanvas } from "@/registry/native/ui/canvas"
import { CanvasInspectorFields } from "@/registry/native/ui/canvas-inspector"
import { Text } from "@/registry/native/ui/text"

function getTitle({ api, selection }: CanvasController) {
  const { nodeIds, edgeIds } = selection
  const count = nodeIds.length + edgeIds.length
  if (count === 0) return "Diagram"
  if (count > 1) return `${count} selected`
  const kind = nodeIds[0] ? api.getKind(api.getNode(nodeIds[0])?.type) : null
  return kind?.label ?? "Line"
}

/** The panel beside the canvas: what's selected, or what the diagram holds. */
export function DiagramDetails({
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
      <AppShellPanelContent contentContainerClassName="px-(--density-4) pt-(--density-4) pb-(--density-gap-24)">
        {nodeIds.length + edgeIds.length > 0 ? (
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
    <View className="gap-(--density-16) px-(--density-12)">
      <Text tone="muted">
        Pick a shape or a line to change it, or choose a tool and draw one.
      </Text>
      <View className="gap-(--density-6)">
        {facts.map(({ label, value }) => (
          <View key={label} accessible className="flex-row">
            <Text tone="muted" className="w-[30%]">
              {label}
            </Text>
            <Text tabular>{value}</Text>
          </View>
        ))}
      </View>
    </View>
  )
}
