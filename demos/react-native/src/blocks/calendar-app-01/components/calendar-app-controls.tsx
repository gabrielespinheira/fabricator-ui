// The calendar app's controls: choices, menus with their triggers, the date
// picker behind the period's title, and the toasts. The website keeps these in
// one file because their API differs between primitive libraries; here they
// are the native components, with the same props.
import * as React from "react"
import {
  ChevronDownIcon,
  EllipsisIcon,
  PlusIcon,
  type IconProps,
} from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { View } from "react-native"

import { useAppShell } from "@/registry/native/ui/app-shell"
import { Button } from "@/registry/native/ui/button"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/registry/native/ui/dropdown-menu"
import { ChipPaletteProvider } from "@/registry/native/ui/event-calendar-event"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/registry/native/ui/popover"
import { SidebarMenuButton } from "@/registry/native/ui/sidebar"
import { Text, TextStyle } from "@/registry/native/ui/text"
import { toast } from "@/registry/native/ui/toast"
import { ToggleGroup, ToggleGroupItem } from "@/registry/native/ui/toggle-group"

/** One of the icons from @fabricator-ui/icons-react-native. */
export type CalendarAppIcon = React.ComponentType<IconProps>

/**
 * Says where something outside the block would open: an account page, a
 * video call. Each says so, rather than doing nothing, in the stack the
 * calendar's own changes use.
 */
export function notifyCalendarApp(message: string) {
  toast.add({ title: message })
}

/** A phone's controls take a thumb's target, as the website's coarse pointer does. */
export function useIconButtonSize() {
  const { size } = useAppShell()
  return size === "phone" ? "icon" : "icon-sm"
}

/**
 * One of a few short values: the view, your answer. `value` is undefined
 * until something is picked.
 */
export function CalendarAppChoice<TValue extends string>({
  label,
  options,
  value,
  onValueChange,
  className,
}: {
  label: string
  options: readonly { value: TValue; label: string }[]
  value: TValue | undefined
  onValueChange: (value: TValue) => void
  className?: string
}) {
  return (
    <ToggleGroup
      accessibilityLabel={label}
      size="sm"
      spacing={0}
      value={value === undefined ? [] : [value]}
      onValueChange={([next]) => {
        const option = options.find((item) => item.value === next)
        if (option) onValueChange(option.value)
      }}
      className={cn("rounded-(--radius-control) bg-foreground/5", className)}
    >
      {options.map((option) => (
        <ToggleGroupItem
          key={option.value}
          value={option.value}
          className="min-w-0 flex-1"
        >
          <Text numberOfLines={1} weight="regular" tone="default">
            {option.label}
          </Text>
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

export type CalendarAppMenuEntry = {
  id: string
  label: string
  icon: CalendarAppIcon
  /** Last and alone, under a separator. */
  isDestructive?: boolean
  onSelect: () => void
}

/** The rest of the actions on one thing, behind an ellipsis. */
export function CalendarAppMenu({
  label,
  entries,
}: {
  label: string
  entries: CalendarAppMenuEntry[]
}) {
  const size = useIconButtonSize()
  const safe = entries.filter(({ isDestructive }) => !isDestructive)
  const destructive = entries.filter(({ isDestructive }) => isDestructive)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="ghost" size={size} accessibilityLabel={label} />
        }
      >
        <EllipsisIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuGroup>
          {safe.map((entry) => (
            <DropdownMenuItem key={entry.id} onPress={entry.onSelect}>
              <entry.icon />
              {entry.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
        {destructive.length > 0 ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              {destructive.map((entry) => (
                <DropdownMenuItem
                  key={entry.id}
                  variant="destructive"
                  onPress={entry.onSelect}
                >
                  <entry.icon />
                  {entry.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** A value that rests as text and opens the others. */
export function CalendarAppValueMenu({
  label,
  options,
  value,
  onValueChange,
}: {
  label: string
  options: readonly { value: string; label: string }[]
  value: string
  onValueChange: (value: string) => void
}) {
  const current = options.find((option) => option.value === value)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="sm"
            accessibilityLabel={`${label}: ${current?.label ?? ""}`}
            // The value lines up with the other facts' text, as on the website.
            className="-ms-(--density-12) shrink-0"
          />
        }
      >
        {/* A label that may shrink loses its last word to the trigger's measure. */}
        <Text className="shrink-0 text-foreground">{current?.label}</Text>
        <View className="shrink-0">
          <TextStyle className="text-muted-foreground">
            <ChevronDownIcon />
          </TextStyle>
        </View>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup value={value} onValueChange={onValueChange}>
          {options.map((option) => (
            <DropdownMenuRadioItem
              key={option.value}
              value={option.value}
              closeOnClick
            >
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** The sidebar's last row: colleagues whose calendars can be shown. */
export function CalendarAppAddCalendar({
  options,
  onAdd,
}: {
  options: { id: string; name: string; media: React.ReactNode }[]
  onAdd: (id: string) => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<SidebarMenuButton icon={PlusIcon} />}>
        Add calendar
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        {/* The menu leaves the React tree: the dots read their colours again. */}
        <ChipPaletteProvider>
          <DropdownMenuGroup>
            <DropdownMenuLabel>Colleagues</DropdownMenuLabel>
            {options.map((option) => (
              <DropdownMenuItem
                key={option.id}
                onPress={() => onAdd(option.id)}
              >
                {option.media}
                {option.name}
              </DropdownMenuItem>
            ))}
          </DropdownMenuGroup>
        </ChipPaletteProvider>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** View options for the page menu: each one is on or off. */
export function CalendarAppViewOptions({
  options,
}: {
  options: {
    id: string
    label: string
    icon: CalendarAppIcon
    isOn: boolean
    onChange: (isOn: boolean) => void
  }[]
}) {
  return (
    <DropdownMenuGroup>
      <DropdownMenuLabel>View</DropdownMenuLabel>
      {options.map((option) => (
        <DropdownMenuCheckboxItem
          key={option.id}
          checked={option.isOn}
          onCheckedChange={option.onChange}
        >
          <option.icon />
          {option.label}
        </DropdownMenuCheckboxItem>
      ))}
    </DropdownMenuGroup>
  )
}

/** The period, opening a month to jump from. */
export function CalendarAppDateButton({
  title,
  children,
}: {
  title: string
  /** The month; call `close` once a day is picked. */
  children: (close: () => void) => React.ReactNode
}) {
  const [isOpen, setOpen] = React.useState(false)
  return (
    <Popover open={isOpen} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            accessibilityLabel={title}
            accessibilityHint="Opens a month to choose a date"
            className="-ms-(--density-8) min-w-0 shrink px-(--density-8)"
          />
        }
      >
        <Text
          variant="h3"
          weight="semibold"
          tone="default"
          numberOfLines={1}
          className="min-w-0 shrink"
        >
          {title}
        </Text>
        <View className="shrink-0">
          <TextStyle className="text-muted-foreground">
            <ChevronDownIcon />
          </TextStyle>
        </View>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        accessibilityLabel="Choose a date"
        className="max-w-full"
      >
        {children(() => setOpen(false))}
      </PopoverContent>
    </Popover>
  )
}
