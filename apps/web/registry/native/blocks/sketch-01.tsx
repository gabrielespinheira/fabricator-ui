// For thinking with a pen in hand: pick a tool, draw, and it looks like a
// sketch, so people talk about the idea and not about the drawing. Every line
// is drawn by the same unsteady hand, the same way each time, on every screen
// and in every picture saved from it.
//
// Nothing sits beside the drawing: it runs edge to edge under its few bars. A
// phone has the tools at the thumb, draws with one finger and moves with two.
// The handwriting comes with @fabricator-ui/theme and loads on its own.

import * as React from "react"
import { cn } from "cn"
import { View } from "react-native"

import {
  type SketchesController,
  useSketches,
} from "@/registry/bases/__base__/blocks/sketch-01/hooks/use-sketches"
import { joinSketch } from "@/registry/bases/__base__/blocks/sketch-01/lib/sketch-api"
import { ME } from "@/registry/bases/__base__/blocks/sketch-01/lib/sketch-data"
import {
  getSketchKit,
  PHONE_TOOLS,
  WIDE_TOOLS,
} from "@/registry/bases/__base__/blocks/sketch-01/lib/sketch-tools"
import { SketchBar } from "@/registry/native/blocks/sketch-01/components/sketch-bar"
import {
  SketchMenu,
  type SketchPaper,
} from "@/registry/native/blocks/sketch-01/components/sketch-menu"
import { SketchShare } from "@/registry/native/blocks/sketch-01/components/sketch-share"
import {
  SketchStyleButton,
  SketchStylePanel,
} from "@/registry/native/blocks/sketch-01/components/sketch-style"
import {
  AppShell,
  AppShellHeader,
  AppShellMain,
  useAppShell,
} from "@/registry/native/ui/app-shell"
import {
  Canvas,
  CanvasControls,
  CanvasEmpty,
  CanvasPanel,
  CanvasToolbar,
  useCanvasController,
} from "@/registry/native/ui/canvas"
import {
  CanvasLive,
  CanvasPeople,
  useCanvasLive,
} from "@/registry/native/ui/canvas-live"
import { createWhiteboardKit } from "@/registry/native/ui/canvas-whiteboard"
import { toast, Toaster } from "@/registry/native/ui/toast"

const KITS = [
  getSketchKit(createWhiteboardKit({ look: "sketch", title: "Sketch" })),
]

export function Sketch01({
  onBack,
}: {
  /** Leaves the sketch for where the person came from. */
  onBack?: () => void
}) {
  return (
    <Toaster>
      <AppShell storageKey="sketch-01">
        <Sketches onBack={onBack} />
      </AppShell>
    </Toaster>
  )
}

function Sketches({ onBack }: { onBack?: () => void }) {
  const sketches = useSketches({
    onSaveError: () =>
      toast.add({ title: "Couldn’t save the sketch. It’s still here." }),
  })
  const [paper, setPaper] = React.useState<SketchPaper>("dots")
  return (
    <AppShellMain>
      <SketchBoard
        // A sketch opens with its own canvas, so its undo starts with it.
        key={`${sketches.openId}-${sketches.status}`}
        sketches={sketches}
        paper={paper}
        onPaperChange={setPaper}
        onBack={onBack}
      />
    </AppShellMain>
  )
}

function SketchBoard({
  sketches,
  paper,
  onPaperChange,
  onBack,
}: {
  sketches: SketchesController
  paper: SketchPaper
  onPaperChange: (paper: SketchPaper) => void
  onBack?: () => void
}) {
  const { sketch, status, openId, name } = sketches
  const { size } = useAppShell()
  const isWide = size === "desktop"
  const isPhone = size === "phone"
  const isReady = status === "ready"

  const save = () => sketches.change(() => canvas.toJSON())
  const canvas = useCanvasController({
    kits: KITS,
    defaultNodes: sketch?.nodes ?? [],
    defaultEdges: sketch?.edges ?? [],
    loading: status === "loading",
    onNodesChange: save,
    onEdgesChange: save,
  })
  const [port] = React.useState(() => joinSketch(isReady ? openId : ""))
  useCanvasLive(canvas, { port, person: ME })

  // The view keeps clear of the header, which floats over the canvas.
  const header = React.useRef({ width: 0, height: 0 })
  const [headerHeight, setHeaderHeight] = React.useState(0)
  const { api } = canvas
  React.useLayoutEffect(
    () =>
      api.registerPanel(() => ({
        position: "top-center",
        rect: { x: 0, y: 0, ...header.current },
      })),
    [api]
  )

  return (
    <View className="min-h-0 flex-1">
      <Canvas
        controller={canvas}
        guides
        // A wide canvas has the panel at its side for this.
        selectionBar={!isWide}
        background={paper}
        label={name || "Sketch"}
        error={
          status === "error"
            ? "This sketch didn’t open. Nothing on it has changed."
            : undefined
        }
        onRetry={sketches.retry}
        empty={
          <CanvasEmpty
            title="Draw what you mean"
            description="Take a tool and start anywhere. It doesn’t have to be straight."
          />
        }
        className="flex-1"
      >
        <CanvasLive />
        {isReady ? (
          isWide ? (
            <>
              <SketchStylePanel top={headerHeight} />
              <CanvasControls position="bottom-start" />
            </>
          ) : (
            <>
              <CanvasPanel position="bottom-center">
                <CanvasToolbar items={isPhone ? PHONE_TOOLS : WIDE_TOOLS} />
              </CanvasPanel>
              <CanvasPanel position="bottom-start">
                <CanvasToolbar items={["undo", "redo"]} />
              </CanvasPanel>
              <SketchStyleButton />
            </>
          )
        ) : null}
      </Canvas>
      <AppShellHeader
        trigger="never"
        pointerEvents="box-none"
        onLayout={({ nativeEvent: { layout } }) => {
          header.current = { width: layout.width, height: layout.height }
          setHeaderHeight(layout.height)
          api.placePanels()
        }}
        className="absolute inset-x-0 top-0 z-20 justify-between gap-(--density-gap-12) bg-transparent px-(--density-12)"
      >
        <View className="min-w-0 flex-1 flex-row">
          <SketchBar className="shrink">
            <SketchMenu
              canvas={canvas}
              sketches={sketches}
              paper={paper}
              onPaperChange={onPaperChange}
              onBack={onBack}
            />
          </SketchBar>
        </View>
        {isWide ? (
          <CanvasToolbar controller={canvas} items={WIDE_TOOLS} />
        ) : null}
        <View
          // Yoga keeps the width it measured first, so a window made wider
          // would leave the toolbar off its middle.
          key={isWide ? "wide" : "narrow"}
          className={cn(
            "flex-row items-center justify-end gap-(--density-gap-12)",
            isWide ? "flex-1" : "shrink-0"
          )}
        >
          <CanvasPeople controller={canvas} max={isPhone ? 2 : 4} />
          <SketchShare canvas={canvas} id={openId} />
        </View>
      </AppShellHeader>
    </View>
  )
}
