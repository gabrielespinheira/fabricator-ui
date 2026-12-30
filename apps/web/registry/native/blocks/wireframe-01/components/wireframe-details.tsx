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
      <AppShellPanelContent contentContainerClassName="px-(--density-4) pt-(--density-4) pb-(--density-gap-24)">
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
  const facts = [
    {
      label: "Screens",
      value: canvas.nodes.filter(({ type }) => type === "screen").length,
    },
    { label: "Links", value: canvas.edges.length },
  ]
  return (
    <View className="gap-(--density-16) px-(--density-12)">
      <Text tone="muted">
        Pick a screen or something on it to change it. Drag from a button to
        another screen to link them.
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
