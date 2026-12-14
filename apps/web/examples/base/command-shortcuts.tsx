"use client"

import * as React from "react"
import {
  ArchiveIcon,
  CopyIcon,
  PencilIcon,
  ShareIcon,
  StarIcon,
  Trash2Icon,
} from "lucide-react"

import {
  Command,
  CommandEmpty,
  CommandFooter,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/styles/base-fabricator/ui/command"

const groups = [
  {
    heading: "Document",
    actions: [
      { name: "Rename", keys: ["F2"], icon: PencilIcon },
      { name: "Duplicate", keys: ["⌘", "D"], icon: CopyIcon },
      { name: "Add to favourites", keys: ["⌘", "⇧", "F"], icon: StarIcon },
      { name: "Share", keys: ["⌘", "⇧", "S"], icon: ShareIcon },
    ],
  },
  {
    heading: "Danger zone",
    actions: [
      { name: "Archive", keys: ["⌘", "E"], icon: ArchiveIcon },
      { name: "Delete", keys: ["⌘", "⌫"], icon: Trash2Icon },
    ],
  },
]

export function CommandWithShortcuts() {
  const [last, setLast] = React.useState<string>()

  return (
    <Command className="max-w-xl shadow-surface-3">
      <CommandInput placeholder="Run an action..." />
      <CommandList>
        <CommandEmpty>No matching actions</CommandEmpty>
        {groups.map((group, index) => (
          <React.Fragment key={group.heading}>
            {index > 0 ? <CommandSeparator /> : null}
            <CommandGroup heading={group.heading}>
              {group.actions.map((action) => (
                <CommandItem
                  key={action.name}
                  onSelect={() => setLast(action.name)}
                >
                  <action.icon />
                  <span>{action.name}</span>
                  <CommandShortcut keys={action.keys} />
                </CommandItem>
              ))}
            </CommandGroup>
          </React.Fragment>
        ))}
      </CommandList>
      <CommandFooter>{last ? `Ran ${last}` : "Quarterly report"}</CommandFooter>
    </Command>
  )
}
