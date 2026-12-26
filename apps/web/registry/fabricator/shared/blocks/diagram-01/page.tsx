"use client"

import * as React from "react"

import { DiagramDetails } from "@/registry/bases/__base__/blocks/diagram-01/components/diagram-details"
import { DiagramHeader } from "@/registry/bases/__base__/blocks/diagram-01/components/diagram-header"
import {
  DIAGRAM_EDGES,
  DIAGRAM_NAME,
  DIAGRAM_NODES,
} from "@/registry/bases/__base__/blocks/diagram-01/lib/diagram-data"
import { useIsMobile } from "@/registry/bases/__base__/hooks/use-mobile"
import { layoutWithDagre } from "@/registry/bases/__base__/lib/canvas-layout-dagre"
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
import { diagramKit } from "@/registry/bases/__base__/ui/canvas-diagram"
import { createExportKit } from "@/registry/bases/__base__/ui/canvas-export"
import { CanvasInspector } from "@/registry/bases/__base__/ui/canvas-inspector"

// For a team that explains how its product works: one diagram edge to edge,
// drawn with the toolbar or its keys, changed in the panel beside it and
// exported as a picture or as text. The page holds the canvas's controller,
// so the header works on the same graph. Pictures stay in the document until
// you give the export kit an `onUpload`. Toasts say what an opened file left
// out: mount your Toaster once in the app's layout.

const KITS = [diagramKit, createExportKit({ title: DIAGRAM_NAME })]

export default function DiagramPage() {
  return (
    <AppShell storageKey="diagram-01">
      <Diagram />
    </AppShell>
  )
}

function Diagram() {
  const isMobile = useIsMobile()
  const [isLibraryOpen, setLibraryOpen] = React.useState(true)
  const canvas = useCanvasController({
    defaultNodes: DIAGRAM_NODES,
    defaultEdges: DIAGRAM_EDGES,
    kits: KITS,
    layout: layoutWithDagre,
  })
  return (
    <>
      <AppShellMain>
        <DiagramHeader
          canvas={canvas}
          name={DIAGRAM_NAME}
          isLibraryOpen={isLibraryOpen && !isMobile}
          hasPanel={!isMobile}
          onToggleLibrary={() =>
            isMobile ? canvas.openLibrary() : setLibraryOpen((open) => !open)
          }
          // Go to your list of diagrams here.
          onBack={() => {}}
        />
        <div className="relative min-h-0 flex-1">
          <Canvas
            controller={canvas}
            guides
            selectionBar
            label={DIAGRAM_NAME}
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
          <DiagramDetails canvas={canvas} />
        </AppShellPanel>
      )}
    </>
  )
}
