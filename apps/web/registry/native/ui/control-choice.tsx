// The controls that pick from a set: segments, yes or no, a switch, a
// checkbox, a menu and a searchable menu.
import * as React from "react"
import { cva } from "class-variance-authority"
import { cn } from "cn"
import { Pressable, View } from "react-native"

import {
  type ControlValueProps,
  useControl,
} from "@/registry/fabricator/shared/hooks/use-controls"
import { useChangeFeedback } from "@/registry/native/lib/feedback"
import {
  FluidHoverArea,
  FluidHoverHighlight,
  FluidHoverProvider,
  FluidHoverSelection,
  useFluidHover,
  useFluidRow,
} from "@/registry/native/lib/fluid-hover"
import { StateFill } from "@/registry/native/lib/press-wash"
import { Checkbox } from "@/registry/native/ui/checkbox"
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxTrigger,
} from "@/registry/native/ui/combobox"
import {
  type ControlRowOptions,
  renderInRow,
} from "@/registry/native/ui/control"
import { getControlName } from "@/registry/native/ui/control-text"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/registry/native/ui/select"
import { Switch } from "@/registry/native/ui/switch"
import { Text, TextStyle } from "@/registry/native/ui/text"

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

const segmentText = cva("cn-control-segment-text")
const segmentTextOn = cva("cn-control-segment-text-on")

/** What a segment shows: its icon, or its name on one line. */
function SegmentLabel({ item, isOn }: { item: ControlOption; isOn: boolean }) {
  return (
    <TextStyle
      eases
      className={cn(segmentText(), isOn ? segmentTextOn() : undefined)}
    >
      {item.icon ?? <Text numberOfLines={1}>{item.label}</Text>}
    </TextStyle>
  )
}

function SingleSegments({
  options,
  "aria-label": ariaLabel,
  multiple: _multiple,
  ...props
}: SegmentsProps<string> & { multiple?: false }) {
  const control = useControl<string>(props)
  const canEdit = !control.isDisabled && !control.isReadOnly
  const request = useChangeFeedback(control.value)
  // As in Tabs: a press lights a segment, a drag moves the light and letting
  // go picks, and the pill slides to what was picked.
  const fluid = useFluidHover({
    selected: control.value,
    axis: "x",
    track: "drag",
    previewsSelection: true,
    trackFeedback: false,
  })
  const { attach } = fluid
  return (
    <FluidHoverProvider fluid={fluid}>
      <FluidHoverArea fluid={fluid}>
        <View
          ref={attach}
          data-slot="control-segmented"
          data-variant={control.variant}
          data-invalid={control.isInvalid}
          data-disabled={control.isDisabled}
          role="radiogroup"
          accessibilityLabel={getControlName(control.label, ariaLabel)}
          pointerEvents={canEdit ? "auto" : "none"}
          className="cn-control-segmented relative min-w-0 flex-1 flex-row"
        >
          <FluidHoverSelection
            data-slot="control-segment-thumb"
            selection={fluid.selection}
            className="cn-control-segment-thumb"
          />
          <FluidHoverHighlight
            hover={fluid.hover}
            className="cn-control-segment-highlight"
          />
          {options.map((option) => {
            const item = readOption(option)
            return (
              <Segment
                key={item.value}
                item={item}
                isOn={item.value === control.value}
                isDisabled={!canEdit || (item.disabled ?? false)}
                onSelect={() => {
                  if (item.value === control.value) return
                  request(item.value)
                  control.choose(item.value)
                }}
              />
            )
          })}
        </View>
      </FluidHoverArea>
    </FluidHoverProvider>
  )
}

function Segment({
  item,
  isOn,
  isDisabled,
  onSelect,
}: {
  item: ControlOption
  isOn: boolean
  isDisabled: boolean
  onSelect: () => void
}) {
  const { isLit, rowProps } = useFluidRow({
    itemKey: item.value,
    disabled: isDisabled,
    onActivate: onSelect,
  })
  return (
    <Pressable
      data-slot="control-segment"
      role="radio"
      aria-checked={isOn}
      aria-disabled={isDisabled}
      disabled={isDisabled}
      accessibilityLabel={item.label}
      className="cn-control-segment min-w-0 flex-1 flex-row items-center justify-center"
      onPress={onSelect}
      {...rowProps}
    >
      <SegmentLabel item={item} isOn={isOn || isLit} />
    </Pressable>
  )
}

function MultipleSegments({
  options,
  "aria-label": ariaLabel,
  multiple: _multiple,
  ...props
}: SegmentsProps<readonly string[]> & { multiple: true }) {
  const control = useControl<readonly string[]>(props)
  const canEdit = !control.isDisabled && !control.isReadOnly
  const value = control.value ?? []
  const request = useChangeFeedback(control.value)
  return (
    <View
      data-slot="control-segmented"
      data-variant={control.variant}
      data-invalid={control.isInvalid}
      data-disabled={control.isDisabled}
      role="group"
      accessibilityLabel={getControlName(control.label, ariaLabel)}
      className="cn-control-segmented relative min-w-0 flex-1 flex-row"
    >
      {options.map((option) => {
        const item = readOption(option)
        const isOn = value.includes(item.value)
        return (
          <Pressable
            key={item.value}
            data-slot="control-segment"
            role="button"
            aria-pressed={isOn}
            accessibilityState={{ selected: isOn }}
            disabled={!canEdit || item.disabled}
            accessibilityLabel={item.label}
            className="cn-control-segment relative min-w-0 flex-1 flex-row items-center justify-center disabled:opacity-40"
            onPress={() => {
              const next = isOn
                ? value.filter((entry) => entry !== item.value)
                : [...value, item.value]
              request(next)
              control.choose(next)
            }}
          >
            <StateFill isOn={isOn} className="cn-control-segment-multiple" />
            <SegmentLabel item={item} isOn={isOn} />
          </Pressable>
        )
      })}
    </View>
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
      accessibilityLabel={getControlName(control.label, ariaLabel)}
      aria-invalid={control.isInvalid}
      checked={control.value ?? false}
      disabled={control.isDisabled}
      readOnly={control.isReadOnly}
      onCheckedChange={control.choose}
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
      accessibilityLabel={getControlName(control.label, ariaLabel)}
      aria-invalid={control.isInvalid}
      checked={control.value ?? false}
      indeterminate={control.isMixed}
      disabled={control.isDisabled || control.isReadOnly}
      onCheckedChange={control.choose}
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
    // Select's root is a view of its own, so the row's width is asked for here.
    <View className="min-w-0 flex-1">
      <Select
        items={flat}
        value={control.value ?? null}
        disabled={control.isDisabled || control.isReadOnly}
        onValueChange={(next) => {
          if (next !== null) control.choose(next)
        }}
      >
        <SelectTrigger
          data-variant={control.variant}
          accessibilityLabel={getControlName(control.label, ariaLabel)}
          aria-invalid={control.isInvalid}
          className="cn-control-select"
        >
          <View className="min-w-0 flex-1 flex-row items-center gap-2">
            {selected?.icon}
            <SelectValue
              placeholder={control.isMixed ? "Mixed" : placeholder}
              className="min-w-0 shrink"
            />
          </View>
        </SelectTrigger>
        <SelectContent className="cn-control-menu">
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
    </View>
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
  const control = useControl<string>(props)
  const items = React.useMemo(() => options.map(readOption), [options])
  const selected = items.find(({ value }) => value === control.value) ?? null
  const text = control.isMixed ? "Mixed" : (selected?.label ?? placeholder)
  return (
    <View className="min-w-0 flex-1">
      <Combobox
        items={items}
        value={selected}
        disabled={control.isDisabled || control.isReadOnly}
        onValueChange={(next: ControlOption | null) => {
          if (next) control.choose(next.value)
        }}
      >
        <ComboboxTrigger
          data-variant={control.variant}
          data-invalid={control.isInvalid}
          accessibilityLabel={getControlName(control.label, ariaLabel)}
          accessibilityValue={{ text }}
          className="cn-control-trigger flex-row items-center justify-between active:bg-active disabled:opacity-50"
        >
          <Text
            data-empty={!selected}
            numberOfLines={1}
            className="cn-control-trigger-text min-w-0 flex-1"
          >
            {text}
          </Text>
        </ComboboxTrigger>
        <ComboboxContent className="cn-control-combobox">
          <ComboboxInput
            showTrigger={false}
            placeholder={searchPlaceholder}
            accessibilityLabel={searchPlaceholder}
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
    </View>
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
