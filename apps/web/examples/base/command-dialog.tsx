"use client"

import * as React from "react"
import {
  AppWindowIcon,
  CalendarIcon,
  FilePlusIcon,
  FolderOpenIcon,
  MailIcon,
  MusicIcon,
  NotebookPenIcon,
  SearchIcon,
  SettingsIcon,
  ShareIcon,
} from "lucide-react"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  CommandDialog,
  CommandEmpty,
  CommandFooter,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandItemContent,
  CommandItemDescription,
  CommandItemIcon,
  CommandItemTitle,
  CommandList,
  CommandShortcut,
} from "@/styles/base-fabricator/ui/command"
import { Kbd, KbdGroup } from "@/styles/base-fabricator/ui/kbd"

const apps = [
  { name: "Calendar", detail: "Three events today", icon: CalendarIcon },
  { name: "Mail", detail: "12 unread", icon: MailIcon },
  { name: "Notes", detail: "Edited 5 minutes ago", icon: NotebookPenIcon },
  { name: "Music", detail: "Paused", icon: MusicIcon },
]

const actions = [
  { name: "New document", keys: ["⌘", "N"], icon: FilePlusIcon },
  { name: "Open file", keys: ["⌘", "O"], icon: FolderOpenIcon },
  { name: "Share", keys: ["⌘", "⇧", "S"], icon: ShareIcon },
  { name: "Settings", keys: ["⌘", ","], icon: SettingsIcon },
]

export function CommandDialogDemo() {
  const [open, setOpen] = React.useState(false)

  React.useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.key === "k" && (event.metaKey || event.ctrlKey)) {
        if (event.defaultPrevented) return
        event.preventDefault()
        if (!event.repeat) setOpen((open) => !open)
      }
    }
    // Capture Ctrl+K before cmdk handles it as keyboard navigation.
    document.addEventListener("keydown", down, true)
    return () => document.removeEventListener("keydown", down, true)
  }, [])

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <SearchIcon data-icon="inline-start" />
        Open launcher
        <KbdGroup className="ms-2">
          <Kbd>⌘</Kbd>
          <Kbd>K</Kbd>
        </KbdGroup>
      </Button>
      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        title="Launcher"
        description="Open an app or run an action"
      >
        <CommandInput placeholder="Search apps and actions..." />
        <CommandList>
          <CommandEmpty description="Try an app name such as Mail or Notes.">
            Nothing matches that search
          </CommandEmpty>
          <CommandGroup heading="Apps">
            {apps.map((app) => (
              <CommandItem key={app.name} onSelect={() => setOpen(false)}>
                <CommandItemIcon>
                  <app.icon />
                </CommandItemIcon>
                <CommandItemContent>
                  <CommandItemTitle>{app.name}</CommandItemTitle>
                  <CommandItemDescription>{app.detail}</CommandItemDescription>
                </CommandItemContent>
                <CommandShortcut>Application</CommandShortcut>
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandGroup heading="Actions">
            {actions.map((action) => (
              <CommandItem key={action.name} onSelect={() => setOpen(false)}>
                <CommandItemIcon>
                  <action.icon />
                </CommandItemIcon>
                <CommandItemTitle>{action.name}</CommandItemTitle>
                <CommandShortcut keys={action.keys} />
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
        <CommandFooter>
          <AppWindowIcon className="size-(--density-icon-14)" />
          Launcher
        </CommandFooter>
      </CommandDialog>
    </>
  )
}
