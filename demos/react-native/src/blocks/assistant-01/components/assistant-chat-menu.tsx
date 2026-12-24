// What can be done to a chat, in the menu its title opens.
import {
  DownloadIcon,
  PencilIcon,
  PinIcon,
  ShareIcon,
  Trash2Icon,
} from "@fabricator-ui/icons-react-native"

import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/registry/native/ui/dropdown-menu"

export type AssistantChatMenuProps = {
  isPinned: boolean
  onRename: () => void
  onTogglePin: () => void
  onShare: () => void
  onExport: () => void
  onDelete: () => void
}

export function AssistantChatMenu({
  isPinned,
  onRename,
  onTogglePin,
  onShare,
  onExport,
  onDelete,
}: AssistantChatMenuProps) {
  return (
    <>
      <DropdownMenuGroup>
        <DropdownMenuItem onPress={onRename}>
          <PencilIcon />
          Rename…
        </DropdownMenuItem>
        <DropdownMenuItem onPress={onTogglePin}>
          <PinIcon />
          {isPinned ? "Unpin" : "Pin"}
        </DropdownMenuItem>
        <DropdownMenuItem onPress={onShare}>
          <ShareIcon />
          Share link
        </DropdownMenuItem>
        <DropdownMenuItem onPress={onExport}>
          <DownloadIcon />
          Export as Markdown
        </DropdownMenuItem>
      </DropdownMenuGroup>
      <DropdownMenuSeparator />
      <DropdownMenuGroup>
        <DropdownMenuItem variant="destructive" onPress={onDelete}>
          <Trash2Icon />
          Delete chat…
        </DropdownMenuItem>
      </DropdownMenuGroup>
    </>
  )
}
