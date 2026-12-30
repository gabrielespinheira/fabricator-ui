// A team that explains how its product works: one diagram edge to edge, as on
// the website. A phone changes what's picked in a sheet and keeps undo over
// the canvas; a tablet and a desktop have the library over the canvas and the
// details in the panel beside it. This holds the canvas's controller, above
// the layout, so turning the device keeps the diagram, its undo and what's
// selected.
import * as React from "react"
import { View } from "react-native"

import {
  DIAGRAM_EDGES,
  DIAGRAM_NAME,
  DIAGRAM_NODES,
} from "@/registry/bases/__base__/blocks/diagram-01/lib/diagram-data"
import { layoutWithDagre } from "@/registry/bases/__base__/lib/canvas-layout-dagre"
import { DiagramDetails } from "@/registry/native/blocks/diagram-01/components/diagram-details"
import { DiagramHeader } from "@/registry/native/blocks/diagram-01/components/diagram-header"
import {
  AppShell,
  AppShellMain,
  AppShellPanel,
  useAppShell,
} from "@/registry/native/ui/app-shell"
import {
  Canvas,
  CanvasControls,
  CanvasLibrary,
  CanvasMinimap,
  CanvasPanel,
  CanvasToolbar,
  useCanvasController,
} from "@/registry/native/ui/canvas"
import { diagramKit } from "@/registry/native/ui/canvas-diagram"
import { createExportKit } from "@/registry/native/ui/canvas-export"
import { CanvasInspector } from "@/registry/native/ui/canvas-inspector"
import { Toaster } from "@/registry/native/ui/toast"

const KITS = [diagramKit, createExportKit({ title: DIAGRAM_NAME })]

export function Diagram01({
  onBack,
}: {
  /** Leaves the canvas for where the person came from. */
  onBack?: () => void
}) {
  return (
    <Toaster>
      <AppShell storageKey="diagram-01">
        <Diagram onBack={onBack} />
      </AppShell>
    </Toaster>
  )
}

function Diagram({ onBack }: { onBack?: () => void }) {
  const isPhone = useAppShell().size === "phone"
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
          isLibraryOpen={isLibraryOpen && !isPhone}
          hasPanel={!isPhone}
          onToggleLibrary={() =>
            isPhone ? canvas.openLibrary() : setLibraryOpen((open) => !open)
          }
          onBack={onBack}
        />
        <View className="min-h-0 flex-1">
          <Canvas
            controller={canvas}
            guides
            selectionBar
            label={DIAGRAM_NAME}
            className="flex-1"
          >
            {isLibraryOpen && !isPhone && (
              <CanvasPanel position="top-start">
                <CanvasLibrary />
              </CanvasPanel>
            )}
            <CanvasToolbar />
            {/* A phone zooms with two fingers and keeps undo in reach. */}
            <CanvasControls
              position={isPhone ? "top-center" : "bottom-start"}
              hasHistory={isPhone}
            />
            <CanvasMinimap />
          </Canvas>
        </View>
      </AppShellMain>
      {isPhone ? (
        <CanvasInspector controller={canvas} />
      ) : (
        <AppShellPanel
          id="details"
          label="Details"
          defaultOpen
          defaultWidth={360}
          minWidth={300}
          maxWidth={480}
        >
          <DiagramDetails canvas={canvas} />
        </AppShellPanel>
      )}
    </>
  )
}
