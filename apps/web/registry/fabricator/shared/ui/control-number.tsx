"use client"

// The number controls: a field you type in, step, or drag from its label; the
// same with a slider; a range of two; an angle on a dial. A field is one plain
// spinbutton, so a panel can hold hundreds of them.
import * as React from "react"
import { cn } from "cn"

import {
  type ControlNumberProps as ControlNumberState,
  type ControlValueProps,
  useControl,
  useControlNumber,
} from "@/registry/bases/__base__/hooks/use-controls"
import { useScrub } from "@/registry/bases/__base__/hooks/use-scrub"
import {
  getAngleFromPoint,
  MIXED,
} from "@/registry/bases/__base__/lib/controls-model"
import { NUMBER_INPUT_REPEAT } from "@/registry/bases/__base__/lib/input-number-model"
import { isImeComposing } from "@/registry/bases/__base__/lib/keyboard-model"
import {
  ControlField,
  type ControlRowOptions,
  renderInRow,
} from "@/registry/bases/__base__/ui/control"
import { Slider } from "@/registry/bases/__base__/ui/slider"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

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

const STEP_KEYS: Partial<Record<string, 1 | -1>> = {
  ArrowUp: 1,
  ArrowDown: -1,
  PageUp: 1,
  PageDown: -1,
}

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
  const id = React.useId()
  const number = useControlNumber({
    ...props,
    claimsLabel: claimsLabel && !prefix,
  })
  const { value, text, range, canEdit, scrub, labelProps } = number
  const { min = 0, max = 100, step } = range
  const canScrubPrefix = prefix !== undefined && canEdit
  const onScrub = useScrub(React.useRef(scrub))
  const isFresh = React.useRef(false)
  // A field's own name follows the row's: "Offset X", "Padding Horizontal".
  const rowLabelId = labelProps["aria-labelledby"]
  const ownName =
    ariaLabel ?? prefixName ?? (typeof prefix === "string" ? prefix : undefined)
  const labelledBy = ownName && rowLabelId ? `${rowLabelId} ${id}` : rowLabelId

  const track = slider ? (
    <Slider
      size="sm"
      aria-label={ownName}
      aria-labelledby={ownName ? undefined : rowLabelId}
      data-mixed={number.isMixed || undefined}
      className="cn-control-slider min-w-0 flex-1"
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
  ) : null

  return (
    <>
      {sliderPosition === "start" ? track : null}
      {hasField ? (
        <ControlField
          data-slot="control-number"
          data-narrow={isNarrow || slider ? (unit ? "unit" : "") : undefined}
          variant={number.variant}
          isDisabled={number.isDisabled}
          isInvalid={number.isInvalid}
          className="cn-control-number"
        >
          {prefix ? (
            <span
              aria-hidden
              data-slot="control-prefix"
              data-scrub={canScrubPrefix ? "" : undefined}
              className="cn-control-prefix flex shrink-0 items-center justify-center self-stretch select-none"
              onPointerDown={canScrubPrefix ? onScrub : undefined}
            >
              {prefix}
            </span>
          ) : null}
          <input
            id={id}
            type="text"
            role="spinbutton"
            inputMode={min < 0 || step % 1 !== 0 ? "text" : "decimal"}
            autoComplete="off"
            spellCheck={false}
            data-slot="control-input"
            className="cn-control-input min-w-0 flex-1 outline-none"
            value={text}
            placeholder={number.isMixed ? "Mixed" : placeholder}
            disabled={number.isDisabled}
            readOnly={number.isReadOnly}
            aria-label={ownName}
            aria-labelledby={labelledBy}
            aria-describedby={labelProps["aria-describedby"]}
            aria-invalid={number.isInvalid || undefined}
            aria-valuenow={value ?? undefined}
            aria-valuemin={range.min}
            aria-valuemax={range.max}
            aria-valuetext={
              number.isMixed
                ? "Mixed"
                : value === null
                  ? undefined
                  : [text, unit].filter(Boolean).join(" ")
            }
            onFocus={number.startEdit}
            // The first click takes the whole number, ready to type over; the
            // next one places the caret.
            onPointerDown={(event) => {
              isFresh.current = document.activeElement !== event.currentTarget
            }}
            onClick={(event) => {
              const { selectionStart, selectionEnd } = event.currentTarget
              if (isFresh.current && selectionStart === selectionEnd)
                event.currentTarget.select()
            }}
            onChange={(event) => number.setDraft(event.target.value)}
            onBlur={number.commitDraft}
            onKeyDown={(event) => {
              if (isImeComposing(event.nativeEvent)) return
              const direction = STEP_KEYS[event.key]
              if (direction && !event.ctrlKey && !event.metaKey) {
                event.preventDefault()
                number.step(direction, {
                  shiftKey: event.shiftKey || event.key.startsWith("Page"),
                  altKey: event.altKey,
                })
              } else if (event.key === "Enter") {
                number.commitDraft()
                event.currentTarget.select()
              } else if (event.key === "Escape" && number.revert()) {
                // The first Escape is the field's; the next one closes the popup.
                event.preventDefault()
                event.stopPropagation()
              }
            }}
            onKeyUp={(event) => {
              if (STEP_KEYS[event.key]) number.commit()
            }}
          />
          {unit && text ? (
            <span
              aria-hidden
              data-slot="control-unit"
              className="cn-control-unit shrink-0 select-none"
            >
              {unit}
            </span>
          ) : null}
          {steppers === "stacked" ? (
            <span
              data-slot="control-steppers"
              className="cn-control-steppers-stacked flex shrink-0 flex-col justify-center"
            >
              <ControlStepper direction={1} number={number} />
              <ControlStepper direction={-1} number={number} />
            </span>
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

// A held stepper waits, then repeats, as Input's do. They stay out of the tab
// order: the arrow keys in the field do the same.
function ControlStepper({
  direction,
  number,
  isSplit = false,
}: {
  direction: 1 | -1
  number: ReturnType<typeof useControlNumber>
  isSplit?: boolean
}) {
  const step = React.useEffectEvent((keys?: { shiftKey: boolean }) =>
    number.step(direction, keys)
  )
  const [isHeld, setIsHeld] = React.useState(false)
  React.useEffect(() => {
    if (!isHeld) return
    let repeat = 0
    const wait = window.setTimeout(() => {
      repeat = window.setInterval(() => step(), NUMBER_INPUT_REPEAT.interval)
    }, NUMBER_INPUT_REPEAT.delay)
    return () => {
      window.clearTimeout(wait)
      window.clearInterval(repeat)
    }
  }, [isHeld])
  const { value, range, canEdit } = number
  const limit = direction > 0 ? range.max : range.min
  const isAtLimit =
    value !== null &&
    limit !== undefined &&
    (direction > 0 ? value >= limit : value <= limit)
  const release = () => {
    if (!isHeld) return
    setIsHeld(false)
    number.commit()
  }
  return (
    <button
      type="button"
      tabIndex={-1}
      data-slot="control-stepper"
      aria-label={direction > 0 ? "Increase" : "Decrease"}
      disabled={!canEdit || isAtLimit}
      className="cn-control-stepper relative flex flex-1 items-center justify-center outline-none"
      onPointerDown={(event) => {
        if (event.button !== 0) return
        // Focus stays where it was, so a typed draft isn't committed twice.
        event.preventDefault()
        number.step(direction, { shiftKey: event.shiftKey })
        setIsHeld(true)
      }}
      onPointerUp={release}
      onPointerLeave={release}
      onPointerCancel={release}
      onClick={(event) => {
        // A screen reader's press has no pointer events before it.
        if (event.detail !== 0) return
        number.step(direction)
        number.commit()
      }}
    >
      {isSplit ? (
        direction > 0 ? (
          <IconPlaceholder
            lucide="PlusIcon"
            tabler="IconPlus"
            hugeicons="PlusSignIcon"
            phosphor="PlusIcon"
            remixicon="RiAddLine"
          />
        ) : (
          <IconPlaceholder
            lucide="MinusIcon"
            tabler="IconMinus"
            hugeicons="MinusSignIcon"
            phosphor="MinusIcon"
            remixicon="RiSubtractLine"
          />
        )
      ) : direction > 0 ? (
        <IconPlaceholder
          lucide="ChevronUpIcon"
          tabler="IconChevronUp"
          hugeicons="ArrowUp01Icon"
          phosphor="CaretUpIcon"
          remixicon="RiArrowUpSLine"
        />
      ) : (
        <IconPlaceholder
          lucide="ChevronDownIcon"
          tabler="IconChevronDown"
          hugeicons="ArrowDown01Icon"
          phosphor="CaretDownIcon"
          remixicon="RiArrowDownSLine"
        />
      )}
    </button>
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
      <Slider
        size="sm"
        aria-label={labels.join(", ")}
        data-mixed={control.isMixed || undefined}
        className="cn-control-slider min-w-0 flex-1"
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
  const [isDragging, setIsDragging] = React.useState(false)
  const follow = (event: React.PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    const angle = getAngleFromPoint(
      event.clientX - box.left - box.width / 2,
      event.clientY - box.top - box.height / 2,
      event.shiftKey ? 15 : 1
    )
    control.setValue(Math.min(max, Math.max(min, angle)))
  }
  const release = () => {
    if (!isDragging) return
    setIsDragging(false)
    control.commit()
  }
  return (
    <>
      <ControlField
        data-slot="control-dial"
        aria-hidden
        variant={control.variant}
        isDisabled={control.isDisabled}
        className="cn-control-dial touch-none"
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
          className="cn-control-dial-hand"
          data-mixed={control.isMixed || undefined}
          style={{ rotate: `${control.value ?? 0}deg` }}
        />
      </ControlField>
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
