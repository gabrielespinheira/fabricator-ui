import {
  ArrowLeftIcon,
  DownloadIcon,
  NetworkIcon,
  Redo2Icon,
  SearchIcon,
  ShapesIcon,
  Undo2Icon,
} from "@fabricator-ui/icons-react-native"
import { Platform, View } from "react-native"

import {
  AppShellHeader,
  AppShellHeaderActions,
  AppShellPanelTrigger,
  useAppShell,
} from "@/registry/native/ui/app-shell"
import { Button } from "@/registry/native/ui/button"
import { type CanvasController, useCanvas } from "@/registry/native/ui/canvas"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/registry/native/ui/dropdown-menu"
import { Text } from "@/registry/native/ui/text"

/**
 * The files a diagram leaves in, by the id of the export kit's command, for
 * the share sheet. Android's takes text, not a picture.
 */
const FORMATS = [
  { id: "export-png", label: "PNG picture", isPicture: true },
  { id: "export-svg", label: "SVG picture" },
  { id: "export-mermaid", label: "Mermaid" },
  { id: "export-json-canvas", label: "JSON Canvas" },
  { id: "export-json", label: "Canvas file" },
].filter(({ isPicture }) => !isPicture || Platform.OS !== "android")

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
  onBack?: () => void
}) {
  const canvas = useCanvas(controller)
  const isPhone = useAppShell().size === "phone"
  return (
    <AppShellHeader trigger="never">
      <View className="min-w-0 flex-1 flex-row items-center gap-(--density-8)">
        <Button
          variant="ghost"
          size={isPhone ? "icon" : "icon-sm"}
          accessibilityLabel="Back to diagrams"
          onPress={onBack}
        >
          <ArrowLeftIcon />
        </Button>
        <Text
          role="heading"
          weight="semibold"
          numberOfLines={1}
          className="min-w-0 shrink"
        >
          {name}
        </Text>
      </View>
      <AppShellHeaderActions
        actions={[
          {
            id: "undo",
            label: "Undo",
            icon: Undo2Icon,
            disabled: !canvas.canUndo,
            onSelect: () => canvas.undo(),
          },
          {
            id: "redo",
            label: "Redo",
            icon: Redo2Icon,
            disabled: !canvas.canRedo,
            onSelect: () => canvas.redo(),
          },
          {
            id: "find",
            label: "Find a shape or a command",
            icon: SearchIcon,
            onSelect: () => canvas.openSearch(),
          },
        ]}
        menuLabel="Diagram options"
        menu={
          <DropdownMenuGroup>
            <DropdownMenuItem onPress={onToggleLibrary}>
              <ShapesIcon />
              {isLibraryOpen ? "Hide shapes" : "Show shapes"}
            </DropdownMenuItem>
            <DropdownMenuItem onPress={() => void canvas.layout()}>
              <NetworkIcon />
              Tidy up
            </DropdownMenuItem>
          </DropdownMenuGroup>
        }
      />
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button size="sm" disabled={canvas.nodes.length === 0} />}
        >
          <DownloadIcon />
          Export
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuGroup>
            {FORMATS.map(({ id, label }) => (
              <DropdownMenuItem key={id} onPress={() => canvas.runCommand(id)}>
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
