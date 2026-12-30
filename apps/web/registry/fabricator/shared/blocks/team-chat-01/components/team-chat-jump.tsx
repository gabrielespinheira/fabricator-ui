"use client"

import * as React from "react"

import {
  ChannelIcon,
  FindIcon,
  PrivateIcon,
} from "@/registry/bases/__base__/blocks/team-chat-01/components/team-chat-icons"
import { TeamChatAvatar } from "@/registry/bases/__base__/blocks/team-chat-01/components/team-chat-people"
import { useTeamChatContext } from "@/registry/bases/__base__/blocks/team-chat-01/hooks/use-team-chat-screen"
import { PEOPLE } from "@/registry/bases/__base__/blocks/team-chat-01/lib/team-chat-data"
import {
  getBadge,
  getContact,
  getUnread,
  searchRooms,
} from "@/registry/bases/__base__/blocks/team-chat-01/lib/team-chat-model"
import { Button } from "@/registry/bases/__base__/ui/button"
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
} from "@/registry/bases/__base__/ui/command"

function JumpDialog({ onClose }: { onClose: () => void }) {
  const { state, openRoom } = useTeamChatContext()
  const [query, setQuery] = React.useState("")
  const rooms = searchRooms(state.rooms, PEOPLE, query)
  return (
    <CommandDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title="Jump to"
      description="Find a channel or a person."
    >
      {/* The model filters, and puts rooms with news first. */}
      <Command shouldFilter={false} label="Jump to">
        <CommandInput
          placeholder="A channel or a person"
          value={query}
          onValueChange={setQuery}
        />
        <CommandList>
          <CommandEmpty>No channel or person called “{query}”.</CommandEmpty>
          {rooms.length > 0 && (
            <CommandGroup heading={query ? "Results" : "Unread and recent"}>
              {rooms.map((room) => {
                const contact = getContact(room, PEOPLE)
                const badge = getBadge(room)
                const hasNews = !room.isMuted && getUnread(room).length > 0
                return (
                  <CommandItem
                    key={room.id}
                    value={room.id}
                    onSelect={() => {
                      openRoom(room.id)
                      onClose()
                    }}
                  >
                    <CommandItemIcon>
                      {contact ? (
                        <TeamChatAvatar person={contact} size="sm" />
                      ) : room.isPrivate ? (
                        <PrivateIcon />
                      ) : (
                        <ChannelIcon />
                      )}
                    </CommandItemIcon>
                    <CommandItemContent>
                      <CommandItemTitle>{room.name}</CommandItemTitle>
                      <CommandItemDescription>
                        {contact?.title ?? room.topic}
                      </CommandItemDescription>
                    </CommandItemContent>
                    {hasNews && (
                      <CommandShortcut>
                        {badge > 0 ? `${badge} new` : "New"}
                      </CommandShortcut>
                    )}
                  </CommandItem>
                )
              })}
            </CommandGroup>
          )}
        </CommandList>
      </Command>
    </CommandDialog>
  )
}

/** Any room in a few keys. It mounts when opened, so it starts over. */
export function TeamChatJump({
  isOpen,
  onClose,
}: {
  isOpen: boolean
  onClose: () => void
}) {
  return isOpen ? <JumpDialog onClose={onClose} /> : null
}

/** The phone's way into it, where there are no keys. */
export function TeamChatJumpButton({ onClick }: { onClick: () => void }) {
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label="Jump to…"
      onClick={onClick}
    >
      <FindIcon />
    </Button>
  )
}
