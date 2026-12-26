// The number controls: a field you type in, step, or drag from its label; the
// same with a slider; a range of two; an angle on a dial.
import * as React from "react"
import {
  ChevronDownIcon,
  ChevronUpIcon,
  IconProvider,
  MinusIcon,
  PlusIcon,
} from "@fabricator-ui/icons-react-native"
import { cva } from "class-variance-authority"
import { cn } from "cn"
import { Pressable, View } from "react-native"
import { Gesture, GestureDetector } from "react-native-gesture-handler"

import {
  type ControlNumberProps as ControlNumberState,
  type ControlScrub,
  type ControlValueProps,
  useControl,
  useControlNumber,
} from "@/registry/fabricator/shared/hooks/use-controls"
import {
  getAngleFromPoint,
  MIXED,
} from "@/registry/fabricator/shared/lib/controls-model"
import { NUMBER_INPUT_REPEAT } from "@/registry/fabricator/shared/lib/input-number-model"
import { useFeedback } from "@/registry/native/lib/feedback"
import { useMarkIcon } from "@/registry/native/lib/icon-stroke"
import {
  ControlField,
  type ControlRowOptions,
  renderInRow,
  useScrubGesture,
} from "@/registry/native/ui/control"
import {
  ControlInput,
  ControlUnit,
  getControlName,
} from "@/registry/native/ui/control-text"
import { Slider } from "@/registry/native/ui/slider"
import { renderTextChildren, TextStyle } from "@/registry/native/ui/text"

type ControlSteppers = "split" | "stacked" | false

type ControlNumberFieldProps = ControlNumberState & {
  /** A letter or icon before the number. Drag it to change the value. */
  prefix?: React.ReactNode
  /** What the number counts, after it: px, %, °. */
  unit?: string
  /** Minus and plus in a frame of their own, or small chevrons in the field. */
  steppers?: ControlSteppers
  /** A slider beside the field. Needs `min` and `max`. */
  slider?: boolean
  placeholder?: string
  "aria-label"?: string
}

type ControlNumberProps = ControlNumberFieldProps & ControlRowOptions

function ControlNumber(props: ControlNumberProps) {
  return renderInRow(NumberField, props)
}

// Placeholders compile only as literals, so a conditional one is a cva call.
const inputAfterPrefix = cva("cn-control-input-after-prefix")
const inputBeforeUnit = cva("cn-control-input-before-unit")

function NumberField({
  prefix,
  unit,
  steppers = false,
  slider = false,
  sliderPosition = "end",
  hasField = true,
  claimsLabel = true,
  isNarrow = false,
  prefixName,
  placeholder,
  "aria-label": ariaLabel,
  ...props
}: ControlNumberFieldProps & {
  sliderPosition?: "start" | "end"
  hasField?: boolean
  /** Whether dragging the row's label changes this number. */
  claimsLabel?: boolean
  /** Where a mixed value starts from; the panel's when left out. */
  getMixedStart?: () => unknown
  /** Four digits wide, beside something that needs the room. */
  isNarrow?: boolean
  /** The prefix in full, for screen readers: Horizontal for H. */
  prefixName?: string
}) {
  const number = useControlNumber({
    ...props,
    claimsLabel: claimsLabel && !prefix,
  })
  const { value, text, range, canEdit } = number
  const { min = 0, max = 100, step } = range
  const name = getControlName(
    number.label,
    ariaLabel ?? prefixName ?? (typeof prefix === "string" ? prefix : undefined)
  )
  const width = isNarrow
    ? "range"
    : slider
      ? unit
        ? "unit"
        : "slider"
      : "fill"

  const track = slider ? (
    <View
      data-mixed={number.isMixed}
      className="cn-control-slider min-w-0 flex-1"
    >
      <Slider
        size="sm"
        accessibilityLabel={name}
        value={[value ?? min]}
        min={min}
        max={max}
        step={step}
        disabled={!canEdit}
        onValueChange={(next) =>
          number.setValue(typeof next === "number" ? next : (next[0] ?? min))
        }
        onValueCommitted={number.commit}
      />
    </View>
  ) : null

  return (
    <>
      {sliderPosition === "start" ? track : null}
      {hasField ? (
        <ControlField
          data-slot="control-number"
          data-narrow={width}
          variant={number.variant}
          isDisabled={number.isDisabled}
          isInvalid={number.isInvalid}
          className="cn-control-number"
        >
          {prefix ? (
            <ControlPrefix scrub={number.scrub} canScrub={canEdit}>
              {prefix}
            </ControlPrefix>
          ) : null}
          <ControlInput
            // The pad with big keys has no minus; a number that goes under
            // zero gets the keyboard that has one, and arithmetic with it.
            keyboardType={
              min < 0 || range.min === undefined
                ? "numbers-and-punctuation"
                : "decimal-pad"
            }
            returnKeyType="done"
            selectTextOnFocus
            value={text}
            placeholder={number.isMixed ? "Mixed" : placeholder}
            editable={canEdit}
            accessibilityLabel={name}
            accessibilityValue={
              number.isMixed
                ? { text: "Mixed" }
                : { text: [text, unit].filter(Boolean).join(" ") }
            }
            isInvalid={number.isInvalid}
            className={cn(
              prefix ? inputAfterPrefix() : undefined,
              unit ? inputBeforeUnit() : undefined
            )}
            onFocus={number.startEdit}
            onChangeText={number.setDraft}
            onBlur={number.commitDraft}
          />
          {unit && text ? <ControlUnit>{unit}</ControlUnit> : null}
          {steppers === "stacked" ? (
            <View
              data-slot="control-steppers"
              className="cn-control-steppers-stacked shrink-0"
            >
              <ControlStepper direction={1} number={number} />
              <ControlStepper direction={-1} number={number} />
            </View>
          ) : null}
        </ControlField>
      ) : null}
      {sliderPosition === "end" ? track : null}
      {steppers === "split" ? (
        <ControlField
          data-slot="control-steppers"
          variant={number.variant}
          isDisabled={number.isDisabled}
          className="cn-control-steppers"
        >
          <ControlStepper direction={-1} number={number} isSplit />
          <ControlStepper direction={1} number={number} isSplit />
        </ControlField>
      ) : null}
    </>
  )
}

/** The letter before a number, which is also where a finger drags it. */
function ControlPrefix({
  scrub,
  canScrub,
  children,
}: {
  scrub: ControlScrub
  canScrub: boolean
  children: React.ReactNode
}) {
  const [isScrubbing, setIsScrubbing] = React.useState(false)
  const gesture = useScrubGesture(React.useRef(scrub), canScrub, setIsScrubbing)
  const icon = useMarkIcon()
  return (
    <GestureDetector gesture={gesture}>
      <View
        data-slot="control-prefix"
        aria-hidden
        className="cn-control-prefix shrink-0 flex-row items-center justify-center self-stretch"
      >
        <TextStyle
          className={
            isScrubbing
              ? cn("cn-control-prefix-text-scrubbing")
              : cn("cn-control-prefix-text")
          }
        >
          <IconProvider size={icon.size} strokeWidth={icon.strokeWidth}>
            {renderTextChildren(children)}
          </IconProvider>
        </TextStyle>
      </View>
    </GestureDetector>
  )
}

// A tap steps once. Held, a stepper waits, then repeats, as Input's do.
function ControlStepper({
  direction,
  number,
  isSplit = false,
}: {
  direction: 1 | -1
  number: ReturnType<typeof useControlNumber>
  isSplit?: boolean
}) {
  const feedback = useFeedback()
  const icon = useMarkIcon()
  const step = React.useEffectEvent(() => {
    feedback("tick")
    number.step(direction)
  })
  const [isHeld, setIsHeld] = React.useState(false)
  React.useEffect(() => {
    if (!isHeld) return
    const repeat = setInterval(() => step(), NUMBER_INPUT_REPEAT.interval)
    return () => clearInterval(repeat)
  }, [isHeld])
  const { value, range, canEdit } = number
  const limit = direction > 0 ? range.max : range.min
  const isAtLimit =
    value !== null &&
    limit !== undefined &&
    (direction > 0 ? value >= limit : value <= limit)
  const Icon = isSplit
    ? direction > 0
      ? PlusIcon
      : MinusIcon
    : direction > 0
      ? ChevronUpIcon
      : ChevronDownIcon
  return (
    <Pressable
      data-slot="control-stepper"
      role="button"
      accessibilityLabel={direction > 0 ? "Increase" : "Decrease"}
      disabled={!canEdit || isAtLimit}
      delayLongPress={NUMBER_INPUT_REPEAT.delay}
      className="cn-control-stepper flex-1 items-center justify-center active:bg-active disabled:opacity-40"
      onPress={() => {
        feedback("tick")
        number.step(direction)
        number.commit()
      }}
      onLongPress={() => setIsHeld(true)}
      onPressOut={() => {
        if (!isHeld) return
        setIsHeld(false)
        number.commit()
      }}
    >
      <TextStyle className="cn-control-unit-text">
        <Icon size={icon.size} strokeWidth={icon.strokeWidth} />
      </TextStyle>
    </Pressable>
  )
}

type ControlSliderProps = Omit<
  ControlNumberProps,
  "slider" | "steppers" | "prefix"
> & {
  /** Hides the number beside the slider. */
  hideValue?: boolean
}

function ControlSlider(props: ControlSliderProps) {
  return renderInRow(SliderField, props)
}

function SliderField({
  hideValue = false,
  ...props
}: Omit<ControlSliderProps, keyof ControlRowOptions>) {
  return (
    <NumberField
      slider
      sliderPosition="start"
      hasField={!hideValue}
      {...props}
    />
  )
}

type ControlRangeValue = readonly [number, number]

type ControlRangeProps = ControlValueProps<ControlRangeValue> &
  Pick<
    ControlNumberProps,
    "min" | "max" | "step" | "largeStep" | "smallStep" | "precision" | "unit"
  > &
  ControlRowOptions & {
    /** What the two ends are called. */
    labels?: readonly [string, string]
  }

function ControlRange(props: ControlRangeProps) {
  return renderInRow(RangeField, props)
}

function RangeField({
  min = 0,
  max = 100,
  step = 1,
  largeStep,
  smallStep,
  precision,
  unit,
  labels = ["From", "To"],
  ...props
}: Omit<ControlRangeProps, keyof ControlRowOptions>) {
  const control = useControl<ControlRangeValue>(props)
  const [from, to] = control.value ?? [min, max]
  const canEdit = !control.isDisabled && !control.isReadOnly
  const field = {
    step,
    largeStep,
    smallStep,
    precision,
    unit,
    claimsLabel: false,
    isNarrow: true,
    onValueCommitted: control.commit,
    disabled: control.isDisabled,
    readOnly: control.isReadOnly,
  }
  return (
    <>
      <NumberField
        {...field}
        aria-label={labels[0]}
        min={min}
        max={to}
        value={control.isMixed ? MIXED : from}
        onValueChange={(next) => control.setValue([next, to])}
      />
      <View
        data-mixed={control.isMixed}
        className="cn-control-slider min-w-0 flex-1"
      >
        <Slider
          size="sm"
          accessibilityLabel={getControlName(control.label, labels.join(", "))}
          value={[from, to]}
          min={min}
          max={max}
          step={step}
          disabled={!canEdit}
          onValueChange={(next) => {
            if (typeof next === "number") return
            control.setValue([next[0] ?? min, next[1] ?? max])
          }}
          onValueCommitted={control.commit}
        />
      </View>
      <NumberField
        {...field}
        aria-label={labels[1]}
        min={from}
        max={max}
        value={control.isMixed ? MIXED : to}
        onValueChange={(next) => control.setValue([from, next])}
      />
    </>
  )
}

type ControlAngleProps = Omit<ControlNumberProps, "slider" | "prefix">

function ControlAngle(props: ControlAngleProps) {
  return renderInRow(AngleField, props)
}

function AngleField({
  min = 0,
  max = 360,
  unit = "°",
  ...props
}: Omit<ControlAngleProps, keyof ControlRowOptions>) {
  const control = useControl<number>(props)
  const canEdit = !control.isDisabled && !control.isReadOnly
  const size = React.useRef(0)
  const follow = (x: number, y: number) => {
    const angle = getAngleFromPoint(x - size.current / 2, y - size.current / 2)
    const next = Math.min(max, Math.max(min, angle))
    if (next !== control.value) control.setValue(next)
  }
  const gesture = Gesture.Pan()
    .enabled(canEdit)
    .minDistance(0)
    .runOnJS(true)
    .onBegin((event) => follow(event.x, event.y))
    .onUpdate((event) => follow(event.x, event.y))
    .onFinalize(control.commit)
  return (
    <>
      <GestureDetector gesture={gesture}>
        <ControlField
          data-slot="control-dial"
          // The field beside it does the same for a screen reader.
          aria-hidden
          variant={control.variant}
          isDisabled={control.isDisabled}
          className="cn-control-dial"
          onLayout={(event) => {
            size.current = event.nativeEvent.layout.width
          }}
        >
          <View
            data-mixed={control.isMixed}
            className="cn-control-dial-hand absolute inset-0 items-center"
            style={{ transform: [{ rotate: `${control.value ?? 0}deg` }] }}
          >
            <View className="cn-control-dial-mark" />
          </View>
        </ControlField>
      </GestureDetector>
      <NumberField
        {...props}
        name={undefined}
        min={min}
        max={max}
        unit={unit}
        value={control.isMixed ? MIXED : (control.value ?? null)}
        onValueChange={control.setValue}
        onValueCommitted={control.commit}
      />
    </>
  )
}

export {
  ControlAngle,
  ControlNumber,
  NumberField as ControlNumberField,
  ControlRange,
  ControlSlider,
  type ControlAngleProps,
  type ControlNumberProps,
  type ControlRangeProps,
  type ControlRangeValue,
  type ControlSliderProps,
}
