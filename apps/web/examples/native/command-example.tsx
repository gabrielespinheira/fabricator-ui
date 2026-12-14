import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import {
  CalculatorIcon,
  CalendarIcon,
  CircleDotIcon,
  CreditCardIcon,
  MonitorIcon,
  MoonIcon,
  PaletteIcon,
  SettingsIcon,
  SmileIcon,
  SunIcon,
  UserIcon,
} from "@fabricator-ui/icons-react-native"

import { Button } from "@/registry/native/ui/button"
import {
  Command,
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
  CommandLoading,
  CommandPage,
  CommandSeparator,
  CommandShortcut,
} from "@/registry/native/ui/command"
import { Text } from "@/registry/native/ui/text"

function CommandMenu() {
  return (
    <>
      <CommandInput placeholder="Type a command or search..." />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>
        <CommandGroup heading="Suggestions">
          <CommandItem>
            <CalendarIcon />
            <Text>Calendar</Text>
          </CommandItem>
          <CommandItem>
            <SmileIcon />
            <Text>Search Emoji</Text>
          </CommandItem>
          <CommandItem disabled>
            <CalculatorIcon />
            <Text>Calculator</Text>
          </CommandItem>
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Settings">
          <CommandItem value="Profile">
            <UserIcon />
            <Text>Profile</Text>
            <CommandShortcut keys={["⌘", "P"]} />
          </CommandItem>
          <CommandItem value="Billing" keywords={["invoices", "payment"]}>
            <CreditCardIcon />
            <Text>Billing</Text>
            <CommandShortcut keys={["⌘", "B"]} />
          </CommandItem>
          <CommandItem value="Settings">
            <SettingsIcon />
            <Text>Settings</Text>
            <CommandShortcut keys={["⌘", "S"]} />
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </>
  )
}

const THEMES = [
  { name: "Light", icon: SunIcon },
  { name: "Dark", icon: MoonIcon },
  { name: "System", icon: MonitorIcon },
]

function CommandPages({
  theme,
  onTheme,
}: {
  theme: string
  onTheme: (theme: string) => void
}) {
  const [status, setStatus] = React.useState("In progress")
  return (
    <>
      <CommandInput placeholder="Type a command..." />
      <CommandList>
        <CommandEmpty description="Try status or theme.">
          No matching commands
        </CommandEmpty>
        <CommandGroup heading="Issue">
          <CommandItem page="status">
            <CommandItemIcon>
              <CircleDotIcon />
            </CommandItemIcon>
            <CommandItemContent>
              <CommandItemTitle>Change status</CommandItemTitle>
              <CommandItemDescription>{status}</CommandItemDescription>
            </CommandItemContent>
          </CommandItem>
          <CommandItem page="theme">
            <CommandItemIcon>
              <PaletteIcon />
            </CommandItemIcon>
            <CommandItemTitle>Change theme</CommandItemTitle>
            <CommandShortcut>{theme}</CommandShortcut>
          </CommandItem>
        </CommandGroup>
        <CommandPage name="status" title="Status" icon={<CircleDotIcon />}>
          {["Backlog", "In progress", "Done"].map((name) => (
            <CommandItem
              key={name}
              data-checked={status === name}
              onSelect={setStatus}
            >
              {name}
            </CommandItem>
          ))}
        </CommandPage>
        <CommandPage name="theme" title="Theme" icon={<PaletteIcon />}>
          {THEMES.map((item) => (
            <CommandItem
              key={item.name}
              value={item.name}
              data-checked={theme === item.name}
              onSelect={onTheme}
            >
              <CommandItemIcon>
                <item.icon />
              </CommandItemIcon>
              <CommandItemTitle>{item.name}</CommandItemTitle>
            </CommandItem>
          ))}
        </CommandPage>
      </CommandList>
      <CommandFooter>
        <Text>Issue 128</Text>
      </CommandFooter>
    </>
  )
}

function CommandExample() {
  const [isOpen, setIsOpen] = React.useState(false)
  const [search, setSearch] = React.useState("cal")
  const [picked, setPicked] = React.useState("Nothing yet")
  const [theme, setTheme] = React.useState("System")
  const [isPagesOpen, setIsPagesOpen] = React.useState(false)
  const [isLoading, setIsLoading] = React.useState(true)
  return (
    <ExampleWrapper>
      <Example title="Default" className="items-stretch p-0">
        <Command className="h-auto">
          <CommandMenu />
        </Command>
      </Example>
      <Example title="Dialog, open from state">
        <Button variant="outline" onPress={() => setIsOpen(true)}>
          Open the menu
        </Button>
        <CommandDialog open={isOpen} onOpenChange={setIsOpen}>
          <CommandMenu />
        </CommandDialog>
      </Example>
      <Example title="Sub-commands" className="items-stretch p-0">
        <Command className="h-auto">
          <CommandPages theme={theme} onTheme={setTheme} />
        </Command>
      </Example>
      <Example title="Sub-commands in a dialog">
        <Button variant="outline" onPress={() => setIsPagesOpen(true)}>
          Edit issue
        </Button>
        <CommandDialog open={isPagesOpen} onOpenChange={setIsPagesOpen}>
          <CommandPages theme={theme} onTheme={setTheme} />
        </CommandDialog>
      </Example>
      <Example title="Loading" className="items-stretch p-0">
        <Command className="h-auto" loading={isLoading} shouldFilter={false}>
          <CommandInput placeholder="Search docs..." />
          <CommandList>
            <CommandLoading />
            <CommandEmpty description="Nothing matches yet.">
              No results
            </CommandEmpty>
          </CommandList>
          <CommandFooter>
            <Text onPress={() => setIsLoading((value) => !value)}>
              {isLoading ? "Searching... (tap to stop)" : "Tap to search again"}
            </Text>
          </CommandFooter>
        </Command>
      </Example>
      <Example title="Small" className="items-stretch p-0">
        <Command className="h-auto" size="sm">
          <CommandInput placeholder="Pick a theme..." />
          <CommandList>
            {THEMES.map((item) => (
              <CommandItem
                key={item.name}
                data-checked={theme === item.name}
                onSelect={setTheme}
              >
                {item.name}
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </Example>
      <Example title="Controlled search" className="items-stretch p-0">
        <Command className="h-auto">
          <CommandInput value={search} onValueChange={setSearch} />
          <CommandList>
            <CommandEmpty>No results found.</CommandEmpty>
            <CommandItem onSelect={setPicked}>Calendar</CommandItem>
            <CommandItem onSelect={setPicked}>Calculator</CommandItem>
            <CommandItem onSelect={setPicked}>Profile</CommandItem>
          </CommandList>
        </Command>
        <Text className="px-4 pb-4 text-muted-foreground">{picked}</Text>
      </Example>
      <Example title="Checked items" className="items-stretch p-0">
        <Command className="h-auto">
          <CommandList>
            <CommandGroup heading="Theme">
              {["Light", "Dark", "System"].map((name) => (
                <CommandItem
                  key={name}
                  data-checked={theme === name}
                  onSelect={setTheme}
                >
                  {name}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </Example>
      <Example title="Filtering off" className="items-stretch p-0">
        <Command className="h-auto" shouldFilter={false}>
          <CommandInput placeholder="This list ignores the search" />
          <CommandList>
            <CommandItem>Always shown</CommandItem>
            <CommandItem disabled>Disabled</CommandItem>
          </CommandList>
        </Command>
      </Example>
    </ExampleWrapper>
  )
}

export { CommandExample }
