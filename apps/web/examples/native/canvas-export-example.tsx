import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { ShareIcon } from "@fabricator-ui/icons-react-native"
import { Image, Platform, ScrollView, View } from "react-native"

import { Button } from "@/registry/native/ui/button"
import {
  Canvas,
  type CanvasEdgeRecord,
  type CanvasNodeRecord,
  useCanvasController,
} from "@/registry/native/ui/canvas"
import { diagramKit } from "@/registry/native/ui/canvas-diagram"
import {
  type CanvasExport,
  exportCanvas,
  exportKit,
  saveCanvasFile,
} from "@/registry/native/ui/canvas-export"
import { Text } from "@/registry/native/ui/text"
import { Toaster } from "@/registry/native/ui/toast"
import { ToggleGroup, ToggleGroupItem } from "@/registry/native/ui/toggle-group"

const kits = [diagramKit, exportKit]

const nodes: CanvasNodeRecord[] = [
  {
    id: "idea",
    type: "pill",
    position: { x: 0, y: 0 },
    color: "green",
    data: { text: "New idea" },
  },
  {
    id: "useful",
    type: "diamond",
    position: { x: -4, y: 108 },
    width: 152,
    height: 108,
    color: "orange",
    data: { text: "Worth a try?" },
  },
  {
    id: "test",
    type: "rectangle",
    position: { x: 232, y: 132 },
    color: "blue",
    data: { text: "Test it for a week" },
  },
  {
    id: "docs",
    type: "link",
    position: { x: 200, y: 0 },
    data: {
      title: "How we test ideas",
      url: "https://fabricator.sharphaw.com/docs",
    },
  },
]

const edges: CanvasEdgeRecord[] = [
  {
    id: "1",
    type: "orthogonal",
    source: "idea",
    target: "useful",
    markers: { end: "arrow" },
  },
  {
    id: "2",
    type: "orthogonal",
    source: "useful",
    target: "test",
    label: "Yes",
    markers: { end: "arrow" },
  },
]

const FORMATS = [
  { id: "mermaid", label: "Mermaid" },
  { id: "svg", label: "SVG" },
  { id: "png", label: "PNG" },
  { id: "json", label: "JSON" },
]

function Formats() {
  const canvas = useCanvasController({
    kits,
    defaultNodes: nodes,
    defaultEdges: edges,
  })
  const { nodes: shownNodes, edges: shownEdges } = canvas
  const [format, setFormat] = React.useState("mermaid")
  const [file, setFile] = React.useState<CanvasExport | null>(null)

  React.useEffect(() => {
    let isCurrent = true
    // A moment after the last change: a drag moves things many times a second.
    const timer = setTimeout(() => {
      void exportCanvas(canvas, { format, title: "Testing ideas" }).then(
        (next) => {
          if (isCurrent) setFile(next)
        }
      )
    }, 150)
    return () => {
      isCurrent = false
      clearTimeout(timer)
    }
  }, [canvas, format, shownNodes, shownEdges])

  // Its share sheet takes text only: an app writes the picture to a file first.
  const isUnshareable = Platform.OS === "android" && file?.format === "png"

  return (
    <Example title="Formats">
      <Canvas
        controller={canvas}
        label="Testing ideas"
        className="h-[360px] w-full rounded-xl"
      />
      <View className="w-full flex-row items-center justify-between gap-2">
        <ToggleGroup
          accessibilityLabel="Format"
          value={[format]}
          onValueChange={([next]) => next && setFormat(next)}
        >
          {FORMATS.map(({ id, label }) => (
            <ToggleGroupItem key={id} value={id}>
              {label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </View>
      <View className="h-56 w-full overflow-hidden rounded-xl bg-muted">
        {file?.format === "png" ? (
          <Image
            source={{ uri: file.content }}
            accessibilityLabel="The diagram as a picture"
            resizeMode="contain"
            className="size-full"
          />
        ) : (
          <ScrollView nestedScrollEnabled className="p-4">
            <Text className="font-mono text-(length:--type-code-size) leading-(--type-code-leading) font-medium">
              {file?.content}
            </Text>
          </ScrollView>
        )}
      </View>
      {isUnshareable ? (
        <Text className="text-sm text-muted-foreground">
          Android shares text only. Save the picture to a file to share it.
        </Text>
      ) : (
        file &&
        file.notes.length > 0 && (
          <Text className="text-sm text-muted-foreground">
            {file.notes[0]?.message}
          </Text>
        )
      )}
      <Button
        className="w-full"
        disabled={!file || isUnshareable}
        onPress={() => file && void saveCanvasFile(file)}
      >
        <ShareIcon />
        Share
      </Button>
    </Example>
  )
}

export function CanvasExportExample() {
  return (
    <ExampleWrapper>
      <Toaster />
      <Formats />
    </ExampleWrapper>
  )
}
