import {
  CalculatorIcon,
  CalendarIcon,
  CreditCardIcon,
  SettingsIcon,
  SmileIcon,
  UserIcon,
} from "lucide-react"

import {
  Command,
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
  CommandSeparator,
  CommandShortcut,
} from "@/styles/base-fabricator/ui/command"

export function CommandDemo() {
  return (
    <Command className="max-w-xl shadow-surface-3">
      <CommandInput placeholder="Search apps and commands..." />
      <CommandList>
        <CommandEmpty description="Check the spelling, or try a shorter word.">
          No matching commands
        </CommandEmpty>
        <CommandGroup heading="Suggestions">
          <CommandItem>
            <CommandItemIcon>
              <CalendarIcon />
            </CommandItemIcon>
            <CommandItemContent>
              <CommandItemTitle>Calendar</CommandItemTitle>
              <CommandItemDescription>
                Three events today, the first at 10:00
              </CommandItemDescription>
            </CommandItemContent>
          </CommandItem>
          <CommandItem>
            <CommandItemIcon>
              <SmileIcon />
            </CommandItemIcon>
            <CommandItemContent>
              <CommandItemTitle>Search emoji</CommandItemTitle>
              <CommandItemDescription>
                Insert one where the cursor is
              </CommandItemDescription>
            </CommandItemContent>
          </CommandItem>
          <CommandItem disabled>
            <CommandItemIcon>
              <CalculatorIcon />
            </CommandItemIcon>
            <CommandItemContent>
              <CommandItemTitle>Calculator</CommandItemTitle>
              <CommandItemDescription>Not installed</CommandItemDescription>
            </CommandItemContent>
          </CommandItem>
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Settings">
          <CommandItem>
            <UserIcon />
            <span>Profile</span>
            <CommandShortcut keys={["⌘", "P"]} />
          </CommandItem>
          <CommandItem>
            <CreditCardIcon />
            <span>Billing</span>
            <CommandShortcut keys={["⌘", "B"]} />
          </CommandItem>
          <CommandItem>
            <SettingsIcon />
            <span>Settings</span>
            <CommandShortcut keys={["⌘", ","]} />
          </CommandItem>
        </CommandGroup>
      </CommandList>
      <CommandFooter>Fabricator</CommandFooter>
    </Command>
  )
}
