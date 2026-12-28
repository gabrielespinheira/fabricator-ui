// Color, gradient and fill. Each opens its editor in a sheet on a phone and in
// a popover where there is room.
import * as React from "react"
import {
  ArrowLeftRightIcon,
  MinusIcon,
} from "@fabricator-ui/icons-react-native"
import { Image, View } from "react-native"
import { Gesture, GestureDetector } from "react-native-gesture-handler"
import Svg, { Defs, Line, Path, Pattern, Rect } from "react-native-svg"
import { useResolveClassNames } from "uniwind"

import {
  type ControlValueProps,
  useControl,
  useControlDraft,
} from "@/registry/fabricator/shared/hooks/use-controls"
import {
  formatHex,
  parseColor,
} from "@/registry/fabricator/shared/lib/color-model"
import {
  addGradientStop,
  changeFillType,
  DEFAULT_GRADIENT,
  FILL_LABELS,
  type FillValue,
  getColorAt,
  getGradientCss,
  getStopsCss,
  GRADIENT_LABELS,
  type GradientStop,
  type GradientType,
  type GradientValue,
  type ImageFit,
  moveGradientStop,
  removeGradientStop,
  reverseGradient,
  setStopColor,
} from "@/registry/fabricator/shared/lib/control-gradient-model"
import { useFeedback } from "@/registry/native/lib/feedback"
import { ColorPicker } from "@/registry/native/ui/color-picker"
import {
  ControlField,
  ControlPopup,
  ControlPopupContent,
  ControlPopupRoot,
  ControlPopupTrigger,
  type ControlRowOptions,
  renderInRow,
  withTitle,
} from "@/registry/native/ui/control"
import { ControlSegmented } from "@/registry/native/ui/control-choice"
import {
  ControlClear,
  ControlImage,
  type ControlImageProps,
} from "@/registry/native/ui/control-file"
import { ControlIconToggle } from "@/registry/native/ui/control-layout"
import {
  ControlAngle,
  ControlNumber,
} from "@/registry/native/ui/control-number"
import {
  ControlInput,
  ControlUnit,
  getControlName,
} from "@/registry/native/ui/control-text"
import { Text } from "@/registry/native/ui/text"

// The color picker's gestures end on the UI thread, where nothing says so. An
// edit has ended when the color has rested this long, or its surface closed.
const COLOR_REST_MS = 300

/** The picker inside a surface, telling when a color has come to rest. */
function PanelColorPicker({
  onCommit,
  onValueChange,
  ...props
}: React.ComponentProps<typeof ColorPicker> & { onCommit: () => void }) {
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const commit = React.useEffectEvent(() => {
    timer.current = null
    onCommit()
  })
  React.useEffect(
    () => () => {
      if (timer.current === null) return
      clearTimeout(timer.current)
      commit()
    },
    []
  )
  return (
    <View className="cn-control-popup-item">
      <ColorPicker
        className="cn-control-picker"
        onValueChange={(text, color) => {
          onValueChange?.(text, color)
          if (timer.current !== null) clearTimeout(timer.current)
          timer.current = setTimeout(commit, COLOR_REST_MS)
        }}
        {...props}
      />
    </View>
  )
}

// MARK: Swatch

const CHECK = 4

/** Checks behind a color, so its opacity shows. */
function Checks() {
  const { color } = useResolveClassNames("text-foreground/15")
  return (
    <Svg width="100%" height="100%" style={FILL_PARENT}>
      <Defs>
        <Pattern
          id="checks"
          patternUnits="userSpaceOnUse"
          width={CHECK * 2}
          height={CHECK * 2}
        >
          <Rect width={CHECK} height={CHECK} fill={String(color)} />
          <Rect
            x={CHECK}
            y={CHECK}
            width={CHECK}
            height={CHECK}
            fill={String(color)}
          />
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#checks)" />
    </Svg>
  )
}

const FILL_PARENT = { position: "absolute", inset: 0 } as const

const WEDGES = 36

/** A slice of a 100 by 100 box's circle, from its centre past its corners. */
function getWedge(index: number) {
  const point = (turn: number) => {
    const angle = turn * Math.PI * 2 - Math.PI / 2
    return `${(50 + 75 * Math.cos(angle)).toFixed(2)},${(50 + 75 * Math.sin(angle)).toFixed(2)}`
  }
  // A little past the next slice's start, so no seam shows between them.
  return `M50,50 L${point(index / WEDGES)} L${point((index + 1.1) / WEDGES)} Z`
}

/** React Native draws no conic gradient, so slices of color stand in for it. */
function ConicFill({ angle, stops }: GradientValue) {
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox="0 0 100 100"
      preserveAspectRatio="xMidYMid slice"
      style={[FILL_PARENT, { transform: [{ rotate: `${angle}deg` }] }]}
    >
      {Array.from({ length: WEDGES }, (_, index) => (
        <Path
          key={index}
          d={getWedge(index)}
          fill={getColorAt(stops, ((index + 0.5) / WEDGES) * 100)}
        />
      ))}
    </Svg>
  )
}

function isOpaque(color: string) {
  return (parseColor(color)?.a ?? 1) === 1
}

function hasOpacity(fill: FillValue) {
  if (fill.type === "solid") return !isOpaque(fill.color)
  return (
    fill.type === "gradient" &&
    fill.gradient.stops.some(({ color }) => !isOpaque(color))
  )
}

function FillLayer({ fill }: { fill: FillValue }) {
  if (fill.type === "solid")
    return <View style={[FILL_PARENT, { backgroundColor: fill.color }]} />
  if (fill.type === "image")
    return fill.src ? (
      <Image
        source={{ uri: fill.src }}
        accessible={false}
        resizeMode="cover"
        style={FILL_PARENT}
      />
    ) : null
  if (fill.gradient.type === "conic") return <ConicFill {...fill.gradient} />
  return (
    <View
      style={[
        FILL_PARENT,
        { experimental_backgroundImage: getGradientCss(fill.gradient) },
      ]}
    />
  )
}

/** A line across a swatch with nothing in it. */
function EmptyMark() {
  const { color } = useResolveClassNames("text-destructive-mark")
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox="0 0 20 20"
      preserveAspectRatio="none"
      style={FILL_PARENT}
    >
      <Line
        x1="0"
        y1="20"
        x2="20"
        y2="0"
        stroke={String(color)}
        strokeWidth={1.5}
      />
    </Svg>
  )
}

/** Two halves for a selection whose colors differ. */
function MixedMark() {
  const { color: first } = useResolveClassNames("text-muted-foreground")
  const { backgroundColor: second } = useResolveClassNames("bg-border")
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox="0 0 20 20"
      preserveAspectRatio="none"
      style={FILL_PARENT}
    >
      <Path d="M0,0 H20 L0,20 Z" fill={String(first)} />
      <Path d="M20,0 V20 H0 Z" fill={String(second)} />
    </Svg>
  )
}

function Swatch({
  fill,
  isMixed = false,
}: {
  fill?: FillValue
  isMixed?: boolean
}) {
  const isEmpty = !fill || (fill.type === "image" && !fill.src)
  return (
    <View
      data-slot="control-swatch"
      aria-hidden
      pointerEvents="none"
      className="cn-control-swatch relative shrink-0 overflow-hidden"
    >
      {isMixed ? (
        <MixedMark />
      ) : isEmpty ? (
        <EmptyMark />
      ) : (
        <>
          {hasOpacity(fill) ? <Checks /> : null}
          <FillLayer fill={fill} />
        </>
      )}
      <View className="cn-control-swatch-ring absolute inset-0" />
    </View>
  )
}

// MARK: Color

/** A color as the field writes it: six digits, without the #. */
function getColorText(color: string | undefined) {
  if (!color) return ""
  const rgba = parseColor(color)
  return rgba
    ? formatHex({ ...rgba, a: 1 })
        .replace("#", "")
        .toUpperCase()
    : color
}

/** What typed text means as a color. Bare hex digits need no #. */
function readColorText(text: string, alpha: number) {
  const trimmed = text.trim()
  const rgba = parseColor(
    /^[\da-f]{3,8}$/i.test(trimmed) ? `#${trimmed}` : trimmed
  )
  if (!rgba) return null
  return formatHex(rgba.a === 1 ? { ...rgba, a: alpha } : rgba)
}

type ControlColorProps = ControlValueProps<string | null> &
  ControlRowOptions & {
    /** Adds × to take the color away. The value is then null. */
    clearable?: boolean
    /** Hides the opacity beside the hex. */
    hideAlpha?: boolean
    swatches?: React.ComponentProps<typeof ColorPicker>["swatches"]
    placeholder?: string
    /** Names the picker, and the control when there is no label. */
    title?: string
    "aria-label"?: string
  }

function ControlColor(props: ControlColorProps) {
  return renderInRow(ColorField, withTitle(props))
}

function ColorField({
  clearable = false,
  hideAlpha = false,
  swatches,
  placeholder = "None",
  title = "Color",
  "aria-label": ariaLabel,
  ...props
}: Omit<ControlColorProps, keyof ControlRowOptions>) {
  const control = useControl<string | null>(props)
  const color = control.value ?? undefined
  const alpha = (color ? parseColor(color)?.a : undefined) ?? 1
  const canEdit = !control.isDisabled && !control.isReadOnly
  const draft = useControlDraft(getColorText(color), (text) => {
    const next = readColorText(text, alpha)
    if (next) control.choose(next)
  })
  return (
    <ControlPopupRoot>
      <ControlField
        data-slot="control-color"
        variant={control.variant}
        isDisabled={control.isDisabled}
        isInvalid={control.isInvalid}
      >
        <ControlPopupTrigger
          data-slot="control-swatch-trigger"
          disabled={!canEdit}
          accessibilityLabel={`Pick ${title.toLowerCase()}`}
          className="cn-control-swatch-trigger shrink-0 items-center justify-center self-stretch active:opacity-70"
        >
          <Swatch
            fill={color ? { type: "solid", color } : undefined}
            isMixed={control.isMixed}
          />
        </ControlPopupTrigger>
        <ControlInput
          autoCapitalize="characters"
          returnKeyType="done"
          selectTextOnFocus
          value={draft.text}
          placeholder={control.isMixed ? "Mixed" : placeholder}
          editable={canEdit}
          accessibilityLabel={getControlName(control.label ?? title, ariaLabel)}
          isInvalid={control.isInvalid}
          onChangeText={draft.setDraft}
          onBlur={draft.commitDraft}
        />
        {color && !hideAlpha ? (
          <ControlUnit>{`${Math.round(alpha * 100)}%`}</ControlUnit>
        ) : null}
        {clearable && color && canEdit ? (
          <ControlClear
            label={`Remove ${title.toLowerCase()}`}
            onPress={() => control.choose(null)}
          />
        ) : null}
      </ControlField>
      <ControlPopupContent title={title} align="start">
        <PanelColorPicker
          value={color ?? "#000000"}
          swatches={swatches}
          onValueChange={(_text, parsed) => control.setValue(parsed.hex)}
          onCommit={control.commit}
        />
      </ControlPopupContent>
    </ControlPopupRoot>
  )
}

// MARK: Gradient

type GradientEditorProps = {
  value: GradientValue
  onValueChange: (value: GradientValue) => void
  onValueCommitted: () => void
}

const GRADIENT_OPTIONS = (["linear", "radial", "conic"] as const).map(
  (value) => ({ value, label: GRADIENT_LABELS[value] })
)

const STOP_ACTIONS = [
  { name: "increment" },
  { name: "decrement" },
  { name: "delete", label: "Remove stop" },
]

// A finger this close to a stop takes it; anywhere else adds one.
const STOP_REACH = 22

function findStop(stops: readonly GradientStop[], x: number, width: number) {
  let nearest = -1
  let distance = STOP_REACH
  for (const [index, { position }] of stops.entries()) {
    const away = Math.abs((position / 100) * width - x)
    if (away > distance) continue
    nearest = index
    distance = away
  }
  return nearest
}

/** The bar, its stops, and the rows of the stop that is selected. */
function GradientEditor({
  value,
  onValueChange,
  onValueCommitted,
}: GradientEditorProps) {
  const feedback = useFeedback()
  const [selected, setSelected] = React.useState(0)
  const index = Math.min(selected, value.stops.length - 1)
  const stop = value.stops[index]
  const width = React.useRef(1)
  // A finger reports faster than the panel renders, so a drag goes on from its
  // own last step and not from the last one drawn.
  const drag = React.useRef({ value, index: 0 })
  React.useLayoutEffect(() => {
    drag.current.value = value
  })

  const change = (next: { value: GradientValue; index: number }) => {
    drag.current = next
    setSelected(next.index)
    onValueChange(next.value)
  }
  const place = (from: GradientValue, at: number, position: number) =>
    change(moveGradientStop(from, at, position))
  const remove = (at: number) => {
    const next = removeGradientStop(value, at)
    if (next === value) return
    change({ value: next, index: Math.max(0, at - 1) })
    onValueCommitted()
  }
  const gesture = Gesture.Pan()
    .minDistance(0)
    .runOnJS(true)
    .onBegin(({ x }) => {
      const at = findStop(value.stops, x, width.current)
      feedback("tick")
      if (at < 0) change(addGradientStop(value, (x / width.current) * 100))
      else {
        drag.current = { value, index: at }
        setSelected(at)
      }
    })
    .onChange(({ x }) => {
      const { value: from, index: at } = drag.current
      place(from, at, (x / width.current) * 100)
    })
    .onFinalize(onValueCommitted)

  return (
    <>
      <View className="cn-control-popup-item cn-control-gradient-toolbar flex-row">
        <ControlSegmented
          aria-label="Gradient type"
          options={GRADIENT_OPTIONS}
          value={value.type}
          onValueChange={(type) => {
            onValueChange({ ...value, type: type as GradientType })
            onValueCommitted()
          }}
        />
        <ControlIconToggle
          label="Reverse"
          onPress={() => {
            onValueChange(reverseGradient(value))
            onValueCommitted()
          }}
        >
          <ArrowLeftRightIcon />
        </ControlIconToggle>
      </View>
      <GestureDetector gesture={gesture}>
        <View
          data-slot="control-gradient-bar"
          className="cn-control-gradient-bar relative"
          onLayout={(event) => {
            width.current = event.nativeEvent.layout.width
          }}
        >
          <View className="cn-control-gradient-track absolute inset-0 overflow-hidden">
            <Checks />
            <View
              style={[
                FILL_PARENT,
                { experimental_backgroundImage: getStopsCss(value.stops) },
              ]}
            />
          </View>
          {value.stops.map((entry, at) => (
            <View
              key={at}
              data-slot="control-gradient-stop"
              data-selected={at === index}
              accessible
              accessibilityRole="adjustable"
              accessibilityLabel={`Stop ${at + 1}, ${entry.color}`}
              accessibilityValue={{ min: 0, max: 100, now: entry.position }}
              accessibilityActions={STOP_ACTIONS}
              onAccessibilityAction={({ nativeEvent: { actionName } }) => {
                if (actionName === "delete") {
                  remove(at)
                  return
                }
                const by = actionName === "increment" ? 5 : -5
                place(value, at, entry.position + by)
                onValueCommitted()
              }}
              className="cn-control-gradient-stop absolute"
              style={{ left: `${entry.position}%` }}
            >
              <View
                className="cn-control-gradient-stop-fill flex-1"
                style={{ backgroundColor: entry.color }}
              />
            </View>
          ))}
        </View>
      </GestureDetector>
      {stop ? (
        <>
          <ControlColor
            label="Color"
            value={stop.color}
            onValueChange={(color) => {
              if (color) onValueChange(setStopColor(value, index, color))
            }}
            onValueCommitted={onValueCommitted}
          />
          <ControlNumber
            label="Position"
            min={0}
            max={100}
            unit="%"
            value={stop.position}
            onValueChange={(position) => place(value, index, position)}
            onValueCommitted={onValueCommitted}
            actions={
              value.stops.length > 2 ? (
                <ControlIconToggle
                  label="Remove stop"
                  onPress={() => remove(index)}
                >
                  <MinusIcon />
                </ControlIconToggle>
              ) : null
            }
          />
        </>
      ) : null}
      {value.type === "radial" ? null : (
        <ControlAngle
          label="Angle"
          value={value.angle}
          onValueChange={(angle) => onValueChange({ ...value, angle })}
          onValueCommitted={onValueCommitted}
        />
      )}
    </>
  )
}

type ControlGradientProps = ControlValueProps<GradientValue> &
  ControlRowOptions & { title?: string }

function ControlGradient(props: ControlGradientProps) {
  return renderInRow(GradientField, withTitle(props))
}

function GradientField({
  title = "Gradient",
  ...props
}: Omit<ControlGradientProps, keyof ControlRowOptions>) {
  const control = useControl<GradientValue>(props)
  const value = control.value ?? DEFAULT_GRADIENT
  const text = control.isMixed
    ? "Mixed"
    : control.value
      ? GRADIENT_LABELS[value.type]
      : "None"
  return (
    <ControlPopup
      title={title}
      valueText={text}
      variant={control.variant}
      isDisabled={control.isDisabled || control.isReadOnly}
      isInvalid={control.isInvalid}
      trigger={
        <>
          <Swatch
            fill={
              control.value ? { type: "gradient", gradient: value } : undefined
            }
            isMixed={control.isMixed}
          />
          <Text
            data-empty={!control.value}
            numberOfLines={1}
            className="cn-control-trigger-text min-w-0 flex-1"
          >
            {text}
          </Text>
        </>
      }
    >
      <GradientEditor
        value={value}
        onValueChange={control.setValue}
        onValueCommitted={control.commit}
      />
    </ControlPopup>
  )
}

// MARK: Fill

const ALL_FILL_TYPES: readonly FillValue["type"][] = [
  "solid",
  "gradient",
  "image",
]

const FIT_OPTIONS = [
  { value: "fill", label: "Fill" },
  { value: "fit", label: "Fit" },
  { value: "tile", label: "Tile" },
]

type ControlFillProps = ControlValueProps<FillValue | null> &
  ControlRowOptions &
  Pick<ControlImageProps, "onPick" | "onUpload"> & {
    /** The fills it offers. */
    types?: readonly FillValue["type"][]
    clearable?: boolean
    title?: string
  }

/** A color, a gradient or an image, in one control. */
function ControlFill(props: ControlFillProps) {
  return renderInRow(FillField, withTitle(props))
}

function FillField({
  types = ALL_FILL_TYPES,
  clearable = false,
  onPick,
  onUpload,
  title = "Fill",
  ...props
}: Omit<ControlFillProps, keyof ControlRowOptions>) {
  const control = useControl<FillValue | null>(props)
  const fill = control.value ?? undefined
  const type = fill?.type ?? types[0] ?? "solid"
  const canEdit = !control.isDisabled && !control.isReadOnly
  const canClear = clearable && fill !== undefined && canEdit
  const text = control.isMixed
    ? "Mixed"
    : !fill
      ? "None"
      : fill.type === "solid"
        ? getColorText(fill.color)
        : fill.type === "gradient"
          ? GRADIENT_LABELS[fill.gradient.type]
          : FILL_LABELS.image
  return (
    <View className="cn-control-removable relative min-w-0 flex-1 flex-row items-center">
      <ControlPopup
        title={title}
        valueText={text}
        variant={control.variant}
        isDisabled={!canEdit}
        isInvalid={control.isInvalid}
        hasClear={canClear}
        trigger={
          <>
            <Swatch fill={fill} isMixed={control.isMixed} />
            <Text
              data-empty={!fill}
              numberOfLines={1}
              className="cn-control-trigger-text min-w-0 flex-1"
            >
              {text}
            </Text>
          </>
        }
      >
        {types.length > 1 ? (
          <View className="cn-control-popup-item flex-row">
            <ControlSegmented
              aria-label="Fill type"
              options={types.map((value) => ({
                value,
                label: FILL_LABELS[value],
              }))}
              value={fill ? type : null}
              onValueChange={(next) =>
                control.choose(changeFillType(fill, next as FillValue["type"]))
              }
            />
          </View>
        ) : null}
        {type === "solid" ? (
          <PanelColorPicker
            value={fill?.type === "solid" ? fill.color : "#000000"}
            onValueChange={(_text, { hex }) =>
              control.setValue({ type: "solid", color: hex })
            }
            onCommit={control.commit}
          />
        ) : null}
        {fill?.type === "gradient" ? (
          <GradientEditor
            value={fill.gradient}
            onValueChange={(gradient) =>
              control.setValue({ type: "gradient", gradient })
            }
            onValueCommitted={control.commit}
          />
        ) : null}
        {fill?.type === "image" ? (
          <>
            <ControlImage
              label="Image"
              value={fill.src}
              onPick={onPick}
              onUpload={onUpload}
              onValueChange={(src) => control.choose({ ...fill, src })}
            />
            <ControlSegmented
              label="Size"
              options={FIT_OPTIONS}
              value={fill.fit}
              onValueChange={(fit) =>
                control.choose({ ...fill, fit: fit as ImageFit })
              }
            />
          </>
        ) : null}
      </ControlPopup>
      {canClear ? (
        <View className="cn-control-removable-clear absolute inset-y-0 end-0 justify-center">
          <ControlClear
            label={`Remove ${title.toLowerCase()}`}
            onPress={() => control.choose(null)}
          />
        </View>
      ) : null}
    </View>
  )
}

export {
  ControlClear,
  ControlColor,
  ControlFill,
  ControlGradient,
  Swatch as ControlSwatch,
  type ControlColorProps,
  type ControlFillProps,
  type ControlGradientProps,
}
