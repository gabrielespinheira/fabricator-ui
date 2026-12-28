"use client"

import { diagramIcons } from "@/registry/bases/__base__/blocks/diagram-01/components/diagram-icons"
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/registry/bases/__base__/ui/dropdown-menu"

/** The files a diagram leaves in, by the id of the export kit's command. */
const FORMATS = [
  { id: "export-png", label: "PNG picture" },
  { id: "export-svg", label: "SVG picture" },
  { id: "export-mermaid", label: "Mermaid" },
  { id: "export-json-canvas", label: "JSON Canvas" },
  { id: "export-json", label: "Canvas file" },
]

/** Back to the list, the diagram's name, history, and the ways out of it. */
export function DiagramHeader({
  canvas: controller,
  name,
  isLibraryOpen,
  hasPanel,
  onToggleLibrary,
  onBack,
}: {
  canvas: CanvasController
  name: string
  isLibraryOpen: boolean
  /** Whether the details sit beside the canvas; on a phone they're a sheet. */
  hasPanel: boolean
  onToggleLibrary: () => void
  onBack: () => void
}) {
  const canvas = useCanvas(controller)
  return (
    <AppShellHeader trigger="never">
      <div className="flex min-w-0 flex-1 items-center gap-(--density-8)">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Back to diagrams"
          onClick={onBack}
        >
          {diagramIcons.back}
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
            icon: diagramIcons.undo,
            disabled: !canvas.canUndo,
            onSelect: () => canvas.undo(),
          },
          {
            id: "redo",
            label: "Redo",
            icon: diagramIcons.redo,
            disabled: !canvas.canRedo,
            onSelect: () => canvas.redo(),
          },
          {
            id: "find",
            label: "Find a shape or a command",
            icon: diagramIcons.find,
            onSelect: () => canvas.openSearch(),
          },
        ]}
        menuLabel="Diagram options"
        menu={
          <DropdownMenuGroup>
            <DropdownMenuItem onClick={onToggleLibrary}>
              {diagramIcons.shapes}
              {isLibraryOpen ? "Hide shapes" : "Show shapes"}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => void canvas.layout()}>
              {diagramIcons.tidy}
              Tidy up
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => canvas.runCommand("import")}>
              {diagramIcons.open}
              Open a file…
            </DropdownMenuItem>
          </DropdownMenuGroup>
        }
      />
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button size="sm" disabled={canvas.nodes.length === 0} />}
        >
          {diagramIcons.export}
          Export
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuGroup>
            {FORMATS.map(({ id, label }) => (
              <DropdownMenuItem key={id} onClick={() => canvas.runCommand(id)}>
                {label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      {hasPanel && <AppShellPanelTrigger panel="details" />}
    </AppShellHeader>
  )
}
