"use client"

import { boardIcons } from "@/registry/bases/__base__/blocks/whiteboard-01/components/whiteboard-icons"
import {
  AppShellHeader,
  AppShellHeaderActions,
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

/** The files a board leaves in, by the id of the export kit's command. */
const FORMATS = [
  { id: "export-png", label: "PNG picture" },
  { id: "export-svg", label: "SVG picture" },
  { id: "export-json", label: "Canvas file" },
]

/** Back to the list, the board's name, history, and the ways out of it. */
export function WhiteboardHeader({
  canvas: controller,
  name,
  onBack,
}: {
  canvas: CanvasController
  name: string
  onBack: () => void
}) {
  const canvas = useCanvas(controller)
  return (
    <AppShellHeader trigger="never">
      <div className="flex min-w-0 flex-1 items-center gap-(--density-8)">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Back to boards"
          onClick={onBack}
        >
          {boardIcons.back}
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
            icon: boardIcons.undo,
            disabled: !canvas.canUndo,
            onSelect: () => canvas.undo(),
          },
          {
            id: "redo",
            label: "Redo",
            icon: boardIcons.redo,
            disabled: !canvas.canRedo,
            onSelect: () => canvas.redo(),
          },
          {
            id: "find",
            label: "Find on the board",
            icon: boardIcons.find,
            onSelect: () => canvas.openSearch(),
          },
          {
            id: "open",
            label: "Open a file",
            icon: boardIcons.open,
            onSelect: () => canvas.runCommand("import"),
          },
        ]}
        menuLabel="Board options"
      />
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button size="sm" disabled={canvas.nodes.length === 0} />}
        >
          {boardIcons.export}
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
    </AppShellHeader>
  )
}
