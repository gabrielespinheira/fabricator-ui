"use client"

import * as React from "react"

import { WireframeCode } from "@/registry/bases/__base__/blocks/wireframe-01/components/wireframe-code"
import { WireframeDetails } from "@/registry/bases/__base__/blocks/wireframe-01/components/wireframe-details"
import { WireframeHeader } from "@/registry/bases/__base__/blocks/wireframe-01/components/wireframe-header"
import { WireframePlay } from "@/registry/bases/__base__/blocks/wireframe-01/components/wireframe-play"
import {
  WIREFRAME_EDGES,
  WIREFRAME_NAME,
  WIREFRAME_NODES,
} from "@/registry/bases/__base__/blocks/wireframe-01/lib/wireframe-data"
import { useIsMobile } from "@/registry/bases/__base__/hooks/use-mobile"
import {
  AppShell,
  AppShellMain,
  AppShellPanel,
} from "@/registry/bases/__base__/ui/app-shell"
import {
  Canvas,
  CanvasControls,
  CanvasLibrary,
  CanvasMinimap,
  CanvasPanel,
  CanvasToolbar,
  useCanvasController,
} from "@/registry/bases/__base__/ui/canvas"
import { createExportKit } from "@/registry/bases/__base__/ui/canvas-export"
import { CanvasInspector } from "@/registry/bases/__base__/ui/canvas-inspector"
import { wireframeKit } from "@/registry/bases/__base__/ui/canvas-wireframe"

// For someone working out how an app should go: screens of real components in
// their devices, joined where a press leads, played as a prototype and taken
// away as code. The page holds the canvas's controller, so the header, the
// player and the code all read the same screens. Toasts say what an opened
// file left out: mount your Toaster once in the app's layout.

const KITS = [wireframeKit, createExportKit({ title: WIREFRAME_NAME })]

export default function WireframePage() {
  return (
    <AppShell storageKey="wireframe-01">
      <Wireframe />
    </AppShell>
  )
}

function Wireframe() {
  const isMobile = useIsMobile()
  const [isLibraryOpen, setLibraryOpen] = React.useState(true)
  const [view, setView] = React.useState<"play" | "code" | null>(null)
  const canvas = useCanvasController({
    defaultNodes: WIREFRAME_NODES,
    defaultEdges: WIREFRAME_EDGES,
    kits: KITS,
  })
  const close = () => setView(null)
  return (
    <>
      <AppShellMain>
        <WireframeHeader
          canvas={canvas}
          name={WIREFRAME_NAME}
          isLibraryOpen={isLibraryOpen && !isMobile}
          hasPanel={!isMobile}
          onToggleLibrary={() =>
            isMobile ? canvas.openLibrary() : setLibraryOpen((open) => !open)
          }
          onShowCode={() => setView("code")}
          onPlay={() => setView("play")}
          // Go to your list of wireframes here.
          onBack={() => {}}
        />
        <div className="relative min-h-0 flex-1">
          <Canvas
            controller={canvas}
            guides
            selectionBar
            label={WIREFRAME_NAME}
            className="absolute inset-0"
          >
            {isLibraryOpen && !isMobile && (
              <CanvasPanel position="top-start">
                <CanvasLibrary />
              </CanvasPanel>
            )}
            <CanvasToolbar />
            {/* A phone zooms with two fingers and keeps undo in reach. */}
            <CanvasControls
              position={isMobile ? "top-center" : "bottom-start"}
              hasHistory={isMobile}
            />
            <CanvasMinimap />
          </Canvas>
        </div>
      </AppShellMain>
      {isMobile ? (
        <CanvasInspector controller={canvas} />
      ) : (
        <AppShellPanel
          id="details"
          label="Details"
          defaultOpen
          defaultWidth={300}
          minWidth={260}
          maxWidth={420}
        >
          <WireframeDetails canvas={canvas} />
        </AppShellPanel>
      )}
      <WireframePlay
        canvas={canvas}
        name={WIREFRAME_NAME}
        isOpen={view === "play"}
        onOpenChange={close}
      />
      <WireframeCode
        canvas={canvas}
        name={WIREFRAME_NAME}
        isOpen={view === "code"}
        onOpenChange={close}
      />
    </>
  )
}
