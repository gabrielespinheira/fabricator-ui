// The settings page's controls, on the native components: the website's
// settings-controls with the same names, so each card reads as its website
// twin. The toasts are the native Sonner's.
import * as React from "react"
import { View } from "react-native"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/registry/native/ui/alert-dialog"
import { Button } from "@/registry/native/ui/button"
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/registry/native/ui/combobox"
import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/registry/native/ui/dropdown-menu"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/registry/native/ui/input-group"
import {
  MultiSelect,
  MultiSelectValue,
} from "@/registry/native/ui/multi-select"
import { Progress } from "@/registry/native/ui/progress"
import { RadioGroup, RadioGroupItem } from "@/registry/native/ui/radio-group"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/registry/native/ui/select"
import { Slider } from "@/registry/native/ui/slider"
import { toast } from "@/registry/native/ui/sonner"
import { Spinner } from "@/registry/native/ui/spinner"
import { Switch } from "@/registry/native/ui/switch"
import { Text } from "@/registry/native/ui/text"
import { ToggleGroup, ToggleGroupItem } from "@/registry/native/ui/toggle-group"

export type SettingsOption<Value extends string = string> = {
  value: Value
  label: string
  /** Quieter text at the end of a row, such as the time in a city. */
  detail?: string
}

/** A button that can be off, or busy with what it started. */
export function SettingsButton({
  isDisabled = false,
  isPending = false,
  children,
  ...props
}: Omit<React.ComponentProps<typeof Button>, "disabled"> & {
  isDisabled?: boolean
  isPending?: boolean
}) {
  return (
    <Button disabled={isDisabled || isPending} aria-busy={isPending} {...props}>
      {isPending ? <Spinner /> : null}
      {children}
    </Button>
  )
}

/** An answer offered inside a sentence. */
export function SettingsSuggestion({
  onPress,
  children,
}: {
  onPress: () => void
  children: string
}) {
  return (
    <Button
      variant="link"
      size="xs"
      onPress={onPress}
      className="h-auto px-0"
      // Not upwards: a suggestion sits under its field's Save button.
      hitSlop={{ top: 4, bottom: 12, left: 12, right: 12 }}
    >
      {children}
    </Button>
  )
}

export type SettingsMenuItem = {
  id: string
  label: string
  icon: React.ComponentType
  separatorBefore?: boolean
  onSelect: () => void
}

/** Rows for a menu that is already open: the header's, or the person's. */
export function SettingsMenuItems({ items }: { items: SettingsMenuItem[] }) {
  return items.map(({ id, label, icon: Icon, separatorBefore, onSelect }) => (
    <React.Fragment key={id}>
      {separatorBefore ? <DropdownMenuSeparator /> : null}
      <DropdownMenuGroup>
        <DropdownMenuItem onPress={onSelect}>
          <Icon />
          {label}
        </DropdownMenuItem>
      </DropdownMenuGroup>
    </React.Fragment>
  ))
}

export function SettingsSwitch({
  label,
  checked,
  onCheckedChange,
}: {
  label: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
}) {
  return (
    <Switch
      accessibilityLabel={label}
      checked={checked}
      onCheckedChange={onCheckedChange}
    />
  )
}

/** One of two to four short choices, every label in view. */
export function SettingsChoice<Value extends string>({
  label,
  value,
  options,
  onValueChange,
}: {
  label: string
  value: Value
  options: SettingsOption<Value>[]
  onValueChange: (value: Value) => void
}) {
  return (
    <ToggleGroup
      accessibilityLabel={label}
      size="sm"
      spacing={0}
      className="w-full bg-hover"
      value={[value]}
      onValueChange={([next]) => {
        const option = options.find((candidate) => candidate.value === next)
        if (option) onValueChange(option.value)
      }}
    >
      {options.map((option) => (
        <ToggleGroupItem
          key={option.value}
          value={option.value}
          className="grow"
        >
          {option.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

export function SettingsSelect<Value extends string>({
  label,
  value,
  options,
  onValueChange,
}: {
  label: string
  value: Value
  options: SettingsOption<Value>[]
  onValueChange: (value: Value) => void
}) {
  return (
    <Select
      items={options}
      value={value}
      onValueChange={(next) => {
        const option = options.find((candidate) => candidate.value === next)
        if (option) onValueChange(option.value)
      }}
    >
      <SelectTrigger accessibilityLabel={label} className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent align="end" alignItemWithTrigger={false}>
        <SelectGroup>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}

/** One of many, found by typing. */
export function SettingsCombobox({
  label,
  value,
  options,
  emptyLabel,
  onValueChange,
}: {
  label: string
  value: string
  options: SettingsOption[]
  emptyLabel: string
  onValueChange: (value: string) => void
}) {
  const selected =
    options.find((option) => option.value === value) ?? options[0] ?? null

  return (
    <Combobox<SettingsOption>
      items={options}
      value={selected}
      onValueChange={(next) => {
        if (next) onValueChange(next.value)
      }}
      itemToStringLabel={(option) => option.label}
      isItemEqualToValue={(item, current) => item.value === current.value}
    >
      <ComboboxInput accessibilityLabel={label} className="w-full" />
      <ComboboxContent>
        <ComboboxInput
          accessibilityLabel={`Search ${label.toLowerCase()}s`}
          placeholder={`Search ${label.toLowerCase()}s`}
        />
        <ComboboxEmpty>{emptyLabel}</ComboboxEmpty>
        <ComboboxList<SettingsOption>>
          {(option) => (
            <ComboboxItem key={option.value} value={option}>
              <Text numberOfLines={1} className="min-w-0 shrink">
                {option.label}
              </Text>
              <Text tone="muted" tabular className="ms-auto shrink-0">
                {option.detail}
              </Text>
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  )
}

/** The frame of a set of choice cards; each card holds a `SettingsRadio`. */
export function SettingsRadioGroup({
  label,
  value,
  onValueChange,
  children,
}: {
  label: string
  value: string
  onValueChange: (value: string) => void
  children: React.ReactNode
}) {
  return (
    <RadioGroup
      accessibilityLabel={label}
      value={value}
      onValueChange={onValueChange}
      className="gap-(--density-8)"
    >
      {children}
    </RadioGroup>
  )
}

export function SettingsRadio({
  label,
  value,
  isDisabled = false,
}: {
  label: string
  value: string
  isDisabled?: boolean
}) {
  return (
    <RadioGroupItem
      accessibilityLabel={label}
      value={value}
      disabled={isDisabled}
    />
  )
}

// A separator or a pasted list adds what was typed, as Enter does.
const SEPARATOR = /[\s,;]/

/**
 * Domains as chips, removed from their own button, and a field that adds
 * what is typed one at a time or pasted as a list. The website types in the
 * chips' own field; a touch keyboard has no Enter to add with, so here the
 * field has an Add button.
 */
export function SettingsDomains({
  label,
  value,
  draft,
  isInvalid,
  onValueChange,
  onDraftChange,
  onAdd,
  onFocus,
}: {
  label: string
  value: string[]
  draft: string
  isInvalid: boolean
  onValueChange: (domains: string[]) => void
  onDraftChange: (draft: string) => void
  onAdd: (text: string) => void
  onFocus?: () => void
}) {
  return (
    <MultiSelect<string>
      items={value}
      open={false}
      value={value}
      onValueChange={onValueChange}
    >
      <View className="gap-(--density-8)">
        {value.length > 0 ? (
          <MultiSelectValue accessibilityLabel={label} />
        ) : null}
        <InputGroup>
          <InputGroupInput
            type="url"
            accessibilityLabel={label}
            aria-invalid={isInvalid}
            value={draft}
            onChangeText={(next) => {
              if (SEPARATOR.test(next) && next.trim()) onAdd(next)
              else onDraftChange(next)
            }}
            onSubmitEditing={() => onAdd(draft)}
            onBlur={() => onAdd(draft)}
            onFocus={onFocus}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="done"
            submitBehavior="blurAndSubmit"
            placeholder="acme.com"
          />
          <InputGroupAddon align="inline-end">
            <InputGroupButton
              disabled={!draft.trim()}
              onPress={() => onAdd(draft)}
            >
              Add
            </InputGroupButton>
          </InputGroupAddon>
        </InputGroup>
      </View>
    </MultiSelect>
  )
}

/** A level on a few stops, shown as it moves and saved when it lands. */
export function SettingsSlider({
  label,
  value,
  max,
  onValueChange,
  onValueCommit,
}: {
  label: string
  value: number
  max: number
  onValueChange: (value: number) => void
  onValueCommit: (value: number) => void
}) {
  const toNumber = (next: number | readonly number[]) =>
    typeof next === "number" ? next : (next[0] ?? 0)

  return (
    <Slider
      accessibilityLabel={label}
      value={[value]}
      min={0}
      max={max}
      step={1}
      showSteps
      onValueChange={(next) => onValueChange(toNumber(next))}
      onValueCommitted={(next) => onValueCommit(toNumber(next))}
    />
  )
}

export function SettingsProgress({
  label,
  value,
}: {
  label: string
  value: number
}) {
  return <Progress accessibilityLabel={label} value={value} />
}

/** A decision that can't be taken back, or that asks for something first. */
export function SettingsConfirm({
  open,
  onOpenChange,
  title,
  description,
  cancelLabel,
  confirmLabel,
  isDestructive = false,
  isConfirmDisabled = false,
  onConfirm,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  cancelLabel: string
  confirmLabel: string
  isDestructive?: boolean
  isConfirmDisabled?: boolean
  onConfirm: () => void
  children?: React.ReactNode
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {children}
        <AlertDialogFooter>
          <AlertDialogCancel>{cancelLabel}</AlertDialogCancel>
          <AlertDialogAction
            variant={isDestructive ? "destructive" : "default"}
            disabled={isConfirmDisabled}
            onPress={() => {
              onConfirm()
              onOpenChange(false)
            }}
          >
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

/** A short report, with Undo when it can be undone. */
export function notifySaved(title: string, undo?: () => void) {
  toast(title, undo && { action: { label: "Undo", onPress: undo } })
}

export function notifyFailed(
  title: string,
  description: string,
  retry: () => void
) {
  toast.error(title, {
    description,
    action: { label: "Retry", onPress: retry },
  })
}
