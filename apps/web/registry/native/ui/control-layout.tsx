// Values made of several numbers: two axes and their link, a point on a pad, a
// size that can hug or fill, the four sides, the four corners and the place in
// a box. Each is one value of the panel, set in one change.
import * as React from "react"
import {
  IconProvider,
  LinkIcon,
  SquareDashedIcon,
  UnlinkIcon,
} from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { Pressable, View } from "react-native"
import { Gesture, GestureDetector } from "react-native-gesture-handler"

import {
  type ControlNumberProps,
  type ControlValueProps,
  useControl,
} from "@/registry/fabricator/shared/hooks/use-controls"
import {
  type Corners,
  getSidesMode,
  MIXED,
  scaleLinked,
  setSides,
  type Sides,
  type SidesMode,
} from "@/registry/fabricator/shared/lib/controls-model"
import { useFeedback } from "@/registry/native/lib/feedback"
import { useMarkIcon } from "@/registry/native/lib/icon-stroke"
import { StateFill } from "@/registry/native/lib/press-wash"
import {
  ControlField,
  type ControlRowOptions,
  renderInRow,
} from "@/registry/native/ui/control"
import { ControlNumberField } from "@/registry/native/ui/control-number"
import { getControlName } from "@/registry/native/ui/control-text"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/registry/native/ui/select"
import { Text, TextStyle } from "@/registry/native/ui/text"

type NumberOptions = Pick<
  ControlNumberProps,
  "min" | "max" | "step" | "largeStep" | "smallStep" | "precision"
> & { unit?: string }

/** What the fields of one shared value have in common. */
function getFieldProps<T>(
  control: ReturnType<typeof useControl<T>>,
  options: NumberOptions
) {
  return {
    ...options,
    claimsLabel: false,
    disabled: control.isDisabled,
    readOnly: control.isReadOnly,
    onValueCommitted: control.commit,
  }
}

/** One number of a value made of several. */
function getPart(value: unknown, key: string) {
  return typeof value === "object" && value !== null && key in value
    ? (value as Record<string, unknown>)[key]
    : undefined
}

function ControlIconToggle({
  label,
  pressed,
  className,
  children,
  onPress,
  ...props
}: Omit<React.ComponentProps<typeof Pressable>, "children"> & {
  label: string
  /** On or off; left out for a button that only acts. */
  pressed?: boolean
  children?: React.ReactNode
}) {
  const feedback = useFeedback()
  const icon = useMarkIcon()
  return (
    <Pressable
      data-slot="control-toggle"
      role="button"
      accessibilityLabel={label}
      aria-pressed={pressed}
      accessibilityState={
        pressed === undefined ? undefined : { selected: pressed }
      }
      className={cn(
        "cn-control-icon-button shrink-0 items-center justify-center active:bg-active disabled:opacity-50",
        className
      )}
      onPress={(event) => {
        feedback("tick")
        onPress?.(event)
      }}
      {...props}
    >
      <TextStyle
        className={
          pressed
            ? cn("cn-control-icon-button-text-pressed")
            : cn("cn-control-icon-button-text")
        }
      >
        <IconProvider size={icon.size} strokeWidth={icon.strokeWidth}>
          {children}
        </IconProvider>
      </TextStyle>
    </Pressable>
  )
}

// MARK: Vector

type VectorValue = Record<string, number>

type ControlAxis = {
  key: string
  /** The letter in the field. */
  label: string
  /** Its full name, for screen readers. */
  name?: string
}

const XY: readonly ControlAxis[] = [
  { key: "x", label: "X" },
  { key: "y", label: "Y" },
]

type ControlVectorProps = ControlValueProps<VectorValue> &
  NumberOptions &
  ControlRowOptions & {
    /** The numbers it holds. X and Y when left out. */
    axes?: readonly ControlAxis[]
    /** Adds a toggle that keeps the axes in proportion. */
    linkable?: boolean
    linked?: boolean
    defaultLinked?: boolean
    onLinkedChange?: (linked: boolean) => void
  }

/** Two or more numbers that belong together: position, scale, a 3D rotation. */
function ControlVector(props: ControlVectorProps) {
  return renderInRow(VectorField, props)
}

function VectorField({
  axes = XY,
  linkable = false,
  linked: linkedProp,
  defaultLinked = false,
  onLinkedChange,
  min,
  max,
  step,
  largeStep,
  smallStep,
  precision,
  unit,
  ...props
}: Omit<ControlVectorProps, keyof ControlRowOptions>) {
  const control = useControl<VectorValue>(props)
  const [isLinkedByDefault, setIsLinked] = React.useState(defaultLinked)
  const isLinked = linkable && (linkedProp ?? isLinkedByDefault)
  const values = control.value ?? {}
  const field = getFieldProps(control, {
    min,
    max,
    step,
    largeStep,
    smallStep,
    precision,
    unit,
  })
  return (
    <>
      {axes.map(({ key, label, name = label }) => (
        <ControlNumberField
          key={key}
          {...field}
          prefix={label}
          prefixName={name}
          value={control.isMixed ? MIXED : (values[key] ?? null)}
          getMixedStart={() => getPart(control.getMixedStart(), key)}
          onValueChange={(next) =>
            control.setValue(
              isLinked
                ? scaleLinked(values, key, next)
                : { ...values, [key]: next }
            )
          }
        />
      ))}
      {linkable ? (
        <ControlIconToggle
          label="Keep proportions"
          pressed={isLinked}
          disabled={control.isDisabled || control.isReadOnly}
          onPress={() => {
            setIsLinked(!isLinked)
            onLinkedChange?.(!isLinked)
          }}
        >
          {isLinked ? <LinkIcon /> : <UnlinkIcon />}
        </ControlIconToggle>
      ) : null}
    </>
  )
}

// MARK: Point

type PointValue = { x: number; y: number }

type ControlPointProps = ControlValueProps<PointValue> &
  Omit<NumberOptions, "min" | "max"> &
  ControlRowOptions & {
    /** The least and most of both axes. */
    min?: number
    max?: number
  }

/** A place on a pad, for an origin, a light or a focal point. */
function ControlPoint(props: ControlPointProps) {
  return renderInRow(PointField, props)
}

function PointField({
  min = 0,
  max = 100,
  step = 1,
  largeStep,
  smallStep,
  precision,
  unit = "%",
  ...props
}: Omit<ControlPointProps, keyof ControlRowOptions>) {
  const control = useControl<PointValue>(props)
  const { x, y } = control.value ?? { x: min, y: min }
  const canEdit = !control.isDisabled && !control.isReadOnly
  const pad = React.useRef({ width: 1, height: 1 })
  const toShare = (value: number) =>
    `${Math.min(1, Math.max(0, (value - min) / (max - min))) * 100}%` as const
  const follow = (left: number, top: number) => {
    const read = (share: number) => {
      const value = min + Math.min(1, Math.max(0, share)) * (max - min)
      return Number((Math.round(value / step) * step).toFixed(4))
    }
    const next = {
      x: read(left / pad.current.width),
      y: read(top / pad.current.height),
    }
    if (next.x !== x || next.y !== y) control.setValue(next)
  }
  const gesture = Gesture.Pan()
    .enabled(canEdit)
    .minDistance(0)
    .runOnJS(true)
    .onBegin((event) => follow(event.x, event.y))
    .onUpdate((event) => follow(event.x, event.y))
    .onFinalize(control.commit)
  const field = getFieldProps(control, {
    min,
    max,
    step,
    largeStep,
    smallStep,
    precision,
    unit,
  })
  return (
    <View className="cn-control-point min-w-0 flex-1 flex-row">
      <GestureDetector gesture={gesture}>
        <ControlField
          data-slot="control-pad"
          // The fields beside it do the same for a screen reader.
          aria-hidden
          variant={control.variant}
          isDisabled={control.isDisabled}
          isInvalid={control.isInvalid}
          className="cn-control-pad overflow-hidden"
          onLayout={(event) => {
            pad.current = event.nativeEvent.layout
          }}
        >
          <View className="cn-control-pad-line absolute inset-y-0 left-1/2 w-px" />
          <View className="cn-control-pad-line absolute inset-x-0 top-1/2 h-px" />
          <View
            data-mixed={control.isMixed}
            className="cn-control-pad-thumb absolute"
            style={{ left: toShare(x), top: toShare(y) }}
          />
        </ControlField>
      </GestureDetector>
      <View className="cn-control-point-fields min-w-0 flex-1">
        {XY.map(({ key, label }) => (
          <View key={key} className="flex-row">
            <ControlNumberField
              {...field}
              prefix={label}
              value={control.isMixed ? MIXED : key === "x" ? x : y}
              onValueChange={(next) =>
                control.setValue(key === "x" ? { x: next, y } : { x, y: next })
              }
            />
          </View>
        ))}
      </View>
    </View>
  )
}

// MARK: Size

type SizeMode = "fixed" | "hug" | "fill"

type SizeValue = number | "hug" | "fill"

const SIZE_LABELS: Record<SizeMode, string> = {
  fixed: "Fixed",
  hug: "Hug",
  fill: "Fill",
}

const ALL_SIZE_MODES: readonly SizeMode[] = ["fixed", "hug", "fill"]

type ControlSizeProps = ControlValueProps<SizeValue> &
  NumberOptions &
  ControlRowOptions & {
    modes?: readonly SizeMode[]
    /** The size it has now, taken over when it turns fixed. */
    measured?: number
  }

/** A width or height: a number, or as wide as its content or its parent. */
function ControlSize(props: ControlSizeProps) {
  return renderInRow(SizeField, props)
}

function SizeField({
  modes = ALL_SIZE_MODES,
  measured = 100,
  min = 0,
  max,
  step,
  largeStep,
  smallStep,
  precision,
  unit = "px",
  ...props
}: Omit<ControlSizeProps, keyof ControlRowOptions>) {
  const control = useControl<SizeValue>(props)
  const { value } = control
  const mode: SizeMode = typeof value === "string" ? value : "fixed"
  const text = control.isMixed ? "Mixed" : SIZE_LABELS[mode]
  const field = getFieldProps(control, {
    min,
    max,
    step,
    largeStep,
    smallStep,
    precision,
    unit,
  })
  return (
    <>
      <ControlNumberField
        {...field}
        claimsLabel={mode === "fixed"}
        // Typing a number over Hug or Fill fixes the size at it.
        placeholder={mode === "fixed" ? undefined : SIZE_LABELS[mode]}
        value={
          control.isMixed ? MIXED : typeof value === "number" ? value : null
        }
        getMixedStart={control.getMixedStart}
        onValueChange={control.setValue}
      />
      <Select
        items={modes.map((entry) => ({
          value: entry,
          label: SIZE_LABELS[entry],
        }))}
        value={control.isMixed ? null : mode}
        disabled={control.isDisabled || control.isReadOnly}
        onValueChange={(next) => {
          if (next === "fixed" || next === null) control.choose(measured)
          else control.choose(next)
        }}
      >
        <SelectTrigger
          data-variant={control.variant}
          accessibilityLabel={getControlName(control.label, text)}
          className="cn-control-select cn-control-size-mode"
        >
          <Text numberOfLines={1} className="min-w-0 flex-1">
            {text}
          </Text>
        </SelectTrigger>
        <SelectContent align="end">
          {modes.map((entry) => (
            <SelectItem key={entry} value={entry}>
              {SIZE_LABELS[entry]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </>
  )
}

// MARK: Sides and corners

type QuadField<K extends string> = {
  keys: readonly K[]
  label: string
  short: string
}

type Quad<K extends string> = Record<K, number>

type QuadLayout<K extends string> = {
  /** The fewest fields that show these values. */
  getMode: (value: Quad<K>) => SidesMode
  /** Its fields in each mode but `all`, two in a line. */
  fields: Partial<Record<SidesMode, readonly QuadField<K>[]>>
  modes: readonly SidesMode[]
  empty: Quad<K>
  /** The toggle's name in each mode. */
  labels: Record<SidesMode, string>
}

const SIDES: QuadLayout<keyof Sides> = {
  getMode: getSidesMode,
  modes: ["all", "axis", "each"],
  empty: { top: 0, right: 0, bottom: 0, left: 0 },
  labels: {
    all: "Set the axes apart",
    axis: "Set each side",
    each: "Set all sides together",
  },
  fields: {
    axis: [
      { keys: ["left", "right"], label: "Horizontal", short: "H" },
      { keys: ["top", "bottom"], label: "Vertical", short: "V" },
    ],
    each: [
      { keys: ["top"], label: "Top", short: "T" },
      { keys: ["right"], label: "Right", short: "R" },
      { keys: ["bottom"], label: "Bottom", short: "B" },
      { keys: ["left"], label: "Left", short: "L" },
    ],
  },
}

const CORNERS: QuadLayout<keyof Corners> = {
  getMode: (value) =>
    new Set(Object.values(value)).size === 1 ? "all" : "each",
  modes: ["all", "each"],
  empty: { topLeft: 0, topRight: 0, bottomRight: 0, bottomLeft: 0 },
  labels: {
    all: "Set each corner",
    axis: "Set each corner",
    each: "Set all corners together",
  },
  fields: {
    each: [
      { keys: ["topLeft"], label: "Top left", short: "TL" },
      { keys: ["topRight"], label: "Top right", short: "TR" },
      { keys: ["bottomLeft"], label: "Bottom left", short: "BL" },
      { keys: ["bottomRight"], label: "Bottom right", short: "BR" },
    ],
  },
}

const MODE_ORDER: Record<SidesMode, number> = { all: 0, axis: 1, each: 2 }

type ControlSidesProps = ControlValueProps<Sides> &
  NumberOptions &
  ControlRowOptions

/** Padding or margin: one number, two axes or four sides. */
function ControlSides(props: ControlSidesProps) {
  return renderInRow(SidesField, props)
}

function SidesField(props: Omit<ControlSidesProps, keyof ControlRowOptions>) {
  return <QuadControl {...props} quad={SIDES} />
}

type ControlCornersProps = ControlValueProps<Corners> &
  NumberOptions &
  ControlRowOptions

/** Corner radius: one number or four. */
function ControlCorners(props: ControlCornersProps) {
  return renderInRow(CornersField, props)
}

function CornersField(
  props: Omit<ControlCornersProps, keyof ControlRowOptions>
) {
  return <QuadControl {...props} quad={CORNERS} />
}

function QuadControl<K extends string>({
  quad,
  min = 0,
  max,
  step,
  largeStep,
  smallStep,
  precision,
  unit,
  ...props
}: ControlValueProps<Quad<K>> & NumberOptions & { quad: QuadLayout<K> }) {
  const control = useControl<Quad<K>>(props)
  const value = control.value ?? quad.empty
  const [chosen, setChosen] = React.useState<SidesMode>("all")
  // Values that differ open the fields that can tell them apart.
  const needed = quad.getMode(value)
  const mode = MODE_ORDER[needed] > MODE_ORDER[chosen] ? needed : chosen
  const keys = Object.keys(quad.empty) as K[]
  const first = value[keys[0]!]
  const field = getFieldProps(control, {
    min,
    max,
    step,
    largeStep,
    smallStep,
    precision,
    unit,
  })
  const fields = quad.fields[mode] ?? []
  const lines = [fields.slice(0, 2), fields.slice(2)].filter(
    (line) => line.length > 0
  )
  return (
    <View className="cn-control-quad min-w-0 flex-1 flex-row items-start">
      {mode === "all" ? (
        <ControlNumberField
          {...field}
          claimsLabel
          value={control.isMixed ? MIXED : first}
          onValueChange={(next) =>
            control.setValue(setSides(value, keys, next))
          }
        />
      ) : (
        <View className="cn-control-quad-fields min-w-0 flex-1">
          {lines.map((line) => (
            <View
              key={line[0]!.label}
              className="cn-control-quad-line flex-row items-center"
            >
              {line.map(({ keys: own, label, short }) => (
                <ControlNumberField
                  key={label}
                  {...field}
                  prefix={short}
                  prefixName={label}
                  value={control.isMixed ? MIXED : value[own[0]!]}
                  onValueChange={(next) =>
                    control.setValue(setSides(value, own, next))
                  }
                />
              ))}
            </View>
          ))}
        </View>
      )}
      <ControlIconToggle
        label={quad.labels[mode]}
        pressed={mode !== "all"}
        disabled={control.isDisabled || control.isReadOnly}
        onPress={() => {
          const next = quad.modes[quad.modes.indexOf(mode) + 1] ?? "all"
          setChosen(next)
          // Back to one number: the first side's, for all of them.
          if (next === "all" && needed !== "all")
            control.choose(setSides(value, keys, first))
        }}
      >
        <SquareDashedIcon />
      </ControlIconToggle>
    </View>
  )
}

// MARK: Alignment

type AlignmentPlace = "start" | "center" | "end"

type ControlAlignmentValue = { x: AlignmentPlace; y: AlignmentPlace }

const PLACES: readonly AlignmentPlace[] = ["start", "center", "end"]

const PLACE_NAMES = {
  x: { start: "left", center: "center", end: "right" },
  y: { start: "Top", center: "Middle", end: "Bottom" },
} as const

type ControlAlignmentProps = ControlValueProps<ControlAlignmentValue> &
  ControlRowOptions & { "aria-label"?: string }

/** Where content sits in its box: nine places to press. */
function ControlAlignment(props: ControlAlignmentProps) {
  return renderInRow(AlignmentField, props)
}

function AlignmentField({
  "aria-label": ariaLabel,
  ...props
}: Omit<ControlAlignmentProps, keyof ControlRowOptions>) {
  const control = useControl<ControlAlignmentValue>(props)
  const { value } = control
  const canEdit = !control.isDisabled && !control.isReadOnly
  const feedback = useFeedback()
  return (
    <ControlField
      data-slot="control-alignment"
      role="radiogroup"
      accessibilityLabel={getControlName(control.label, ariaLabel)}
      variant={control.variant}
      isDisabled={control.isDisabled}
      isInvalid={control.isInvalid}
      className="cn-control-alignment"
    >
      <View className="flex-1 self-stretch">
        {PLACES.map((y) => (
          <View key={y} className="flex-1 flex-row">
            {PLACES.map((x) => {
              const isChecked = value?.x === x && value.y === y
              return (
                <Pressable
                  key={x}
                  data-slot="control-alignment-place"
                  role="radio"
                  aria-checked={isChecked}
                  accessibilityLabel={`${PLACE_NAMES.y[y]} ${PLACE_NAMES.x[x]}`}
                  disabled={!canEdit}
                  className="cn-control-alignment-place flex-1 items-center justify-center"
                  onPress={() => {
                    if (isChecked) return
                    feedback("tick")
                    control.choose({ x, y })
                  }}
                >
                  <View className="cn-control-alignment-dot" />
                  {/* A box of the mark's size, which the place centers. */}
                  <View className="cn-control-alignment-mark absolute">
                    <StateFill
                      isOn={isChecked}
                      className="cn-control-alignment-mark-fill"
                    />
                  </View>
                </Pressable>
              )
            })}
          </View>
        ))}
      </View>
    </ControlField>
  )
}

export {
  ControlAlignment,
  ControlCorners,
  ControlIconToggle,
  ControlPoint,
  ControlSides,
  ControlSize,
  ControlVector,
  type AlignmentPlace,
  type ControlAlignmentProps,
  type ControlAlignmentValue,
  type ControlAxis,
  type ControlCornersProps,
  type ControlPointProps,
  type ControlSidesProps,
  type ControlSizeProps,
  type ControlVectorProps,
  type SizeMode,
  type SizeValue,
}
