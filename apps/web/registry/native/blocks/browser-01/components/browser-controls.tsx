import * as React from "react"
import { IconProvider } from "@fabricator-ui/icons-react-native"
import { Directory, File, Paths } from "expo-file-system"
import { Platform, Share, type TextInput } from "react-native"
import { useCSSVariable } from "uniwind"

import type { SaveFile } from "@/registry/bases/__base__/blocks/browser-01/hooks/use-browser"
import { getFullAddress } from "@/registry/bases/__base__/blocks/browser-01/lib/browser-address-model"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { useAppShell } from "@/registry/native/ui/app-shell"
import { Button } from "@/registry/native/ui/button"
import {
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
} from "@/registry/native/ui/context-menu"
import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from "@/registry/native/ui/dropdown-menu"
import { Input } from "@/registry/native/ui/input"
import { toast } from "@/registry/native/ui/sonner"
import { TextStyle } from "@/registry/native/ui/text"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/registry/native/ui/tooltip"

/** A short report of what just happened, with a way back. */
export function notifyBrowser(
  message: string,
  action?: { label: string; onSelect: () => void }
) {
  toast(
    message,
    action && { action: { label: action.label, onPress: action.onSelect } }
  )
}

/** Downloads a file into the app, then asks where it goes. */
export const saveFile: SaveFile = async ({ address, name }, onProgress) => {
  const file = await File.downloadFileAsync(
    getFullAddress(address),
    new File(Paths.cache, name),
    {
      idempotent: true,
      onProgress: ({ bytesWritten, totalBytes }) => {
        if (totalBytes > 0) onProgress(Math.min(bytesWritten / totalBytes, 1))
      },
    }
  )
  if (Platform.OS === "ios") {
    // It's here already. The sheet has Save to Files, AirDrop and every app
    // that takes it, and closing it is no failure.
    Share.share({ url: file.uri }).catch(() => {})
    return
  }
  // Android's share sheet takes no files from React Native: it asks for the
  // folder instead. Without one there is nowhere the file could be found.
  await file.copy(await Directory.pickDirectoryAsync())
}

/** An icon beside text, where nothing sizes it. */
export function BrowserIcon({ children }: { children: React.ReactNode }) {
  const size = parseNumber(useCSSVariable("--density-icon-16"), 16)
  return <IconProvider size={size}>{children}</IconProvider>
}

/** An icon button, named by a tooltip on a long press. */
export function BrowserIconButton({
  label,
  size,
  isQuiet = false,
  children,
  ...props
}: Omit<React.ComponentProps<typeof Button>, "accessibilityLabel"> & {
  label: string
  isQuiet?: boolean
}) {
  const shell = useAppShell()
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            // A phone's controls take a thumb's target.
            size={size ?? (shell.size === "phone" ? "icon" : "icon-sm")}
            accessibilityLabel={label}
            {...props}
          />
        }
      >
        {isQuiet ? (
          <TextStyle className="text-muted-foreground">{children}</TextStyle>
        ) : (
          children
        )}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

/** How long a menu takes to leave. The keyboard can't rise until it has. */
const MENU_EXIT = 400

/**
 * Focuses a field once it's there, with its text selected if the field asks
 * for that. `autoFocus` would put the cursor at the end of it instead.
 */
export function useFocusOnMount(isFromMenu = false) {
  const field = React.useRef<React.ComponentRef<typeof TextInput>>(null)
  React.useEffect(() => {
    const timer = setTimeout(
      () => field.current?.focus(),
      isFromMenu ? MENU_EXIT : 0
    )
    return () => clearTimeout(timer)
  }, [isFromMenu])
  return field
}

/** A name being typed over its own row. Leaving it keeps what's there. */
export function NameField({
  label,
  value,
  isFromMenu,
  onDone,
}: {
  label: string
  value: string
  isFromMenu: boolean
  onDone: (name: string) => void
}) {
  const field = useFocusOnMount(isFromMenu)
  const text = React.useRef(value)
  const isOver = React.useRef(false)
  const finish = () => {
    // Pressing Done also takes the focus away.
    if (isOver.current) return
    isOver.current = true
    onDone(text.current)
  }
  return (
    <Input
      ref={field}
      selectTextOnFocus
      accessibilityLabel={label}
      defaultValue={value}
      returnKeyType="done"
      onChangeText={(next) => {
        text.current = next
      }}
      onBlur={finish}
      onSubmitEditing={finish}
    />
  )
}

export type MenuEntry = {
  id: string
  label: string
  icon?: React.ReactNode
  isDisabled?: boolean
  /** Starts a new group. */
  isFirst?: boolean
  onSelect?: () => void
  entries?: readonly MenuEntry[]
}

const DROPDOWN = {
  Group: DropdownMenuGroup,
  Item: DropdownMenuItem,
  Separator: DropdownMenuSeparator,
  Sub: DropdownMenuSub,
  SubTrigger: DropdownMenuSubTrigger,
  SubContent: DropdownMenuSubContent,
}
const CONTEXT = {
  Group: ContextMenuGroup,
  Item: ContextMenuItem,
  Separator: ContextMenuSeparator,
  Sub: ContextMenuSub,
  SubTrigger: ContextMenuSubTrigger,
  SubContent: ContextMenuSubContent,
}

/** One list for a row's ⋯ button and for a tile's long press. */
export function MenuEntries({
  entries,
  kind,
}: {
  entries: readonly MenuEntry[]
  kind: "dropdown" | "context"
}) {
  const parts = kind === "dropdown" ? DROPDOWN : CONTEXT
  const groups: MenuEntry[][] = []
  for (const entry of entries) {
    if (entry.isFirst || !groups.length) groups.push([])
    groups.at(-1)?.push(entry)
  }
  return groups.map((group, index) => (
    <React.Fragment key={group[0]?.id}>
      {index > 0 ? <parts.Separator /> : null}
      <parts.Group>
        {group.map((entry) =>
          entry.entries ? (
            <parts.Sub key={entry.id}>
              <parts.SubTrigger>
                {entry.icon}
                {entry.label}
              </parts.SubTrigger>
              <parts.SubContent>
                <MenuEntries entries={entry.entries} kind={kind} />
              </parts.SubContent>
            </parts.Sub>
          ) : (
            <parts.Item
              key={entry.id}
              disabled={entry.isDisabled}
              onPress={entry.onSelect}
            >
              {entry.icon}
              {entry.label}
            </parts.Item>
          )
        )}
      </parts.Group>
    </React.Fragment>
  ))
}
