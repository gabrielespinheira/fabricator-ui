// Finds a chat by its title or by what was said in it. The model filters, so
// the command menu doesn't.
import * as React from "react"

import {
  type AssistantChat,
  searchAssistantChats,
} from "@/registry/bases/__base__/blocks/assistant-01/lib/assistant-chat-model"
import { AssistantSearchResult } from "@/registry/native/blocks/assistant-01/components/assistant-search-result"
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/registry/native/ui/command"
import { Text } from "@/registry/native/ui/text"

export type AssistantChatSearchProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  chats: AssistantChat[]
  onSelect: (chatId: string) => void
}

/**
 * Stays mounted, so the dialog animates out; each opening starts the search
 * over, as the website's dialog, mounted only while open, does.
 */
export function AssistantChatSearch({
  open,
  onOpenChange,
  chats,
  onSelect,
}: AssistantChatSearchProps) {
  const [query, setQuery] = React.useState("")
  const [wasOpen, setWasOpen] = React.useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setQuery("")
  }
  const results = searchAssistantChats(chats, query)
  const search = query.trim()

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Search chats"
      description="Find a chat by its name or by what was said in it."
    >
      {/* As the dialog's own Command is: its full height would stretch the
          dialog to the screen's. */}
      <Command
        shouldFilter={false}
        label="Search chats"
        className="h-auto bg-transparent"
      >
        <CommandInput
          placeholder="Search chats"
          value={query}
          onValueChange={setQuery}
          autoFocus
        />
        <CommandList>
          <CommandEmpty>
            <Text>No chats with “{search}”.</Text>
          </CommandEmpty>
          {results.length > 0 ? (
            <CommandGroup heading={search ? "Results" : "Recent"}>
              {results.map(({ chat, snippet }) => (
                <CommandItem
                  key={chat.id}
                  value={chat.id}
                  onSelect={() => {
                    onSelect(chat.id)
                    onOpenChange(false)
                  }}
                >
                  <AssistantSearchResult chat={chat} snippet={snippet} />
                </CommandItem>
              ))}
            </CommandGroup>
          ) : null}
        </CommandList>
      </Command>
    </CommandDialog>
  )
}
