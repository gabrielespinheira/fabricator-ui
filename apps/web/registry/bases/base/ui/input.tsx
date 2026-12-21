"use client"

import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"
import { NumberField as NumberFieldPrimitive } from "@base-ui/react/number-field"
import { cva } from "class-variance-authority"
import { cn } from "cn"

import { useNumberRoll } from "@/registry/bases/base/hooks/use-number-roll"
import { useFieldControl } from "@/registry/bases/base/lib/field-control"
import {
  getNumberInputPageKey,
  readNumberInputLimit,
  readNumberInputStep,
  readNumberInputValue,
} from "@/registry/bases/base/lib/input-number-model"
import {
  getInputToggleType,
  type InputToggleType,
} from "@/registry/bases/base/lib/input-type-model"
import { Button } from "@/registry/bases/base/ui/button"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// Fabricator override of the upstream input. Same exports, props and
// data-slots. Inside a Field it takes the id the label points at, reads the
// Field's description and error, and is aria-invalid while the Field is.
// Its own id and aria props win.
//
// `checkbox`, `radio` and `switch` stay native inputs, so name, value,
// checked, required, form submission, reset and `<label for>` work as the
// browser does, drawn as the library's Checkbox, Radio Group item and Switch.
// They take those controls' data-slots so Field lays them out the same way.
//
// `startAddon` and `endAddon` frame a text input the way an Input Group does,
// for the common case of one icon, text, keycap or spinner at an end. Input
// can't import Input Group (which imports Input), so it writes the group's
// markup itself, with the same data-slots and cn-input-group placeholders: the
// two draw from one rule set and can't drift apart.
//
// `number` is a spinbutton on Base UI's NumberField (InputNumber below): the
// same frame, with decrement and increment steppers, min, max and step,
// keyboard stepping, a held stepper that repeats, locale formatting and a
// start addon to drag. Its value is a number, or null when empty; text such
// as `defaultValue="1"` is read as a number, so form code moves across.

type InputSteppers = "both" | "end" | "stacked" | "none"

type InputNumberProps = {
  /** Use the platform input for string drafts without formatting or steppers. */
  "data-native-number"?: boolean
  /** Number: called with the new value, or null when the field is emptied. */
  onValueChange?: NumberFieldPrimitive.Root.Props["onValueChange"]
  /** Number: called when a value is committed: on blur, a step or a scrub's end. */
  onValueCommitted?: NumberFieldPrimitive.Root.Props["onValueCommitted"]
  /** Number: the step for Alt with an arrow. */
  smallStep?: number
  /** Number: the step for Shift with an arrow, PageUp and PageDown. */
  largeStep?: number
  /** Number: Intl options that format the value, such as a currency or percent. */
  format?: Intl.NumberFormatOptions
  /** Number: the locale the value is formatted and read in. */
  locale?: Intl.LocalesArgument
  /** Number: the mouse wheel steps the value while the field has focus. */
  allowWheelScrub?: boolean
  /** Number: a step snaps the value to the nearest multiple of the step. */
  snapOnStep?: boolean
  /** Number: typed values may leave min and max. Steppers still stop there. */
  allowOutOfRange?: boolean
  /** Number: minus and plus at both ends, both at the end, stacked chevrons, or none. */
  steppers?: InputSteppers
  /** Number: dragging the start addon changes the value, along this axis. */
  scrub?: boolean | "horizontal" | "vertical"
  /** Number: the decrement stepper's name. */
  decrementLabel?: string
  /** Number: the increment stepper's name. */
  incrementLabel?: string
}

type InputProps = Omit<
  React.ComponentProps<"input">,
  "value" | "defaultValue"
> &
  InputNumberProps & {
    /** Text: the value. Number: a number, or null when empty. */
    value?: React.ComponentProps<"input">["value"] | null
    /** Text: the first value. Number: a number, or null when empty. */
    defaultValue?: React.ComponentProps<"input">["defaultValue"] | null
    /** Checkbox only: shows the minus while some, not all, are checked. */
    indeterminate?: boolean
    /** Checkbox, radio and switch: called with the new checked state. */
    onCheckedChange?: (checked: boolean) => void
    /** Text types: an icon, text, keycap or spinner before the value. */
    startAddon?: React.ReactNode
    /** Text types: an icon, text, keycap or spinner after the value. */
    endAddon?: React.ReactNode
  }

function Input({
  "data-native-number": nativeNumber,
  className,
  type,
  id,
  "aria-describedby": describedBy,
  "aria-invalid": invalid,
  indeterminate,
  onCheckedChange,
  startAddon,
  endAddon,
  value,
  defaultValue,
  onValueChange,
  onValueCommitted,
  smallStep,
  largeStep,
  format,
  locale,
  allowWheelScrub,
  snapOnStep,
  allowOutOfRange,
  steppers,
  scrub,
  decrementLabel,
  incrementLabel,
  ...props
}: InputProps) {
  const field = useFieldControl({
    id,
    "aria-describedby": describedBy,
    "aria-invalid": invalid,
  })
  if (type === "number" && !nativeNumber) {
    return (
      <InputNumber
        className={className}
        value={value}
        defaultValue={defaultValue}
        onValueChange={onValueChange}
        onValueCommitted={onValueCommitted}
        smallStep={smallStep}
        largeStep={largeStep}
        format={format}
        locale={locale}
        allowWheelScrub={allowWheelScrub}
        snapOnStep={snapOnStep}
        allowOutOfRange={allowOutOfRange}
        steppers={steppers}
        scrub={scrub}
        decrementLabel={decrementLabel}
        incrementLabel={incrementLabel}
        startAddon={startAddon}
        endAddon={endAddon}
        {...field}
        {...props}
      />
    )
  }
  // A text input empties on null, so it stays controlled.
  const textValue = value === null ? "" : value
  const textDefaultValue = defaultValue ?? undefined
  const toggle = getInputToggleType(type)
  if (toggle) {
    return (
      <InputToggle
        toggle={toggle}
        className={className}
        indeterminate={indeterminate}
        onCheckedChange={onCheckedChange}
        value={textValue}
        defaultValue={textDefaultValue}
        {...field}
        {...props}
      />
    )
  }
  const hasAddon = hasContent(startAddon) || hasContent(endAddon)
  const input = (
    <InputPrimitive
      type={type}
      data-slot={hasAddon ? "input-group-control" : "input"}
      className={
        hasAddon
          ? cn(inputClasses(), inputGroupedClasses())
          : cn(inputClasses(), className)
      }
      value={textValue}
      defaultValue={textDefaultValue}
      {...field}
      {...props}
    />
  )
  if (!hasAddon) return input
  return (
    <div
      data-slot="input-group"
      role="group"
      className={cn(
        "group/input-group cn-input-group relative flex w-full min-w-0 items-center outline-none",
        className
      )}
    >
      {input}
      {hasContent(startAddon) ? (
        <InputAddon align="inline-start" disabled={props.disabled}>
          {startAddon}
        </InputAddon>
      ) : null}
      {hasContent(endAddon) ? (
        <InputAddon align="inline-end" disabled={props.disabled}>
          {endAddon}
        </InputAddon>
      ) : null}
    </div>
  )
}

// Placeholders compile only as literals in className, cn() or cva(), so the
// classes chosen at runtime are cva() calls without variants (variants would
// read as public props).
const inputClasses = cva(
  "cn-input w-full min-w-0 outline-none file:inline-flex file:border-0 file:bg-transparent file:text-foreground placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-hover disabled:text-muted-foreground"
)
const inputGroupedClasses = cva("cn-input-group-input flex-1")
const inputAddonStartClasses = cva(
  "cn-input-group-addon cn-input-group-addon-align-inline-start order-first flex cursor-text items-center justify-center select-none"
)
const inputAddonEndClasses = cva(
  "cn-input-group-addon cn-input-group-addon-align-inline-end order-last flex cursor-text items-center justify-center select-none"
)
const inputStepperAddonClasses = cva("cn-input-number-addon")

function hasContent(node: React.ReactNode) {
  return node !== undefined && node !== null && node !== false && node !== ""
}

// Input Group's addon and text, written out (see the note at the top). A click
// on the addon, outside a button, puts the caret in the input.
function InputAddon({
  align,
  disabled,
  stepper,
  steppers,
  children,
}: {
  align: "inline-start" | "inline-end"
  disabled?: boolean
  /** A number's stepper addon: which stepper it holds. */
  stepper?: "decrement" | "increment" | "both"
  steppers?: InputSteppers
  children: React.ReactNode
}) {
  return (
    <div
      role="group"
      data-slot="input-group-addon"
      data-align={align}
      data-stepper={stepper}
      data-steppers={steppers}
      aria-disabled={disabled || undefined}
      className={cn(
        align === "inline-start"
          ? inputAddonStartClasses()
          : inputAddonEndClasses(),
        stepper ? inputStepperAddonClasses() : undefined
      )}
      onPointerUp={(event) => {
        if (event.defaultPrevented || event.button !== 0) return
        if (event.target instanceof Element && event.target.closest("button"))
          return
        event.currentTarget.parentElement
          ?.querySelector<HTMLElement>("[data-slot=input-group-control]")
          ?.focus()
      }}
    >
      {wrapAddonText(children)}
    </div>
  )
}

// Input type="number": Base UI's NumberField drawn in Input's own group frame
// (the note at the top says why Input writes it out). The root is the frame,
// so the steppers and a scrub area share its state. The input comes first in
// the DOM, as with addons, and `order` places each part.
function InputNumber({
  className,
  value,
  defaultValue,
  onValueChange,
  onValueCommitted,
  min,
  max,
  step,
  smallStep,
  largeStep,
  format,
  locale,
  allowWheelScrub,
  snapOnStep,
  allowOutOfRange,
  steppers = "both",
  scrub = false,
  decrementLabel = "Decrease",
  incrementLabel = "Increase",
  startAddon,
  endAddon,
  id,
  name,
  required,
  disabled,
  readOnly,
  ref,
  onKeyDown,
  ...props
}: Omit<InputProps, "type" | "indeterminate" | "onCheckedChange" | "size">) {
  const rollRef = useNumberRoll()
  const inputRef = React.useCallback(
    (node: HTMLInputElement | null) => {
      rollRef(node)
      if (typeof ref === "function") return ref(node)
      if (ref) ref.current = node
    },
    [rollRef, ref]
  )
  const scrubDirection = scrub === "vertical" ? "vertical" : "horizontal"
  const start = hasContent(startAddon) ? (
    scrub ? (
      <InputScrubArea direction={scrubDirection}>{startAddon}</InputScrubArea>
    ) : (
      startAddon
    )
  ) : null
  const isStacked = steppers === "stacked"
  return (
    <NumberFieldPrimitive.Root
      id={id}
      name={name}
      required={required}
      disabled={disabled}
      readOnly={readOnly}
      value={readNumberInputValue(value)}
      defaultValue={readNumberInputValue(defaultValue) ?? undefined}
      onValueChange={onValueChange}
      onValueCommitted={onValueCommitted}
      min={readNumberInputLimit(min)}
      max={readNumberInputLimit(max)}
      step={readNumberInputStep(step)}
      smallStep={smallStep}
      largeStep={largeStep}
      format={format}
      locale={locale}
      allowWheelScrub={allowWheelScrub}
      snapOnStep={snapOnStep}
      allowOutOfRange={allowOutOfRange}
      data-slot="input-group"
      data-type="number"
      data-steppers={steppers}
      role="group"
      className={cn(
        "group/input-group cn-input-group cn-input-number-group relative flex w-full min-w-0 items-center outline-none",
        className
      )}
    >
      <NumberFieldPrimitive.Input
        ref={inputRef}
        data-slot="input-group-control"
        data-steppers={steppers}
        className={cn(
          inputClasses(),
          inputGroupedClasses(),
          "cn-input-number [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        )}
        onKeyDown={(event) => {
          onKeyDown?.(event)
          if (event.defaultPrevented) return
          // PageUp and PageDown step by the large step. The primitive leaves
          // them to the browser, so they replay as Shift with an arrow.
          const key = getNumberInputPageKey({
            key: event.key,
            altKey: event.altKey,
            ctrlKey: event.ctrlKey,
            metaKey: event.metaKey,
            isComposing: event.nativeEvent.isComposing,
            keyCode: event.keyCode,
          })
          if (!key) return
          event.preventDefault()
          event.currentTarget.dispatchEvent(
            new KeyboardEvent("keydown", {
              key,
              shiftKey: true,
              bubbles: true,
              cancelable: true,
            })
          )
        }}
        {...props}
      />
      {steppers === "both" ? (
        <InputAddon
          align="inline-start"
          stepper="decrement"
          steppers={steppers}
        >
          <InputDecrement steppers={steppers} label={decrementLabel} />
        </InputAddon>
      ) : null}
      {start ? (
        <InputAddon align="inline-start" disabled={disabled}>
          {start}
        </InputAddon>
      ) : null}
      {hasContent(endAddon) ? (
        <InputAddon align="inline-end" disabled={disabled}>
          {endAddon}
        </InputAddon>
      ) : null}
      {isStacked ? (
        // One column at the end: up over down.
        <InputAddon align="inline-end" stepper="both" steppers={steppers}>
          <InputIncrement steppers={steppers} label={incrementLabel} />
          <InputDecrement steppers={steppers} label={decrementLabel} />
        </InputAddon>
      ) : null}
      {steppers === "end" ? (
        <InputAddon align="inline-end" stepper="decrement" steppers={steppers}>
          <InputDecrement steppers={steppers} label={decrementLabel} />
        </InputAddon>
      ) : null}
      {steppers === "both" || steppers === "end" ? (
        <InputAddon align="inline-end" stepper="increment" steppers={steppers}>
          <InputIncrement steppers={steppers} label={incrementLabel} />
        </InputAddon>
      ) : null}
    </NumberFieldPrimitive.Root>
  )
}

// The steppers are Input Group's icon buttons, written out with the same
// placeholders. A held stepper repeats; at min or max the primitive disables it.
function InputDecrement({
  steppers,
  label,
}: {
  steppers: InputSteppers
  label: string
}) {
  return (
    <NumberFieldPrimitive.Decrement
      data-slot="input-decrement"
      data-steppers={steppers}
      aria-label={label}
      render={<Button type="button" variant="ghost" data-size="icon-xs" />}
      className="cn-input-group-button cn-input-group-button-size-icon-xs cn-input-number-decrement flex items-center shadow-none"
    >
      {steppers === "stacked" ? (
        <IconPlaceholder
          lucide="ChevronDownIcon"
          tabler="IconChevronDown"
          hugeicons="ArrowDown01Icon"
          phosphor="CaretDownIcon"
          remixicon="RiArrowDownSLine"
        />
      ) : (
        <IconPlaceholder
          lucide="MinusIcon"
          tabler="IconMinus"
          hugeicons="MinusSignIcon"
          phosphor="MinusIcon"
          remixicon="RiSubtractLine"
        />
      )}
    </NumberFieldPrimitive.Decrement>
  )
}

function InputIncrement({
  steppers,
  label,
}: {
  steppers: InputSteppers
  label: string
}) {
  return (
    <NumberFieldPrimitive.Increment
      data-slot="input-increment"
      data-steppers={steppers}
      aria-label={label}
      render={<Button type="button" variant="ghost" data-size="icon-xs" />}
      className="cn-input-group-button cn-input-group-button-size-icon-xs cn-input-number-increment flex items-center shadow-none"
    >
      {steppers === "stacked" ? (
        <IconPlaceholder
          lucide="ChevronUpIcon"
          tabler="IconChevronUp"
          hugeicons="ArrowUp01Icon"
          phosphor="CaretUpIcon"
          remixicon="RiArrowUpSLine"
        />
      ) : (
        <IconPlaceholder
          lucide="PlusIcon"
          tabler="IconPlus"
          hugeicons="PlusSignIcon"
          phosphor="PlusIcon"
          remixicon="RiAddLine"
        />
      )}
    </NumberFieldPrimitive.Increment>
  )
}

// Dragging the start addon changes the value, as in design tools. While a
// mouse drags, the pointer is locked and the cursor follows in its place.
function InputScrubArea({
  direction,
  children,
}: {
  direction: "horizontal" | "vertical"
  children: React.ReactNode
}) {
  return (
    <NumberFieldPrimitive.ScrubArea
      data-slot="input-scrub-area"
      data-direction={direction}
      direction={direction}
      className="cn-input-scrub-area inline-flex w-fit select-none"
    >
      {wrapAddonText(children)}
      <NumberFieldPrimitive.ScrubAreaCursor
        data-slot="input-scrub-area-cursor"
        className="cn-input-scrub-area-cursor pointer-events-none"
      >
        {direction === "vertical" ? (
          <IconPlaceholder
            lucide="ChevronsUpDownIcon"
            tabler="IconSelector"
            hugeicons="UnfoldMoreIcon"
            phosphor="CaretUpDownIcon"
            remixicon="RiArrowUpDownLine"
          />
        ) : (
          <IconPlaceholder
            lucide="ChevronsLeftRightIcon"
            tabler="IconArrowsHorizontal"
            hugeicons="ArrowHorizontalIcon"
            phosphor="ArrowsHorizontalIcon"
            remixicon="RiArrowLeftRightLine"
          />
        )}
      </NumberFieldPrimitive.ScrubAreaCursor>
    </NumberFieldPrimitive.ScrubArea>
  )
}

// Bare text takes the Input Group text slot, which lines it up with the value.
function wrapAddonText(children: React.ReactNode) {
  return React.Children.map(children, (child) =>
    (typeof child === "string" && child.trim() !== "") ||
    typeof child === "number" ? (
      <span
        data-slot="input-group-text"
        className="cn-input-group-text flex items-baseline [&_svg]:pointer-events-none [&>svg]:self-center"
      >
        {child}
      </span>
    ) : (
      child
    )
  )
}

function InputToggle({
  toggle,
  className,
  indeterminate = false,
  onChange,
  onCheckedChange,
  ref,
  ...props
}: Omit<
  InputProps,
  "type" | "value" | "defaultValue" | keyof InputNumberProps
> &
  Pick<React.ComponentProps<"input">, "value" | "defaultValue"> & {
    toggle: InputToggleType
  }) {
  const inputRef = React.useRef<HTMLInputElement | null>(null)
  const setRef = React.useCallback(
    (node: HTMLInputElement | null) => {
      inputRef.current = node
      if (typeof ref === "function") return ref(node)
      if (ref) ref.current = node
    },
    [ref]
  )
  // Indeterminate is a property, never an attribute. Set after every render,
  // so a click (which clears it) can't outlive a parent that still asks for it.
  React.useLayoutEffect(() => {
    if (inputRef.current) inputRef.current.indeterminate = indeterminate
  })
  const handlers = {
    ref: setRef,
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
      onChange?.(event)
      onCheckedChange?.(event.currentTarget.checked)
    },
  }

  if (toggle === "switch") {
    return (
      <input
        type="checkbox"
        // eslint-disable-next-line jsx-a11y/role-has-required-aria-props -- native checkbox provides checked state
        role="switch"
        data-slot="switch"
        className={cn(
          "cn-input-switch peer relative inline-flex shrink-0 appearance-none items-center outline-none after:absolute after:-inset-x-3 after:-inset-y-2 disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        {...props}
        {...handlers}
      />
    )
  }
  if (toggle === "radio") {
    return (
      <input
        type="radio"
        data-slot="radio-group-item"
        className={cn(
          "cn-input-radio peer relative grid shrink-0 appearance-none place-content-center outline-none after:absolute after:-inset-x-3 after:-inset-y-2 disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        {...props}
        {...handlers}
      />
    )
  }
  return (
    <input
      type="checkbox"
      data-slot="checkbox"
      className={cn(
        "cn-input-checkbox peer relative grid shrink-0 appearance-none place-content-center outline-none after:absolute after:-inset-x-3 after:-inset-y-2 disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
      {...handlers}
    />
  )
}

export { Input }
