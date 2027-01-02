"use client"

// The shape every base shares. Properties, Kanban and Record View describe
// their popups as data, and this file draws them with the base's own parts, so
// nothing above it depends on a base's trigger or selection API.
import * as React from "react"

import { usePropertyFormat } from "@/registry/bases/__base__/hooks/use-property-format"
import { isImeComposing } from "@/registry/bases/__base__/lib/keyboard-model"
import { Button } from "@/registry/bases/__base__/ui/button"
import { Checkbox } from "@/registry/bases/__base__/ui/checkbox"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/registry/bases/__base__/ui/command"
import {
  ControlMenu,
  type ControlMenuGroup,
  type ControlMenuItem,
  type ControlMenuProps,
  ControlTooltip,
} from "@/registry/bases/__base__/ui/control-menu"
import { DeferredCalendar } from "@/registry/bases/__base__/ui/deferred-calendar"
import { Input } from "@/registry/bases/__base__/ui/input"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/registry/bases/__base__/ui/popover"
import { Switch } from "@/registry/bases/__base__/ui/switch"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

type ControlPopoverProps = {
  /** Names the popup, and its trigger unless that has text of its own. */
  label: string
  /** The trigger's name; null when its text says it. */
  triggerLabel?: string | null
  trigger: React.ReactNode
  children: React.ReactNode
  variant?: React.ComponentProps<typeof Button>["variant"]
  size?: React.ComponentProps<typeof Button>["size"]
  align?: "start" | "end"
  className?: string
  /** What the popup holds, which decides its width and padding. */
  layout?:
    | "filter"
    | "color"
    | "picker"
    | "calendar"
    | "form"
    | "settings"
    | "view"
    | "file"
    | "media"
  /** On a panel or a dialog, where a popup's own level would sink into it. */
  isRaised?: boolean
  /** Its trigger is also what a sortable row is dragged by. */
  isDraggable?: boolean
  /** Said on hover and focus, for a trigger that shows no words. */
  tooltip?: string
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /** Where the focus goes as it closes, unless that is the trigger. */
  finalFocus?: () => HTMLElement | null | undefined
}

type ControlOption = {
  value: string
  label: string
  icon?: React.ReactNode
  count?: number
  /** Short text at the end of its row, such as a dial code. */
  detail?: string
  /** More words it is found by. */
  keywords?: string
  /** The heading it is under. Options of one heading follow each other. */
  group?: string
  isDisabled?: boolean
}

type ControlOptionsProps = {
  label: string
  options: readonly ControlOption[]
  selected: readonly string[]
  onSelect: (value: string) => void
  /** Offers the typed text as a new option. */
  onCreate?: (label: string) => void
  placeholder?: string
  emptyText?: string
  /** Takes the focus as it appears. A drawer leaves it out: the keyboard would cover it. */
  hasFocus?: boolean
  /** A last row that does something else, such as editing the options. */
  action?: { label: string; icon?: React.ReactNode; onSelect: () => void }
}

type ControlToggleProps = {
  label: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
}

type ControlCalendarProps = {
  label: string
  value: Date | null
  onSelect: (day: Date) => void
}

type ControlRangeCalendarProps = {
  label: string
  start: Date | null
  end: Date | null
  onSelect: (start: Date, end: Date | null) => void
}

type ControlNumberProps = {
  label: string
  value: number | null
  min?: number
  max?: number
  step?: number
  format?: Intl.NumberFormatOptions
  /** After the number: a unit, or "%". */
  suffix?: string
  isInvalid?: boolean
  /** The message about its value. */
  describedBy?: string
  /** Every change, also while typing. */
  onValueChange: (value: number | null) => void
  /** A change that is done: a step, Enter, or leaving the field. */
  onValueCommit: (value: number | null) => void
  onEscape: () => void
}

function ControlPopover({
  label,
  triggerLabel = label,
  trigger,
  children,
  variant = "ghost",
  size = "default",
  align = "start",
  className,
  layout,
  isRaised,
  isDraggable,
  tooltip,
  open,
  onOpenChange,
  finalFocus,
}: ControlPopoverProps) {
  const popoverTrigger = (
    <PopoverTrigger
      render={
        <Button
          aria-label={triggerLabel ?? undefined}
          variant={variant}
          size={size}
          className={className}
          data-sortable-ignore={isDraggable ? undefined : ""}
        />
      }
    >
      {trigger}
    </PopoverTrigger>
  )
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      {tooltip ? (
        <ControlTooltip label={tooltip}>{popoverTrigger}</ControlTooltip>
      ) : (
        popoverTrigger
      )}
      <PopoverContent
        align={align}
        aria-label={label}
        data-layout={layout}
        data-raised={isRaised || undefined}
        className="cn-properties-popover"
        finalFocus={finalFocus && (() => finalFocus() ?? true)}
      >
        {children}
      </PopoverContent>
    </Popover>
  )
}

/** A panel an editor is already in, such as a table cell's. */
const ControlPanelContext = React.createContext<{ onClose: () => void } | null>(
  null
)

/** Whether a value's popover is open. In a panel, closing it closes the panel. */
function useValuePopover() {
  const panel = React.use(ControlPanelContext)
  const [open, setOpen] = React.useState(false)
  return [
    open,
    (next: boolean) => {
      setOpen(next)
      if (!next) panel?.onClose()
    },
  ] as const
}

/** The popover of a value that is its own button. In a panel, only what it holds. */
function ControlValuePopover(
  props: Omit<ControlPopoverProps, "triggerLabel" | "isRaised" | "className">
) {
  if (React.use(ControlPanelContext)) return props.children
  return (
    <ControlPopover
      {...props}
      isRaised
      triggerLabel={null}
      className="cn-properties-trigger"
    />
  )
}

function groupOptions(options: readonly ControlOption[]) {
  const groups: { heading?: string; options: ControlOption[] }[] = []
  for (const option of options) {
    const last = groups.at(-1)
    if (last && last.heading === option.group) last.options.push(option)
    else groups.push({ heading: option.group, options: [option] })
  }
  return groups
}

function ControlOptions({
  label,
  options,
  selected,
  onSelect,
  onCreate,
  placeholder,
  emptyText,
  hasFocus = true,
  action,
}: ControlOptionsProps) {
  const { labels } = usePropertyFormat()
  const [query, setQuery] = React.useState("")
  const name = query.trim()
  const isNew =
    !!onCreate &&
    name !== "" &&
    !options.some((option) => option.label.toLowerCase() === name.toLowerCase())
  return (
    <Command label={label} size="sm">
      <CommandInput
        autoFocus={hasFocus}
        placeholder={placeholder ?? labels.search}
        value={query}
        onValueChange={setQuery}
      />
      <CommandList>
        {!isNew && <CommandEmpty>{emptyText ?? labels.noResults}</CommandEmpty>}
        {groupOptions(options).map((group) => (
          <CommandGroup key={group.heading ?? "all"} heading={group.heading}>
            {group.options.map((option) => (
              <CommandItem
                key={option.value}
                value={`${option.label} ${option.value}${option.keywords ? ` ${option.keywords}` : ""}`}
                data-checked={selected.includes(option.value)}
                disabled={option.isDisabled}
                onSelect={() => onSelect(option.value)}
              >
                {option.icon}
                <span className="truncate">{option.label}</span>
                {option.count !== undefined && (
                  <CommandShortcut className="cn-properties-option-count">
                    {option.count}
                  </CommandShortcut>
                )}
                {option.detail && (
                  <CommandShortcut className="cn-properties-option-count">
                    {option.detail}
                  </CommandShortcut>
                )}
              </CommandItem>
            ))}
          </CommandGroup>
        ))}
        {/* The search hides a group whose only item is kept whatever you type. */}
        {isNew && (
          <CommandGroup forceMount>
            <CommandItem
              forceMount
              value={`create ${name}`}
              onSelect={() => {
                onCreate(name)
                setQuery("")
              }}
            >
              <IconPlaceholder
                lucide="PlusIcon"
                tabler="IconPlus"
                hugeicons="PlusSignIcon"
                phosphor="PlusIcon"
                remixicon="RiAddLine"
              />
              <span className="truncate">{labels.create(name)}</span>
            </CommandItem>
          </CommandGroup>
        )}
        {action && (
          <CommandGroup
            forceMount
            data-slot="properties-options-action"
            className="cn-properties-options-action"
          >
            <CommandItem
              forceMount
              value={`action ${action.label}`}
              onSelect={action.onSelect}
            >
              {action.icon}
              <span className="truncate">{action.label}</span>
            </CommandItem>
          </CommandGroup>
        )}
      </CommandList>
    </Command>
  )
}

function ControlCalendar({ value, onSelect }: ControlCalendarProps) {
  return (
    <DeferredCalendar
      mode="single"
      required
      autoFocus
      selected={value ?? undefined}
      defaultMonth={value ?? undefined}
      onSelect={onSelect}
    />
  )
}

function ControlRangeCalendar({
  start,
  end,
  onSelect,
}: ControlRangeCalendarProps) {
  return (
    <DeferredCalendar
      mode="range"
      required
      autoFocus
      selected={{ from: start ?? undefined, to: end ?? undefined }}
      defaultMonth={start ?? undefined}
      onSelect={(next) => {
        if (next.from)
          onSelect(
            next.from,
            next.to && next.to.getTime() !== next.from.getTime()
              ? next.to
              : null
          )
      }}
    />
  )
}

function handleNumberKeys(
  event: React.KeyboardEvent<HTMLInputElement>,
  onEscape: () => void
) {
  if (isImeComposing(event.nativeEvent)) return
  if (event.key === "Enter") event.currentTarget.blur()
  if (event.key !== "Escape") return
  event.preventDefault()
  event.stopPropagation()
  onEscape()
}

function ControlNumber({
  label,
  value,
  min,
  max,
  step,
  format,
  suffix,
  isInvalid,
  describedBy,
  onValueChange,
  onValueCommit,
  onEscape,
}: ControlNumberProps) {
  const { locale, labels } = usePropertyFormat()
  return (
    <Input
      type="number"
      locale={locale}
      value={value}
      min={min}
      max={max}
      step={step}
      format={format}
      steppers="end"
      decrementLabel={labels.decrease(label)}
      incrementLabel={labels.increase(label)}
      endAddon={suffix || undefined}
      aria-label={label}
      aria-invalid={isInvalid || undefined}
      aria-describedby={describedBy}
      placeholder={labels.empty}
      data-escape="undo"
      className="cn-properties-number-group"
      onKeyDown={(event) => handleNumberKeys(event, onEscape)}
      onValueChange={(next) => onValueChange(next)}
      onValueCommitted={(next) => onValueCommit(next)}
    />
  )
}

function ControlSwitch({
  label,
  checked,
  onCheckedChange,
  size = "sm",
}: ControlToggleProps & { size?: "sm" | "default" }) {
  return (
    <Switch
      size={size}
      aria-label={label}
      checked={checked}
      onCheckedChange={onCheckedChange}
    />
  )
}

function ControlCheckbox({
  label,
  checked,
  onCheckedChange,
}: ControlToggleProps) {
  return (
    <Checkbox
      aria-label={label}
      checked={checked}
      onCheckedChange={onCheckedChange}
    />
  )
}

export {
  ControlCalendar,
  ControlCheckbox,
  ControlMenu,
  ControlNumber,
  ControlOptions,
  ControlPanelContext,
  ControlPopover,
  ControlRangeCalendar,
  ControlSwitch,
  ControlTooltip,
  ControlValuePopover,
  useValuePopover,
  type ControlMenuGroup,
  type ControlMenuItem,
  type ControlMenuProps,
  type ControlOption,
  type ControlOptionsProps,
  type ControlPopoverProps,
}
