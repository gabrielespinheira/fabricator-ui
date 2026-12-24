"use client"

// The controls that pick from a set: segments, yes or no, a switch, a
// checkbox, a menu and a searchable menu. Segments are equal columns, so the
// thumb finds its place in CSS and nothing is measured.
import * as React from "react"
import { Radio } from "@base-ui/react/radio"
import { RadioGroup } from "@base-ui/react/radio-group"
import { Toggle } from "@base-ui/react/toggle"
import { ToggleGroup } from "@base-ui/react/toggle-group"
import { cn } from "cn"

import {
  type ControlValueProps,
  useControl,
} from "@/registry/bases/__base__/hooks/use-controls"
import { Checkbox } from "@/registry/bases/__base__/ui/checkbox"
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxTrigger,
} from "@/registry/bases/__base__/ui/combobox"
import {
  type ControlRowOptions,
  renderInRow,
} from "@/registry/bases/__base__/ui/control"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/registry/bases/__base__/ui/select"
import { Switch } from "@/registry/bases/__base__/ui/switch"

type ControlOption = {
  value: string
  label: string
  /** Before the label in a menu, and instead of it in segments. */
  icon?: React.ReactNode
  disabled?: boolean
}

type ControlOptionGroup = {
  label: string
  options: readonly ControlOptionInput[]
}

type ControlOptionInput = string | ControlOption

type ControlCssVariables = React.CSSProperties &
  Record<`--${string}`, string | number>

function readOption(option: ControlOptionInput): ControlOption {
  return typeof option === "string" ? { value: option, label: option } : option
}

// MARK: Segmented

type ControlSegmentedProps = ControlRowOptions & {
  options: readonly ControlOptionInput[]
  "aria-label"?: string
} & (
    | ({ multiple?: false } & ControlValueProps<string>)
    | ({ multiple: true } & ControlValueProps<readonly string[]>)
  )

function ControlSegmented(props: ControlSegmentedProps) {
  return props.multiple
    ? renderInRow(MultipleSegments, props)
    : renderInRow(SingleSegments, props)
}

type SegmentsProps<T> = ControlValueProps<T> & {
  options: readonly ControlOptionInput[]
  "aria-label"?: string
}

function SingleSegments({
  options,
  "aria-label": ariaLabel,
  multiple: _multiple,
  ...props
}: SegmentsProps<string> & { multiple?: false }) {
  const control = useControl<string>(props)
  const items = options.map(readOption)
  const index = items.findIndex(({ value }) => value === control.value)
  const style: ControlCssVariables = {
    "--control-segments": items.length,
    "--control-segment": Math.max(0, index),
  }
  return (
    <RadioGroup
      data-slot="control-segmented"
      data-variant={control.variant}
      data-invalid={control.isInvalid || undefined}
      data-disabled={control.isDisabled || undefined}
      aria-label={ariaLabel}
      {...(ariaLabel ? undefined : control.labelProps)}
      value={control.value ?? null}
      disabled={control.isDisabled}
      readOnly={control.isReadOnly}
      onValueChange={(next) => control.choose(String(next))}
      className="cn-control-segmented relative isolate grid min-w-0 flex-1"
      style={style}
    >
      <span
        aria-hidden
        data-slot="control-segment-thumb"
        data-empty={index < 0 || undefined}
        className="cn-control-segment-thumb absolute -z-1"
      />
      {items.map((item) => (
        <Radio.Root
          key={item.value}
          value={item.value}
          disabled={item.disabled}
          data-slot="control-segment"
          aria-label={item.icon ? item.label : undefined}
          title={item.icon ? item.label : undefined}
          className="cn-control-segment relative flex min-w-0 cursor-pointer items-center justify-center outline-none"
        >
          {item.icon ?? <span className="truncate">{item.label}</span>}
        </Radio.Root>
      ))}
    </RadioGroup>
  )
}

function MultipleSegments({
  options,
  "aria-label": ariaLabel,
  multiple: _multiple,
  ...props
}: SegmentsProps<readonly string[]> & { multiple: true }) {
  const control = useControl<readonly string[]>(props)
  const items = options.map(readOption)
  const style: ControlCssVariables = { "--control-segments": items.length }
  return (
    <ToggleGroup
      multiple
      data-slot="control-segmented"
      data-variant={control.variant}
      data-invalid={control.isInvalid || undefined}
      data-disabled={control.isDisabled || undefined}
      aria-label={ariaLabel}
      {...(ariaLabel ? undefined : control.labelProps)}
      value={control.value ?? []}
      disabled={control.isDisabled || control.isReadOnly}
      onValueChange={(next: string[]) => control.choose(next)}
      className="cn-control-segmented relative isolate grid min-w-0 flex-1"
      style={style}
    >
      {items.map((item) => (
        <Toggle
          key={item.value}
          value={item.value}
          disabled={item.disabled}
          data-slot="control-segment"
          aria-label={item.icon ? item.label : undefined}
          title={item.icon ? item.label : undefined}
          className="cn-control-segment cn-control-segment-multiple relative flex min-w-0 cursor-pointer items-center justify-center outline-none"
        >
          {item.icon ?? <span className="truncate">{item.label}</span>}
        </Toggle>
      ))}
    </ToggleGroup>
  )
}

type ControlBooleanProps = ControlValueProps<boolean> &
  ControlRowOptions & {
    trueLabel?: string
    falseLabel?: string
    "aria-label"?: string
  }

/** Yes or No, side by side: the state reads without knowing which way is on. */
function ControlBoolean(props: ControlBooleanProps) {
  return renderInRow(BooleanSegments, props)
}

function BooleanSegments({
  trueLabel = "Yes",
  falseLabel = "No",
  "aria-label": ariaLabel,
  ...props
}: Omit<ControlBooleanProps, keyof ControlRowOptions>) {
  const control = useControl<boolean>(props)
  return (
    <SingleSegments
      aria-label={ariaLabel}
      options={[
        { value: "true", label: trueLabel },
        { value: "false", label: falseLabel },
      ]}
      value={
        control.isMixed || control.value === undefined
          ? null
          : String(control.value)
      }
      disabled={control.isDisabled}
      readOnly={control.isReadOnly}
      onValueChange={(next) => control.choose(next === "true")}
    />
  )
}

// MARK: Toggles

type ControlToggleProps = ControlValueProps<boolean> &
  ControlRowOptions & { "aria-label"?: string }

function ControlSwitch(props: ControlToggleProps) {
  return renderInRow(SwitchField, props)
}

function SwitchField({
  "aria-label": ariaLabel,
  ...props
}: Omit<ControlToggleProps, keyof ControlRowOptions>) {
  const control = useControl<boolean>(props)
  return (
    <Switch
      size="sm"
      aria-label={ariaLabel}
      {...(ariaLabel ? undefined : control.labelProps)}
      aria-invalid={control.isInvalid || undefined}
      checked={control.value ?? false}
      disabled={control.isDisabled}
      readOnly={control.isReadOnly}
      onCheckedChange={(next) => control.choose(next)}
    />
  )
}

function ControlCheckbox(props: ControlToggleProps) {
  return renderInRow(CheckboxField, props)
}

function CheckboxField({
  "aria-label": ariaLabel,
  ...props
}: Omit<ControlToggleProps, keyof ControlRowOptions>) {
  const control = useControl<boolean>(props)
  return (
    <Checkbox
      aria-label={ariaLabel}
      {...(ariaLabel ? undefined : control.labelProps)}
      aria-invalid={control.isInvalid || undefined}
      checked={control.value ?? false}
      indeterminate={control.isMixed}
      disabled={control.isDisabled}
      readOnly={control.isReadOnly}
      onCheckedChange={(next) => control.choose(next)}
    />
  )
}

// MARK: Menus

type ControlSelectProps = ControlValueProps<string> &
  ControlRowOptions & {
    /** Values, or groups of them under a label. */
    options: readonly (ControlOptionInput | ControlOptionGroup)[]
    placeholder?: string
    "aria-label"?: string
  }

function isOptionGroup(
  option: ControlOptionInput | ControlOptionGroup
): option is ControlOptionGroup {
  return typeof option !== "string" && "options" in option
}

function ControlSelect(props: ControlSelectProps) {
  return renderInRow(SelectField, props)
}

function renderOption(option: ControlOption) {
  return (
    <SelectItem
      key={option.value}
      value={option.value}
      disabled={option.disabled}
    >
      {option.icon}
      {option.label}
    </SelectItem>
  )
}

function SelectField({
  options,
  placeholder = "Select",
  "aria-label": ariaLabel,
  ...props
}: Omit<ControlSelectProps, keyof ControlRowOptions>) {
  const control = useControl<string>(props)
  const flat = options.flatMap((option) =>
    isOptionGroup(option) ? option.options.map(readOption) : readOption(option)
  )
  const selected = flat.find(({ value }) => value === control.value)
  return (
    <Select
      items={flat}
      value={control.value ?? null}
      disabled={control.isDisabled}
      readOnly={control.isReadOnly}
      onValueChange={(next) => {
        if (next !== null) control.choose(next)
      }}
    >
      <SelectTrigger
        data-variant={control.variant}
        aria-label={ariaLabel}
        {...(ariaLabel ? undefined : control.labelProps)}
        aria-invalid={control.isInvalid || undefined}
        className="cn-control-select w-full min-w-0 flex-1"
      >
        {selected?.icon}
        <SelectValue
          placeholder={control.isMixed ? "Mixed" : placeholder}
          className="min-w-0"
        />
      </SelectTrigger>
      <SelectContent data-size={control.size} className="cn-control-menu">
        {options.map((option) =>
          isOptionGroup(option) ? (
            <SelectGroup key={option.label}>
              <SelectLabel>{option.label}</SelectLabel>
              {option.options.map((entry) => renderOption(readOption(entry)))}
            </SelectGroup>
          ) : (
            renderOption(readOption(option))
          )
        )}
      </SelectContent>
    </Select>
  )
}

type ControlComboboxProps = ControlValueProps<string> &
  ControlRowOptions & {
    options: readonly ControlOptionInput[]
    placeholder?: string
    searchPlaceholder?: string
    /** What the list says when nothing matches. */
    empty?: React.ReactNode
    "aria-label"?: string
  }

function ControlCombobox(props: ControlComboboxProps) {
  return renderInRow(ComboboxField, props)
}

function ComboboxField({
  options,
  placeholder = "Select",
  searchPlaceholder = "Search",
  empty = "No results",
  "aria-label": ariaLabel,
  ...props
}: Omit<ControlComboboxProps, keyof ControlRowOptions>) {
  const id = React.useId()
  const control = useControl<string>(props)
  const items = React.useMemo(() => options.map(readOption), [options])
  const selected = items.find(({ value }) => value === control.value) ?? null
  const labelledBy = control.labelProps["aria-labelledby"]
  return (
    <Combobox
      items={items}
      value={selected}
      disabled={control.isDisabled}
      readOnly={control.isReadOnly}
      onValueChange={(next: ControlOption | null) => {
        if (next) control.choose(next.value)
      }}
    >
      <ComboboxTrigger
        id={id}
        data-variant={control.variant}
        data-invalid={control.isInvalid || undefined}
        aria-label={ariaLabel}
        aria-labelledby={
          ariaLabel || !labelledBy ? undefined : `${labelledBy} ${id}`
        }
        className="cn-control-trigger flex min-w-0 flex-1 items-center justify-between text-start outline-none"
      >
        <span
          data-empty={selected ? undefined : ""}
          className={cn("cn-control-trigger-text min-w-0 flex-1 truncate")}
        >
          {control.isMixed ? "Mixed" : (selected?.label ?? placeholder)}
        </span>
      </ComboboxTrigger>
      <ComboboxContent
        data-size={control.size}
        className="cn-control-menu cn-control-combobox"
      >
        <ComboboxInput
          showTrigger={false}
          placeholder={searchPlaceholder}
          aria-label={searchPlaceholder}
        />
        <ComboboxEmpty>{empty}</ComboboxEmpty>
        <ComboboxList>
          {(item: ControlOption) => (
            <ComboboxItem key={item.value} value={item}>
              {item.icon}
              {item.label}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  )
}

export {
  ControlBoolean,
  ControlCheckbox,
  ControlCombobox,
  ControlSegmented,
  ControlSelect,
  ControlSwitch,
  type ControlBooleanProps,
  type ControlComboboxProps,
  type ControlOption,
  type ControlOptionGroup,
  type ControlOptionInput,
  type ControlSegmentedProps,
  type ControlSelectProps,
  type ControlToggleProps,
}
