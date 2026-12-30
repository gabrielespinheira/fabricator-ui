import {
  ArrowLeftIcon,
  CodeXmlIcon,
  ContrastIcon,
  DownloadIcon,
  PlayIcon,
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
  DropdownMenuCheckboxItem,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/registry/native/ui/dropdown-menu"
import { Text } from "@/registry/native/ui/text"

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
  onBack?: () => void
}) {
  const canvas = useCanvas(controller)
  const isPhone = useAppShell().size === "phone"
  const hasScreens = canvas.nodes.some(({ type }) => type === "screen")
  return (
    <AppShellHeader trigger="never">
      <View className="min-w-0 flex-1 flex-row items-center gap-(--density-8)">
        <Button
          variant="ghost"
          size={isPhone ? "icon" : "icon-sm"}
          accessibilityLabel="Back to wireframes"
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
            label: "Find a screen or a command",
            icon: SearchIcon,
            onSelect: () => canvas.openSearch(),
          },
          {
            id: "code",
            label: "Show the code",
            icon: CodeXmlIcon,
            disabled: !hasScreens,
            onSelect: onShowCode,
          },
        ]}
        menuLabel="Wireframe options"
        menu={
          <>
            <DropdownMenuGroup>
              <DropdownMenuItem onPress={onToggleLibrary}>
                <ShapesIcon />
                {isLibraryOpen ? "Hide elements" : "Show elements"}
              </DropdownMenuItem>
              <DropdownMenuCheckboxItem
                checked={canvas.getToolSettings("screen")?.greyscale === true}
                onCheckedChange={() => canvas.runCommand("greyscale")}
              >
                <ContrastIcon />
                Greyscale
              </DropdownMenuCheckboxItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem
                onPress={() => canvas.runCommand("export-json")}
              >
                <DownloadIcon />
                Save a file
              </DropdownMenuItem>
              {/* Android's share sheet takes text, not a picture. */}
              {Platform.OS !== "android" && (
                <DropdownMenuItem
                  onPress={() => canvas.runCommand("export-png")}
                >
                  <DownloadIcon />
                  Save a picture
                </DropdownMenuItem>
              )}
            </DropdownMenuGroup>
          </>
        }
      />
      <Button size="sm" disabled={!hasScreens} onPress={onPlay}>
        <PlayIcon />
        Play
      </Button>
      {hasPanel && <AppShellPanelTrigger panel="details" />}
    </AppShellHeader>
  )
}
