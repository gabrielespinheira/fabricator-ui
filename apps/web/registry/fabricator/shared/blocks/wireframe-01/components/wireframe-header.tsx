"use client"

import { wireframeIcons } from "@/registry/bases/__base__/blocks/wireframe-01/components/wireframe-icons"
import {
  AppShellHeader,
  AppShellHeaderActions,
  AppShellPanelTrigger,
} from "@/registry/bases/__base__/ui/app-shell"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  type CanvasController,
  useCanvas,
} from "@/registry/bases/__base__/ui/canvas"
import {
  DropdownMenuCheckboxItem,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/registry/bases/__base__/ui/dropdown-menu"

/** Back to the list, the wireframe's name, history, its code and Play. */
export function WireframeHeader({
  canvas: controller,
  name,
  isLibraryOpen,
  hasPanel,
  onToggleLibrary,
  onShowCode,
  onPlay,
  onBack,
}: {
  canvas: CanvasController
  name: string
  isLibraryOpen: boolean
  /** Whether the details sit beside the canvas; on a phone they're a sheet. */
  hasPanel: boolean
  onToggleLibrary: () => void
  onShowCode: () => void
  onPlay: () => void
  onBack: () => void
}) {
  const canvas = useCanvas(controller)
  const hasScreens = canvas.nodes.some(({ type }) => type === "screen")
  return (
    <AppShellHeader trigger="never">
      <div className="flex min-w-0 flex-1 items-center gap-(--density-8)">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Back to wireframes"
          onClick={onBack}
        >
          {wireframeIcons.back}
        </Button>
        <h1 className="truncate text-(length:--type-h4-size) leading-(--type-h4-leading) weight-semibold">
          {name}
        </h1>
      </div>
      <AppShellHeaderActions
        actions={[
          {
            id: "undo",
            label: "Undo",
            icon: wireframeIcons.undo,
            disabled: !canvas.canUndo,
            onSelect: () => canvas.undo(),
          },
          {
            id: "redo",
            label: "Redo",
            icon: wireframeIcons.redo,
            disabled: !canvas.canRedo,
            onSelect: () => canvas.redo(),
          },
          {
            id: "find",
            label: "Find a screen or a command",
            icon: wireframeIcons.find,
            onSelect: () => canvas.openSearch(),
          },
          {
            id: "code",
            label: "Show the code",
            icon: wireframeIcons.code,
            disabled: !hasScreens,
            onSelect: onShowCode,
          },
        ]}
        menuLabel="Wireframe options"
        menu={
          <>
            <DropdownMenuGroup>
              <DropdownMenuItem onClick={onToggleLibrary}>
                {wireframeIcons.elements}
                {isLibraryOpen ? "Hide elements" : "Show elements"}
              </DropdownMenuItem>
              <DropdownMenuCheckboxItem
                checked={canvas.getToolSettings("screen")?.greyscale === true}
                onCheckedChange={() => canvas.runCommand("greyscale")}
              >
                {wireframeIcons.greyscale}
                Greyscale
              </DropdownMenuCheckboxItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem onClick={() => canvas.runCommand("import")}>
                {wireframeIcons.open}
                Open a file…
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => canvas.runCommand("export-json")}
              >
                {wireframeIcons.save}
                Save a file
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => canvas.runCommand("export-png")}>
                {wireframeIcons.save}
                Save a picture
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </>
        }
      />
      <Button size="sm" disabled={!hasScreens} onClick={onPlay}>
        {wireframeIcons.play}
        Play
      </Button>
      {hasPanel && <AppShellPanelTrigger panel="details" />}
    </AppShellHeader>
  )
}
