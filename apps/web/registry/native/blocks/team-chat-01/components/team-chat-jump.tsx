import * as React from "react"
import {
  HashIcon,
  LockIcon,
  SearchIcon,
} from "@fabricator-ui/icons-react-native"

import { useTeamChatContext } from "@/registry/bases/__base__/blocks/team-chat-01/hooks/use-team-chat-screen"
import { PEOPLE } from "@/registry/bases/__base__/blocks/team-chat-01/lib/team-chat-data"
import {
  getBadge,
  getContact,
  getUnread,
  type Room,
  searchRooms,
} from "@/registry/bases/__base__/blocks/team-chat-01/lib/team-chat-model"
import { TeamChatAvatar } from "@/registry/native/blocks/team-chat-01/components/team-chat-people"
import { Button } from "@/registry/native/ui/button"
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandItemContent,
  CommandItemDescription,
  CommandItemIcon,
  CommandItemTitle,
  CommandList,
  CommandShortcut,
} from "@/registry/native/ui/command"

function RoomRow({ room, onSelect }: { room: Room; onSelect: () => void }) {
  const contact = getContact(room, PEOPLE)
  const badge = getBadge(room)
  const hasNews = !room.isMuted && getUnread(room).length > 0
  return (
    <CommandItem value={room.id} onSelect={onSelect}>
      <CommandItemIcon>
        {contact ? (
          <TeamChatAvatar person={contact} size="sm" />
        ) : room.isPrivate ? (
          <LockIcon />
        ) : (
          <HashIcon />
        )}
      </CommandItemIcon>
      <CommandItemContent>
        <CommandItemTitle>{room.name}</CommandItemTitle>
        <CommandItemDescription>
          {contact?.title ?? room.topic}
        </CommandItemDescription>
      </CommandItemContent>
      {hasNews ? (
        <CommandShortcut>{badge > 0 ? `${badge} new` : "New"}</CommandShortcut>
      ) : null}
    </CommandItem>
  )
}

/** Any room in a few letters, those with news first. */
export function TeamChatJump({
  isOpen,
  onOpenChange,
}: {
  isOpen: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { state, openRoom } = useTeamChatContext()
  const [query, setQuery] = React.useState("")
  const rooms = searchRooms(state.rooms, PEOPLE, query)
  const change = (open: boolean) => {
    onOpenChange(open)
    if (!open) setQuery("")
  }
  return (
    <CommandDialog
      open={isOpen}
      onOpenChange={change}
      title="Jump to"
      description="Find a channel or a person."
    >
      {/* The model filters, and puts rooms with news first. */}
      <Command
        shouldFilter={false}
        label="Jump to"
        className="h-auto bg-transparent"
      >
        <CommandInput
          placeholder="A channel or a person"
          value={query}
          onValueChange={setQuery}
          autoFocus
        />
        <CommandList>
          <CommandEmpty>{`No channel or person called “${query}”.`}</CommandEmpty>
          {rooms.length > 0 ? (
            <CommandGroup heading={query ? "Results" : "Unread and recent"}>
              {rooms.map((room) => (
                <RoomRow
                  key={room.id}
                  room={room}
                  onSelect={() => {
                    openRoom(room.id)
                    change(false)
                  }}
                />
              ))}
            </CommandGroup>
          ) : null}
        </CommandList>
      </Command>
    </CommandDialog>
  )
}

/** The phone's way into it. */
export function TeamChatJumpButton({ onPress }: { onPress: () => void }) {
  return (
    <Button
      variant="ghost"
      size="icon"
      accessibilityLabel="Jump to…"
      onPress={onPress}
    >
      <SearchIcon />
    </Button>
  )
}
