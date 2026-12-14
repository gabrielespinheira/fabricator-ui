"use client"

import * as React from "react"
import {
  CircleDashedIcon,
  CircleDotIcon,
  CircleIcon,
  MonitorIcon,
  MoonIcon,
  PaletteIcon,
  SunIcon,
  UserPlusIcon,
} from "lucide-react"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  CommandDialog,
  CommandEmpty,
  CommandFooter,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandItemIcon,
  CommandItemTitle,
  CommandList,
  CommandPage,
  CommandShortcut,
} from "@/styles/base-fabricator/ui/command"

const themes = [
  { name: "Light", icon: SunIcon },
  { name: "Dark", icon: MoonIcon },
  { name: "System", icon: MonitorIcon },
]

const people = [
  {
    name: "Gabriel Espinheira",
    avatar: "https://github.com/gabrielespinheira.png",
  },
  { name: "Pranathi Peri", avatar: "https://github.com/pranathip.png" },
  { name: "Max Leiter", avatar: "https://github.com/maxleiter.png" },
  { name: "Evil Rabbit", avatar: "https://github.com/evilrabbit.png" },
]

const statuses = [
  { name: "Backlog", icon: CircleDashedIcon },
  { name: "In progress", icon: CircleDotIcon },
  { name: "Done", icon: CircleIcon },
]

export function CommandPages() {
  const [open, setOpen] = React.useState(false)
  const [theme, setTheme] = React.useState("System")
  const [assignee, setAssignee] = React.useState<string>()
  const [status, setStatus] = React.useState("In progress")

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        Edit issue
      </Button>
      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        title="Edit issue"
        description="Change the issue's status, assignee or the theme"
      >
        <CommandInput placeholder="Type a command..." />
        <CommandList>
          <CommandEmpty>No matching commands</CommandEmpty>
          <CommandGroup heading="Issue">
            <CommandItem page="status">
              <CommandItemIcon>
                <CircleDotIcon />
              </CommandItemIcon>
              <CommandItemTitle>Change status</CommandItemTitle>
              <CommandShortcut>{status}</CommandShortcut>
            </CommandItem>
            <CommandItem page="assign">
              <CommandItemIcon>
                <UserPlusIcon />
              </CommandItemIcon>
              <CommandItemTitle>Assign to...</CommandItemTitle>
              {assignee ? <CommandShortcut>{assignee}</CommandShortcut> : null}
            </CommandItem>
          </CommandGroup>
          <CommandGroup heading="Preferences">
            <CommandItem page="theme">
              <CommandItemIcon>
                <PaletteIcon />
              </CommandItemIcon>
              <CommandItemTitle>Change theme</CommandItemTitle>
              <CommandShortcut>{theme}</CommandShortcut>
            </CommandItem>
          </CommandGroup>

          <CommandPage name="status" title="Status" icon={<CircleDotIcon />}>
            {statuses.map((item) => (
              <CommandItem
                key={item.name}
                data-checked={item.name === status}
                onSelect={() => {
                  setStatus(item.name)
                  setOpen(false)
                }}
              >
                <CommandItemIcon>
                  <item.icon />
                </CommandItemIcon>
                <CommandItemTitle>{item.name}</CommandItemTitle>
              </CommandItem>
            ))}
          </CommandPage>
          <CommandPage name="assign" title="Assign to" icon={<UserPlusIcon />}>
            <CommandGroup heading="People">
              {people.map((person) => (
                <CommandItem
                  key={person.name}
                  data-checked={person.name === assignee}
                  onSelect={() => {
                    setAssignee(person.name)
                    setOpen(false)
                  }}
                >
                  <CommandItemIcon>
                    <img src={person.avatar} alt="" />
                  </CommandItemIcon>
                  <CommandItemTitle>{person.name}</CommandItemTitle>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandPage>
          <CommandPage name="theme" title="Theme" icon={<PaletteIcon />}>
            {themes.map((item) => (
              <CommandItem
                key={item.name}
                data-checked={item.name === theme}
                onSelect={() => {
                  setTheme(item.name)
                  setOpen(false)
                }}
              >
                <CommandItemIcon>
                  <item.icon />
                </CommandItemIcon>
                <CommandItemTitle>{item.name}</CommandItemTitle>
              </CommandItem>
            ))}
          </CommandPage>
        </CommandList>
        <CommandFooter />
      </CommandDialog>
    </>
  )
}
