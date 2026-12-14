"use client"

import * as React from "react"
import {
  ClockIcon,
  FileTextIcon,
  LayoutDashboardIcon,
  SettingsIcon,
  UsersIcon,
} from "lucide-react"

import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandItemContent,
  CommandItemDescription,
  CommandItemIcon,
  CommandItemTitle,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/styles/base-fabricator/ui/command"

const pages = [
  { name: "Dashboard", icon: LayoutDashboardIcon },
  { name: "Team", icon: UsersIcon },
  { name: "Settings", icon: SettingsIcon },
]

const initialRecent = [
  { name: "Quarterly report", where: "Docs", when: "2m" },
  { name: "Release checklist", where: "Docs", when: "1h" },
  { name: "Design review notes", where: "Meetings", when: "Yesterday" },
]

export function CommandRecent() {
  const [recent, setRecent] = React.useState(initialRecent)

  // Opening an item moves it to the top of Recent.
  const open = (name: string, where: string) =>
    setRecent((items) => [
      { name, where, when: "Now" },
      ...items.filter((item) => item.name !== name).slice(0, 4),
    ])

  return (
    <Command className="max-w-xl shadow-surface-3">
      <CommandInput placeholder="Jump to a page or document..." />
      <CommandList>
        <CommandEmpty>No matching pages</CommandEmpty>
        <CommandGroup heading="Recent">
          {recent.map((item) => (
            <CommandItem
              key={item.name}
              onSelect={() => open(item.name, item.where)}
            >
              <CommandItemIcon>
                <FileTextIcon />
              </CommandItemIcon>
              <CommandItemContent>
                <CommandItemTitle>{item.name}</CommandItemTitle>
                <CommandItemDescription>{item.where}</CommandItemDescription>
              </CommandItemContent>
              <CommandShortcut className="tabular-nums">
                <ClockIcon className="size-(--density-icon-12)" />
                {item.when}
              </CommandShortcut>
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Pages">
          {pages.map((page) => (
            <CommandItem
              key={page.name}
              onSelect={() => open(page.name, "Page")}
            >
              <page.icon />
              <span>{page.name}</span>
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </Command>
  )
}
