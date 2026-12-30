// Someone working out how an app should go: screens of real components in
// their devices, joined where a press leads, played as a prototype and taken
// away as code. This holds the canvas's controller, above the layout, so the
// header, the player and the code read the same screens, and turning the
// device keeps them.
import * as React from "react"
import { View } from "react-native"

import {
  WIREFRAME_EDGES,
  WIREFRAME_NAME,
  WIREFRAME_NODES,
} from "@/registry/bases/__base__/blocks/wireframe-01/lib/wireframe-data"
import { WireframeCode } from "@/registry/native/blocks/wireframe-01/components/wireframe-code"
import { WireframeDetails } from "@/registry/native/blocks/wireframe-01/components/wireframe-details"
import { WireframeHeader } from "@/registry/native/blocks/wireframe-01/components/wireframe-header"
import { WireframePlay } from "@/registry/native/blocks/wireframe-01/components/wireframe-play"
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
import { createExportKit } from "@/registry/native/ui/canvas-export"
import { CanvasInspector } from "@/registry/native/ui/canvas-inspector"
import { wireframeKit } from "@/registry/native/ui/canvas-wireframe"
import { Toaster } from "@/registry/native/ui/toast"

const KITS = [wireframeKit, createExportKit({ title: WIREFRAME_NAME })]

export function Wireframe01({
  onBack,
}: {
  /** Leaves the canvas for where the person came from. */
  onBack?: () => void
}) {
  return (
    <Toaster>
      <AppShell storageKey="wireframe-01">
        <Wireframe onBack={onBack} />
      </AppShell>
    </Toaster>
  )
}

function Wireframe({ onBack }: { onBack?: () => void }) {
  const isPhone = useAppShell().size === "phone"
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
          isLibraryOpen={isLibraryOpen && !isPhone}
          hasPanel={!isPhone}
          onToggleLibrary={() =>
            isPhone ? canvas.openLibrary() : setLibraryOpen((open) => !open)
          }
          onShowCode={() => setView("code")}
          onPlay={() => setView("play")}
          onBack={onBack}
        />
        <View className="min-h-0 flex-1">
          <Canvas
            controller={canvas}
            guides
            selectionBar
            label={WIREFRAME_NAME}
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
