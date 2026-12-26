"use client"

// Values made of several numbers: two axes and their link, a point on a pad, a
// size that can hug or fill, the four sides, the four corners and the place in
// a box. Each is one value of the panel, set in one change.
import * as React from "react"
import { cn } from "cn"

import {
  type ControlNumberProps,
  type ControlValueProps,
  useControl,
} from "@/registry/bases/__base__/hooks/use-controls"
import {
  type Corners,
  getSidesMode,
  MIXED,
  scaleLinked,
  setSides,
  type Sides,
  type SidesMode,
} from "@/registry/bases/__base__/lib/controls-model"
import {
  ControlField,
  type ControlRowOptions,
  renderInRow,
} from "@/registry/bases/__base__/ui/control"
import { ControlNumberField } from "@/registry/bases/__base__/ui/control-number"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/registry/bases/__base__/ui/select"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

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
  ...props
}: React.ComponentProps<"button"> & { label: string; pressed: boolean }) {
  return (
    <button
      type="button"
      data-slot="control-toggle"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      className={cn(
        "cn-control-icon-button relative inline-flex shrink-0 items-center justify-center outline-none",
        className
      )}
      {...props}
    />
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
          onClick={() => {
            setIsLinked(!isLinked)
            onLinkedChange?.(!isLinked)
          }}
        >
          {isLinked ? (
            <IconPlaceholder
              lucide="LinkIcon"
              tabler="IconLink"
              hugeicons="LinkIcon"
              phosphor="LinkIcon"
              remixicon="RiLinksLine"
            />
          ) : (
            <IconPlaceholder
              lucide="UnlinkIcon"
              tabler="IconUnlink"
              hugeicons="Unlink01Icon"
              phosphor="LinkBreakIcon"
              remixicon="RiLinkUnlink"
            />
          )}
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
  const [isDragging, setIsDragging] = React.useState(false)
  const canEdit = !control.isDisabled && !control.isReadOnly
  const toShare = (value: number) =>
    `${(Math.min(1, Math.max(0, (value - min) / (max - min))) * 100).toFixed(2)}%`
  const follow = (event: React.PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    const read = (share: number) => {
      const value = min + Math.min(1, Math.max(0, share)) * (max - min)
      return Number((Math.round(value / step) * step).toFixed(4))
    }
    control.setValue({
      x: read((event.clientX - box.left) / box.width),
      y: read((event.clientY - box.top) / box.height),
    })
  }
  const release = () => {
    if (!isDragging) return
    setIsDragging(false)
    control.commit()
  }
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
    <div className="cn-control-point flex min-w-0 flex-1">
      <ControlField
        data-slot="control-pad"
        aria-hidden
        variant={control.variant}
        isDisabled={control.isDisabled}
        isInvalid={control.isInvalid}
        className="cn-control-pad touch-none"
        onPointerDown={(event) => {
          if (event.button !== 0 || !canEdit) return
          event.currentTarget.setPointerCapture(event.pointerId)
          setIsDragging(true)
          follow(event)
        }}
        onPointerMove={(event) => {
          if (isDragging) follow(event)
        }}
        onPointerUp={release}
        onPointerCancel={release}
      >
        <span
          data-mixed={control.isMixed || undefined}
          className="cn-control-pad-thumb pointer-events-none absolute"
          style={{ left: toShare(x), top: toShare(y) }}
        />
      </ControlField>
      <div className="cn-control-point-fields flex min-w-0 flex-1 flex-col">
        {XY.map(({ key, label }) => (
          <ControlNumberField
            key={key}
            {...field}
            prefix={label}
            value={control.isMixed ? MIXED : key === "x" ? x : y}
            onValueChange={(next) =>
              control.setValue(key === "x" ? { x: next, y } : { x, y: next })
            }
          />
        ))}
      </div>
    </div>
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
  const labelledBy = control.labelProps["aria-labelledby"]
  const labelId = React.useId()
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
        disabled={control.isDisabled}
        readOnly={control.isReadOnly}
        onValueChange={(next) => {
          if (next === "fixed" || next === null) control.choose(measured)
          else control.choose(next)
        }}
      >
        <SelectTrigger
          data-variant={control.variant}
          aria-labelledby={[labelledBy, labelId].filter(Boolean).join(" ")}
          className="cn-control-select cn-control-size-mode"
        >
          <span id={labelId} className="min-w-0 flex-1 truncate text-start">
            {control.isMixed ? "Mixed" : SIZE_LABELS[mode]}
          </span>
        </SelectTrigger>
        <SelectContent
          align="end"
          data-size={control.size}
          className="cn-control-menu"
        >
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
  return (
    <div className="cn-control-quad flex min-w-0 flex-1 items-start">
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
        <div className="cn-control-quad-fields grid min-w-0 flex-1 grid-cols-2">
          {fields.map(({ keys: own, label, short }) => (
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
        </div>
      )}
      <ControlIconToggle
        label={quad.labels[mode]}
        pressed={mode !== "all"}
        disabled={control.isDisabled || control.isReadOnly}
        onClick={() => {
          const next = quad.modes[quad.modes.indexOf(mode) + 1] ?? "all"
          setChosen(next)
          // Back to one number: the first side's, for all of them.
          if (next === "all" && needed !== "all")
            control.choose(setSides(value, keys, first))
        }}
      >
        <IconPlaceholder
          lucide="SquareDashedIcon"
          tabler="IconBorderSides"
          hugeicons="DashedLine01Icon"
          phosphor="SelectionIcon"
          remixicon="RiShapeLine"
        />
      </ControlIconToggle>
    </div>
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

/** Where content sits in its box: nine places, moved between with the arrows. */
function ControlAlignment(props: ControlAlignmentProps) {
  return renderInRow(AlignmentField, props)
}

const ALIGNMENT_KEYS: Partial<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}

function AlignmentField({
  "aria-label": ariaLabel,
  ...props
}: Omit<ControlAlignmentProps, keyof ControlRowOptions>) {
  const control = useControl<ControlAlignmentValue>(props)
  const { value } = control
  const canEdit = !control.isDisabled && !control.isReadOnly
  const focusable = value ?? { x: "start", y: "start" }
  return (
    <ControlField
      data-slot="control-alignment"
      role="radiogroup"
      aria-label={ariaLabel}
      {...(ariaLabel ? undefined : control.labelProps)}
      aria-disabled={control.isDisabled || undefined}
      variant={control.variant}
      isDisabled={control.isDisabled}
      isInvalid={control.isInvalid}
      className="cn-control-alignment grid grid-cols-3"
      onKeyDown={(event) => {
        const move = ALIGNMENT_KEYS[event.key]
        if (!move || !canEdit) return
        event.preventDefault()
        const shift = (place: AlignmentPlace, by: number) =>
          PLACES[Math.min(2, Math.max(0, PLACES.indexOf(place) + by))] ?? place
        const next = {
          x: shift(focusable.x, move[0]),
          y: shift(focusable.y, move[1]),
        }
        control.choose(next)
        event.currentTarget
          .querySelector<HTMLElement>(`[data-place="${next.y}-${next.x}"]`)
          ?.focus()
      }}
    >
      {PLACES.flatMap((y) =>
        PLACES.map((x) => {
          const isChecked = value?.x === x && value.y === y
          return (
            <button
              key={`${y}-${x}`}
              type="button"
              role="radio"
              data-slot="control-alignment-place"
              data-place={`${y}-${x}`}
              aria-checked={isChecked}
              aria-label={`${PLACE_NAMES.y[y]} ${PLACE_NAMES.x[x]}`}
              tabIndex={focusable.x === x && focusable.y === y ? 0 : -1}
              disabled={!canEdit}
              className="cn-control-alignment-place flex items-center justify-center outline-none"
              onClick={() => control.choose({ x, y })}
            >
              <span className="cn-control-alignment-dot" />
            </button>
          )
        })
      )}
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
