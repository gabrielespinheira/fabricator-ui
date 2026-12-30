"use client"

import * as React from "react"
import { cn } from "cn"

import { SketchBar } from "@/registry/bases/__base__/blocks/sketch-01/components/sketch-bar"
import { SketchHelp } from "@/registry/bases/__base__/blocks/sketch-01/components/sketch-help"
import {
  SketchMenu,
  type SketchPaper,
} from "@/registry/bases/__base__/blocks/sketch-01/components/sketch-menu"
import { SketchShare } from "@/registry/bases/__base__/blocks/sketch-01/components/sketch-share"
import {
  SketchStyleButton,
  SketchStylePanel,
} from "@/registry/bases/__base__/blocks/sketch-01/components/sketch-style"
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
import {
  AppShell,
  AppShellHeader,
  AppShellMain,
  useAppShell,
} from "@/registry/bases/__base__/ui/app-shell"
import {
  Canvas,
  CanvasControls,
  CanvasEmpty,
  CanvasPanel,
  CanvasToolbar,
  useCanvasController,
} from "@/registry/bases/__base__/ui/canvas"
import {
  CanvasLive,
  CanvasPeople,
  useCanvasLive,
} from "@/registry/bases/__base__/ui/canvas-live"
import { createWhiteboardKit } from "@/registry/bases/__base__/ui/canvas-whiteboard"
import { toast } from "@/registry/bases/__base__/ui/toast"

// For thinking with a pen in hand: pick a tool, draw, and it looks like a
// sketch, so people talk about the idea and not about the drawing. Every line
// is drawn by the same unsteady hand, the same way each time, on every screen
// and in every picture saved from it.
//
// Nothing sits beside the drawing: it runs edge to edge under its few bars. A
// phone has the tools at the thumb, draws with one finger and moves with two.
// Toasts say what couldn't be saved: mount your Toaster once in the app's
// layout.

const KITS = [
  getSketchKit(createWhiteboardKit({ look: "sketch", title: "Sketch" })),
]

export default function SketchPage() {
  return (
    <AppShell storageKey="sketch-01">
      <Sketches />
    </AppShell>
  )
}

function Sketches() {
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
      />
    </AppShellMain>
  )
}

function SketchBoard({
  sketches,
  paper,
  onPaperChange,
}: {
  sketches: SketchesController
  paper: SketchPaper
  onPaperChange: (paper: SketchPaper) => void
}) {
  const { sketch, status, openId, name, hasSwitched } = sketches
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
  const header = React.useRef<HTMLElement>(null)
  const { api } = canvas
  React.useLayoutEffect(
    () =>
      api.registerPanel(() => {
        const { offsetWidth: width = 0, offsetHeight: height = 0 } =
          header.current ?? {}
        return { position: "top-center", rect: { x: 0, y: 0, width, height } }
      }),
    [api]
  )
  // The menu that opened this one went with the last one, so the keyboard goes
  // on from the canvas.
  React.useEffect(() => {
    if (hasSwitched) api.focus()
  }, [api, hasSwitched])

  return (
    <>
      <AppShellHeader
        ref={header}
        trigger="never"
        className={cn(
          "pointer-events-none absolute inset-x-0 top-0 z-20 h-auto justify-between gap-(--density-gap-12) p-(--density-12) *:pointer-events-auto",
          isWide && "grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]"
        )}
      >
        <div className="flex min-w-0">
          <h1 className="sr-only">{name || "Sketch"}</h1>
          <SketchBar>
            <SketchMenu
              canvas={canvas}
              sketches={sketches}
              paper={paper}
              onPaperChange={onPaperChange}
            />
          </SketchBar>
        </div>
        {isWide && <CanvasToolbar controller={canvas} items={WIDE_TOOLS} />}
        <div className="flex shrink-0 items-center justify-end gap-(--density-gap-12)">
          <CanvasPeople controller={canvas} max={isPhone ? 2 : 4} />
          <SketchShare canvas={canvas} id={openId} />
        </div>
      </AppShellHeader>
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
        className="absolute inset-0"
      >
        <CanvasLive />
        {isReady &&
          (isWide ? (
            <>
              <SketchStylePanel className="data-[position=top-start]:top-[calc(var(--density-48)+var(--density-8))]" />
              <CanvasControls position="bottom-start" />
              <SketchHelp />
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
          ))}
      </Canvas>
    </>
  )
}
