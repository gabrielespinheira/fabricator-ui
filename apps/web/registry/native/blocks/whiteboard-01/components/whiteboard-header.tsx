import {
  ArrowLeftIcon,
  DownloadIcon,
  Redo2Icon,
  SearchIcon,
  Undo2Icon,
} from "@fabricator-ui/icons-react-native"
import { Platform, View } from "react-native"

import {
  AppShellHeader,
  AppShellHeaderActions,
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
 * The files a board leaves in, by the id of the export kit's command, for the
 * share sheet. Android's takes text, not a picture.
 */
const FORMATS = [
  { id: "export-png", label: "PNG picture", isPicture: true },
  { id: "export-svg", label: "SVG picture" },
  { id: "export-json", label: "Canvas file" },
].filter(({ isPicture }) => !isPicture || Platform.OS !== "android")

/** Back to the list, the board's name, history, and the ways out of it. */
export function WhiteboardHeader({
  canvas: controller,
  name,
  onBack,
}: {
  canvas: CanvasController
  name: string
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
          accessibilityLabel="Back to boards"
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
            label: "Find on the board",
            icon: SearchIcon,
            onSelect: () => canvas.openSearch(),
          },
        ]}
        menuLabel="Board options"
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
    </AppShellHeader>
  )
}
