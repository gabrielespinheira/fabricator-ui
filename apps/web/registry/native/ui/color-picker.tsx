import * as React from "react"
import { XIcon } from "@fabricator-ui/icons-react-native"
import { useControllableState } from "@rn-primitives/hooks"
import { cn } from "cn"
import { LinearGradient } from "expo-linear-gradient"
import { Pressable, ScrollView, View } from "react-native"
import { Gesture, GestureDetector } from "react-native-gesture-handler"

import {
  buildParsedColor,
  COLOR_FORMAT_LABELS,
  COLOR_FORMATS,
  formatColor,
  getAlphaField,
  getAreaValueFromPoint,
  getChannelFields,
  getHexLabel,
  getHexText,
  getInitialColorState,
  getRevealScroll,
  getScrubbedValue,
  getSwatchKey,
  nudgeArea,
  parseChannelText,
  parseColor,
  readHexFieldText,
  setColorChannel,
  setColorFromRgba,
  setColorHsva,
  stripHexPrefix,
  type ChannelField,
  type ColorFormat,
  type ColorState,
  type ParsedColor,
} from "@/registry/fabricator/shared/lib/color-model"
import { Button } from "@/registry/native/ui/button"
import { DensityScope, useControlSize } from "@/registry/native/ui/density"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/registry/native/ui/input-group"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/registry/native/ui/popover"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/registry/native/ui/select"
import { Slider } from "@/registry/native/ui/slider"
import { Text } from "@/registry/native/ui/text"

type ColorSwatchItem = string | { color: string; label?: string }
type ColorPickerProps = React.ComponentProps<typeof View> & {
  value?: string
  defaultValue?: string
  onValueChange?: (value: string, color: ParsedColor) => void
  format?: ColorFormat
  defaultFormat?: ColorFormat
  onFormatChange?: (format: ColorFormat) => void
  swatches?: ColorSwatchItem[]
  hideEyedropper?: boolean
  size?: "sm" | "default" | "lg"
}
type ColorPickerPopoverProps = ColorPickerProps & {
  triggerLabel?: string
  triggerLabelPosition?: "left" | "right"
  triggerShowValue?: boolean
  triggerShowRemove?: boolean
  onTriggerRemove?: () => void
  triggerClassName?: string
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
}
function ColorTile({
  color,
  className,
  style,
  ...props
}: React.ComponentProps<typeof View> & { color: string }) {
  return (
    <View
      data-slot="color-tile"
      className={cn("cn-color-tile size-6 rounded-md", className)}
      style={[
        {
          backgroundColor: buildParsedColor(getInitialColorState(color).hsva)
            .hex,
        },
        style,
      ]}
      {...props}
    />
  )
}
function ColorSwatch({
  color,
  selected = false,
  className,
  children,
  ...props
}: Omit<React.ComponentProps<typeof Pressable>, "children"> & {
  color: string
  selected?: boolean
  children?: React.ReactNode
}) {
  return (
    <Pressable
      data-slot="color-picker-swatch"
      accessibilityRole="button"
      accessibilityLabel={`Select color ${color}`}
      accessibilityState={{ selected }}
      className={cn(
        "cn-color-picker-swatch min-h-11 min-w-11 items-center justify-center rounded-lg",
        selected && "bg-active",
        className
      )}
      {...props}
    >
      <ColorTile color={color} className="cn-color-picker-swatch-color" />
      {children}
    </Pressable>
  )
}
function ColorArea({
  state,
  onChange,
}: {
  state: ColorState
  onChange: (state: ColorState) => void
}) {
  const [area, setArea] = React.useState({ width: 1, height: 1 })
  const parsed = buildParsedColor(state.hsva)
  const hue = buildParsedColor({ h: state.hsva.h, s: 1, v: 1, a: 1 }).hex
  const change = (x: number, y: number) =>
    onChange(
      setColorHsva(
        state,
        getAreaValueFromPoint({ left: 0, top: 0, ...area }, { x, y })
      )
    )
  const gesture = Gesture.Pan()
    .minDistance(0)
    .runOnJS(true)
    .onBegin((event) => change(event.x, event.y))
    .onUpdate((event) => change(event.x, event.y))
  return (
    <GestureDetector gesture={gesture}>
      <View
        data-slot="color-picker-area"
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Saturation and brightness"
        accessibilityValue={{
          text: `Saturation ${Math.round(state.hsva.s * 100)}%, brightness ${Math.round(state.hsva.v * 100)}%`,
        }}
        accessibilityActions={[
          { name: "increment", label: "Increase saturation" },
          { name: "decrement", label: "Decrease saturation" },
          { name: "increase-brightness", label: "Increase brightness" },
          { name: "decrease-brightness", label: "Decrease brightness" },
        ]}
        onAccessibilityAction={(event) => {
          const keys: Record<string, string> = {
            increment: "ArrowRight",
            decrement: "ArrowLeft",
            "increase-brightness": "ArrowUp",
            "decrease-brightness": "ArrowDown",
          }
          const key = keys[event.nativeEvent.actionName]
          if (key) {
            const next = nudgeArea(state.hsva, key, false)
            if (next) onChange(setColorHsva(state, next))
          }
        }}
        className="cn-color-picker-area h-36 w-full overflow-hidden rounded-lg"
        onLayout={(event) => setArea(event.nativeEvent.layout)}
        style={{ backgroundColor: hue }}
      >
        <LinearGradient
          colors={["#ffffff", "#ffffff00"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={{ position: "absolute", inset: 0 }}
        />
        <LinearGradient
          colors={["#00000000", "#000000"]}
          style={{ position: "absolute", inset: 0 }}
        />
        {/* White then a dark hairline, so it reads on white and on black. */}
        <View
          pointerEvents="none"
          className="absolute size-[18px] rounded-full border border-black/35"
          style={{
            left: area.width * state.hsva.s - 9,
            top: area.height * (1 - state.hsva.v) - 9,
          }}
        >
          <View
            data-slot="color-picker-area-thumb"
            className="cn-color-picker-area-thumb size-4 rounded-full border-2 border-white"
            style={{ backgroundColor: parsed.hex }}
          />
        </View>
      </View>
    </GestureDetector>
  )
}
// A channel field: the letter names it and scrubs it sideways, the input takes
// typed text and commits on submit or blur. Hex is the same field with "#".
function ColorChannelField({
  label,
  shortLabel,
  channel,
  chars,
  text,
  onCommitText,
  normalizeDraft,
  scrub,
  keyboardType = "decimal-pad",
}: {
  label: string
  shortLabel: string
  channel: string
  /** Characters in the widest value, so each field is as wide as it needs. */
  chars: number
  text: string
  onCommitText: (text: string) => void
  normalizeDraft?: (text: string) => string
  scrub?: { field: ChannelField; onScrub: (value: number) => void }
  keyboardType?: "decimal-pad" | "default"
}) {
  const [draft, setDraft] = React.useState<string | null>(null)
  const [isScrubbing, setIsScrubbing] = React.useState(false)
  const start = React.useRef(0)
  function commit() {
    if (draft !== null && draft !== text) onCommitText(draft)
    setDraft(null)
  }
  // A sideways drag on the letter scrubs; a tap still focuses the input.
  const gesture = Gesture.Pan()
    .enabled(scrub !== undefined)
    .activeOffsetX([-4, 4])
    .failOffsetY([-8, 8])
    .runOnJS(true)
    .onStart(() => {
      if (!scrub) return
      start.current = scrub.field.value
      setIsScrubbing(true)
    })
    .onUpdate((event) => {
      if (!scrub) return
      scrub.onScrub(
        getScrubbedValue(scrub.field, start.current, event.translationX, false)
      )
    })
    .onFinalize(() => setIsScrubbing(false))
  return (
    <InputGroup
      data-slot="color-picker-field"
      data-channel={channel}
      data-scrubbing={isScrubbing}
      className="cn-color-picker-field min-w-0"
      style={{ flexGrow: chars + 1, flexShrink: 1, flexBasis: 0 }}
    >
      <InputGroupAddon
        data-slot="color-picker-field-label"
        className="cn-color-picker-field-label"
      >
        <GestureDetector gesture={gesture}>
          <View accessible={false}>
            <Text className="text-xs font-medium text-muted-foreground">
              {shortLabel}
            </Text>
          </View>
        </GestureDetector>
      </InputGroupAddon>
      <InputGroupInput
        data-slot="color-picker-field-input"
        accessibilityLabel={label}
        keyboardType={keyboardType}
        autoCapitalize="none"
        autoCorrect={false}
        selectTextOnFocus
        value={draft ?? text}
        onChangeText={(next) =>
          setDraft(normalizeDraft ? normalizeDraft(next) : next)
        }
        onBlur={commit}
        onSubmitEditing={commit}
        className="cn-color-picker-field-input"
      />
    </InputGroup>
  )
}

function ColorPickerSwatches({
  swatches,
  current,
  onPick,
}: {
  swatches: ColorSwatchItem[]
  current: string
  onPick: (color: string) => void
}) {
  const scrollRef = React.useRef<React.ComponentRef<typeof ScrollView>>(null)
  const layouts = React.useRef<{ start: number; size: number }[]>([])
  const view = React.useRef({ scroll: 0, size: 0 })
  const items = swatches.map((item) =>
    typeof item === "string" ? { color: item, label: undefined } : item
  )
  const currentKey = getSwatchKey(current)
  const selectedIndex = items.findIndex(
    ({ color }) => getSwatchKey(color) === currentKey
  )
  // The row never wraps: it scrolls, and keeps the selected swatch in view.
  const reveal = React.useCallback(() => {
    const item = layouts.current[selectedIndex]
    if (!item || view.current.size === 0) return
    const next = getRevealScroll(item, view.current)
    if (next !== view.current.scroll) {
      scrollRef.current?.scrollTo({ x: next, animated: false })
    }
  }, [selectedIndex])
  React.useEffect(reveal, [reveal])
  return (
    <ScrollView
      ref={scrollRef}
      horizontal
      showsHorizontalScrollIndicator={false}
      scrollEventThrottle={16}
      data-slot="color-picker-swatches"
      className="cn-color-picker-swatches -mx-1"
      contentContainerClassName="flex-row"
      onLayout={(event) => {
        view.current.size = event.nativeEvent.layout.width
        reveal()
      }}
      onScroll={(event) => {
        view.current.scroll = event.nativeEvent.contentOffset.x
      }}
    >
      {items.map(({ color, label }, index) => (
        <ColorSwatch
          key={`${color}-${index}`}
          color={color}
          accessibilityLabel={label ?? `Select color ${color}`}
          selected={index === selectedIndex}
          onLayout={(event) => {
            const { x, width } = event.nativeEvent.layout
            layouts.current[index] = { start: x, size: width }
            if (index === selectedIndex) reveal()
          }}
          onPress={() => onPick(color)}
        />
      ))}
    </ScrollView>
  )
}

function ColorPicker({
  value,
  defaultValue = "#6b97ff",
  onValueChange,
  format: formatProp,
  defaultFormat = "hex",
  onFormatChange,
  swatches = [],
  hideEyedropper: _hideEyedropper,
  size = "default",
  className,
  ...props
}: ColorPickerProps) {
  const { density } = useControlSize(size)
  const [state, setState] = React.useState(() =>
    getInitialColorState(value ?? defaultValue)
  )
  // The string this panel emitted last coming back is skipped, so re-reading a
  // rounded string never moves the area or drifts the hue.
  const [previous, setPrevious] = React.useState(value)
  const [lastEmitted, setLastEmitted] = React.useState<string | null>(null)
  if (value !== previous) {
    setPrevious(value)
    if (value && value !== lastEmitted && parseColor(value))
      setState(getInitialColorState(value))
  }
  const [formatValue, setFormat] = useControllableState<ColorFormat>({
    prop: formatProp,
    defaultProp: defaultFormat,
    onChange: onFormatChange,
  })
  const format = formatValue ?? defaultFormat
  const parsed = buildParsedColor(state.hsva)
  function change(next: ColorState) {
    setState(next)
    const color = buildParsedColor(next.hsva)
    const formatted = formatColor(color, format)
    setLastEmitted(formatted)
    onValueChange?.(formatted, color)
  }
  function commitText(text: string) {
    const rgba = parseColor(text)
    if (rgba) change(setColorFromRgba(state, rgba))
  }
  const fields = [...getChannelFields(state, format), getAlphaField(state)]
  const setChannel = (field: ChannelField, value: number) =>
    change(setColorChannel(state, field.channel, value))
  return (
    <DensityScope density={density}>
      <View
        data-slot="color-picker"
        data-size={size}
        className={cn("cn-color-picker w-full gap-2.5", className)}
        {...props}
      >
        <ColorArea state={state} onChange={change} />
        <View
          data-slot="color-picker-tools"
          className="cn-color-picker-tools flex-row items-center"
        >
          <View
            data-slot="color-picker-sliders"
            className="cn-color-picker-sliders flex-1 gap-1"
          >
            <View
              data-slot="color-picker-hue"
              className="cn-color-picker-slider-row flex-row items-center gap-3"
            >
              <Text className="w-10 text-xs text-muted-foreground">Hue</Text>
              <Slider
                accessibilityLabel="Hue"
                className="cn-color-picker-hue flex-1"
                min={0}
                max={360}
                step={1}
                value={[state.hsva.h]}
                onValueChange={(values) => {
                  const next = typeof values === "number" ? values : values[0]
                  if (next !== undefined)
                    change(setColorHsva(state, { h: next }))
                }}
              />
              <Text
                data-slot="color-picker-hue-value"
                className="cn-color-picker-slider-value w-10 text-right"
              >
                {Math.round(state.hsva.h)}°
              </Text>
            </View>
            <View
              data-slot="color-picker-alpha"
              className="cn-color-picker-slider-row flex-row items-center gap-3"
            >
              <Text className="w-10 text-xs text-muted-foreground">Alpha</Text>
              <Slider
                accessibilityLabel="Alpha"
                className="cn-color-picker-alpha flex-1"
                min={0}
                max={1}
                step={0.01}
                value={[state.hsva.a]}
                onValueChange={(values) => {
                  const next = typeof values === "number" ? values : values[0]
                  if (next !== undefined)
                    change(setColorHsva(state, { a: next }))
                }}
              />
              <Text
                data-slot="color-picker-alpha-value"
                className="cn-color-picker-slider-value w-10 text-right"
              >
                {Math.round(state.hsva.a * 100)}%
              </Text>
            </View>
          </View>
        </View>
        {/* The format heads its fields, as on a phone-width website. */}
        <View
          data-slot="color-picker-controls"
          className="cn-color-picker-controls gap-2"
        >
          <Select
            items={COLOR_FORMATS.map((value) => ({
              value,
              label: COLOR_FORMAT_LABELS[value],
            }))}
            value={format}
            onValueChange={(value) => {
              const next = COLOR_FORMATS.find((format) => format === value)
              if (next) {
                setFormat(next)
                // The same color again, written in the new format.
                const color = buildParsedColor(state.hsva)
                const formatted = formatColor(color, next)
                setLastEmitted(formatted)
                onValueChange?.(formatted, color)
              }
            }}
          >
            <SelectTrigger
              data-slot="color-picker-format"
              accessibilityLabel="Color format"
              size="sm"
              className="cn-color-picker-format self-start"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {COLOR_FORMATS.map((format) => (
                  <SelectItem key={format} value={format}>
                    {COLOR_FORMAT_LABELS[format]}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          <View
            data-slot="color-picker-fields"
            data-format={format}
            className="cn-color-picker-fields flex-row"
          >
            {format === "hex" && (
              <ColorChannelField
                label="Hex"
                shortLabel="#"
                channel="hex"
                chars={6}
                text={getHexText(parsed)}
                keyboardType="default"
                normalizeDraft={stripHexPrefix}
                onCommitText={(text) => commitText(readHexFieldText(text))}
              />
            )}
            {fields.map((field) => (
              <ColorChannelField
                key={field.channel}
                label={field.label}
                shortLabel={field.shortLabel}
                channel={field.channel}
                chars={field.chars}
                text={String(field.value)}
                onCommitText={(text) => {
                  const value = parseChannelText(field, text)
                  if (value !== null) setChannel(field, value)
                }}
                scrub={{ field, onScrub: (value) => setChannel(field, value) }}
              />
            ))}
          </View>
        </View>
        {swatches.length > 0 && (
          <ColorPickerSwatches
            swatches={swatches}
            current={parsed.hex}
            onPick={commitText}
          />
        )}
      </View>
    </DensityScope>
  )
}
function ColorPickerPopover({
  triggerLabel,
  triggerLabelPosition = "left",
  triggerShowValue = true,
  triggerShowRemove = false,
  onTriggerRemove,
  triggerClassName,
  open: prop,
  defaultOpen = false,
  onOpenChange,
  value,
  defaultValue = "#6b97ff",
  onValueChange,
  ...props
}: ColorPickerPopoverProps) {
  const [open, setOpen] = useControllableState({
    prop,
    defaultProp: defaultOpen,
    onChange: onOpenChange,
  })
  const [colorValue, setColor] = useControllableState<string>({
    prop: value,
    defaultProp: defaultValue,
  })
  const color = colorValue ?? defaultValue
  const label = triggerLabel && (
    <Text
      data-slot="color-picker-trigger-label"
      className="cn-color-picker-trigger-label"
    >
      {triggerLabel}
    </Text>
  )
  return (
    <View className="flex-row items-center gap-2">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <Button
              data-slot="color-picker-trigger"
              size={props.size}
              variant="outline"
              accessibilityLabel={triggerLabel ?? "Choose color"}
              className={cn("cn-color-picker-trigger", triggerClassName)}
            />
          }
        >
          {triggerLabelPosition === "left" && label}
          <ColorTile color={color} />
          {triggerShowValue && (
            <Text
              data-slot="color-picker-trigger-value"
              className="cn-color-picker-trigger-value"
            >
              {getHexLabel(color) ?? color}
            </Text>
          )}
          {triggerLabelPosition === "right" && label}
        </PopoverTrigger>
        <PopoverContent className="cn-color-picker-content">
          <ColorPicker
            value={color}
            onValueChange={(next, parsed) => {
              setColor(next)
              onValueChange?.(next, parsed)
            }}
            {...props}
          />
        </PopoverContent>
      </Popover>
      {triggerShowRemove && (
        <Button
          data-slot="color-picker-remove"
          className="cn-color-picker-remove"
          variant="ghost"
          size="icon"
          accessibilityLabel="Remove color"
          onPress={onTriggerRemove}
        >
          <XIcon />
        </Button>
      )}
    </View>
  )
}
export {
  ColorPicker,
  ColorPickerPopover,
  ColorSwatch,
  ColorTile,
  type ColorPickerPopoverProps,
  type ColorPickerProps,
  type ColorSwatchItem,
}
