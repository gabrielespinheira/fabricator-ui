import * as React from "react"
import {
  ChevronDownIcon,
  ChevronUpIcon,
  IconProvider,
  MinusIcon,
  PlusIcon,
} from "@fabricator-ui/icons-react-native"
import { useComposedRefs, useControllableState } from "@rn-primitives/hooks"
import { cva } from "class-variance-authority"
import { cn } from "cn"
import { PanResponder, Pressable, TextInput, View } from "react-native"
import Animated from "react-native-reanimated"
import { useCSSVariable } from "uniwind"

import {
  canDecrement,
  canIncrement,
  commitNumberText,
  formatNumberValue,
  getScrubSteps,
  getStepAmount,
  NUMBER_INPUT_REPEAT,
  readNumberInputLimit,
  readNumberInputStep,
  readNumberInputValue,
  stepValue,
} from "@/registry/fabricator/shared/lib/input-number-model"
import {
  createRadioNameScope,
  getInputToggleType,
  getTextInputTraits,
  getToggleChecked,
} from "@/registry/fabricator/shared/lib/input-type-model"
import { getTouchSlop } from "@/registry/native/lib/density-scale"
import { useFieldFrame } from "@/registry/native/lib/field-frame"
import { useFieldControl } from "@/registry/native/lib/field-model"
import { useIconStroke } from "@/registry/native/lib/icon-stroke"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { Button, ButtonJoinedContext } from "@/registry/native/ui/button"
import { Checkbox } from "@/registry/native/ui/checkbox"
import { RadioGroup, RadioGroupItem } from "@/registry/native/ui/radio-group"
import { Switch } from "@/registry/native/ui/switch"
import { renderTextChildren, TextStyle } from "@/registry/native/ui/text"

const AnimatedTextInput = Animated.createAnimatedComponent(TextInput)

const inputRestVariants = cva("cn-input-rest")
const inputFocusVariants = cva("cn-input-focus")

type InputType =
  | "text"
  | "email"
  | "password"
  | "tel"
  | "url"
  | "search"
  | "number"
  | "checkbox"
  | "radio"
  | "switch"

type InputToggleProps = {
  /** Checkbox, radio and switch: on, controlled. */
  checked?: boolean
  /** Checkbox, radio and switch: on at first, uncontrolled. */
  defaultChecked?: boolean
  /** Checkbox, radio and switch: called with the new checked state. */
  onCheckedChange?: (checked: boolean) => void
  /** Checkbox only: shows the minus while some, not all, are checked. */
  indeterminate?: boolean
  /** Radios that share a name check one at a time, as in a web form. */
  name?: string
  /** Kept so forms move across: React Native has no form to validate. */
  required?: boolean
}

type InputSteppers = "both" | "end" | "stacked" | "none"

type InputNumberProps = {
  /** Use the platform input for string drafts without formatting or steppers. */
  "data-native-number"?: boolean
  /** Number: called with the new value, or null when the field is emptied. */
  onValueChange?: (value: number | null) => void
  /** Number: called when a value is committed: on blur, a step or a scrub. */
  onValueCommitted?: (value: number | null) => void
  /** Number: the lowest value. */
  min?: number | string
  /** Number: the highest value. */
  max?: number | string
  /** Number: the amount a stepper or a scrub moves the value. */
  step?: number | string
  /** Kept so code moves across: a phone has no Alt with an arrow. */
  smallStep?: number
  /** Kept so code moves across: a phone has no Shift with an arrow. */
  largeStep?: number
  /** Number: Intl options that format the value, such as a currency or percent. */
  format?: Intl.NumberFormatOptions
  /** Number: the locale the value is formatted and read in. */
  locale?: Intl.LocalesArgument
  /** Kept so code moves across: a phone has no mouse wheel. */
  allowWheelScrub?: boolean
  /** Kept so code moves across. */
  snapOnStep?: boolean
  /** Kept so code moves across. */
  allowOutOfRange?: boolean
  /** Number: minus and plus at both ends, both at the end, stacked chevrons, or none. */
  steppers?: InputSteppers
  /** Number: dragging the start addon changes the value, along this axis. */
  scrub?: boolean | "horizontal" | "vertical"
  /** Number: the decrement stepper's name. */
  decrementLabel?: string
  /** Number: the increment stepper's name. */
  incrementLabel?: string
  /** Number: the value shows but can't change. */
  readOnly?: boolean
}

type InputProps = Omit<
  React.ComponentProps<typeof TextInput>,
  "value" | "defaultValue"
> &
  InputToggleProps &
  InputNumberProps & {
    /** Text: the value. Number: a number, or null when empty. */
    value?: string | number | null
    /** Text: the first value. Number: a number, or null when empty. */
    defaultValue?: string | number | null
    /** A text type picks the keyboard; checkbox, radio and switch draw that control. */
    type?: InputType
    "aria-invalid"?: boolean
    disabled?: boolean
    /** Text types: an icon, text, keycap or spinner before the value. */
    startAddon?: React.ReactNode
    /** Text types: an icon, text, keycap or spinner after the value. */
    endAddon?: React.ReactNode
  }

function Input({
  "data-native-number": nativeNumber,
  type,
  checked,
  defaultChecked,
  onCheckedChange,
  indeterminate,
  name,
  required: _required,
  startAddon: _startAddon,
  endAddon: _endAddon,
  value: valueProp,
  defaultValue: defaultValueProp,
  onValueChange,
  onValueCommitted,
  min,
  max,
  step,
  smallStep: _smallStep,
  largeStep: _largeStep,
  format,
  locale,
  allowWheelScrub: _allowWheelScrub,
  snapOnStep: _snapOnStep,
  allowOutOfRange: _allowOutOfRange,
  steppers,
  scrub,
  decrementLabel,
  incrementLabel,
  readOnly,
  ...props
}: InputProps) {
  if (type === "number" && !nativeNumber)
    return (
      <InputNumber
        value={valueProp}
        defaultValue={defaultValueProp}
        onValueChange={onValueChange}
        onValueCommitted={onValueCommitted}
        min={min}
        max={max}
        step={step}
        format={format}
        locale={locale}
        steppers={steppers}
        scrub={scrub}
        decrementLabel={decrementLabel}
        incrementLabel={incrementLabel}
        readOnly={readOnly}
        startAddon={_startAddon}
        endAddon={_endAddon}
        {...props}
      />
    )
  // Text types take text: a number becomes its digits, and null empties it.
  const value = valueProp === null ? "" : toText(valueProp)
  const defaultValue = toText(defaultValueProp ?? undefined)
  const toggle = getInputToggleType(type)
  if (!toggle && (hasContent(_startAddon) || hasContent(_endAddon)))
    return (
      <InputText
        isReadOnly={readOnly}
        type={type}
        value={value}
        defaultValue={defaultValue}
        startAddon={_startAddon}
        endAddon={_endAddon}
        {...props}
      />
    )
  if (!toggle)
    return (
      <InputText
        isReadOnly={readOnly}
        type={type}
        value={value}
        defaultValue={defaultValue}
        {...props}
      />
    )
  const control = {
    className: props.className,
    disabled: props.disabled ?? (props.editable === false ? true : undefined),
    "aria-invalid": props["aria-invalid"],
    accessibilityLabel: props.accessibilityLabel ?? props["aria-label"],
    accessibilityHint: props.accessibilityHint,
    testID: props.testID,
    checked,
    defaultChecked,
    onCheckedChange,
  }
  if (toggle === "checkbox")
    return <Checkbox indeterminate={indeterminate} {...control} />
  if (toggle === "switch") return <Switch {...control} />
  return <InputRadio name={name} value={value} {...control} />
}

function toText(value: string | number | undefined) {
  return typeof value === "number" ? String(value) : value
}

// Radios outside a RadioGroup, grouped by name for the whole app.
const radioNames = createRadioNameScope()

function InputRadio({
  name,
  value = "on",
  checked,
  defaultChecked = false,
  onCheckedChange,
  disabled,
  className,
  ...props
}: Omit<React.ComponentProps<typeof RadioGroupItem>, "value"> &
  Pick<
    InputToggleProps,
    "name" | "checked" | "defaultChecked" | "onCheckedChange"
  > & {
    value?: string
    disabled?: boolean
  }) {
  const [own, setOwn] = React.useState(defaultChecked)
  const named = React.useSyncExternalStore(radioNames.subscribe, () =>
    name ? radioNames.get(name) : undefined
  )
  React.useEffect(() => {
    if (!name) return
    const leave = radioNames.join(name)
    if (defaultChecked) radioNames.claim(name, value)
    return leave
  }, [name, value, defaultChecked])
  const isOwnChecked = name
    ? named === undefined
      ? defaultChecked
      : named === value
    : own
  const isChecked = getToggleChecked({ checked, own: isOwnChecked })
  const select = () => {
    if (checked === undefined) {
      if (name) radioNames.select(name, value)
      else setOwn(true)
    }
    if (!isChecked) onCheckedChange?.(true)
  }
  return (
    <RadioGroup
      role="none"
      className="w-auto"
      value={isChecked ? value : ""}
      onValueChange={select}
      disabled={disabled}
    >
      <RadioGroupItem value={value} className={className} {...props} />
    </RadioGroup>
  )
}

/** The latest value of `value`, for callbacks that outlive a render. */
function useLatest<T>(value: T) {
  const ref = React.useRef(value)
  React.useLayoutEffect(() => {
    ref.current = value
  })
  return ref
}

type NumberState = {
  value: number | null
  min?: number
  max?: number
  step?: number | "any"
  disabled: boolean
  readOnly: boolean
}

// Input type="number" on React Native: the text field with its keyboard and
// Input's own frame, with steppers in addons, as the website's NumberField.
// The value is typed as text and committed on blur or return: parsed in the
// locale, then clamped. A stepper or a scrub commits at once.
function InputNumber({
  value: valueProp,
  defaultValue,
  onValueChange,
  onValueCommitted,
  min: minProp,
  max: maxProp,
  step: stepProp,
  format,
  locale,
  steppers = "both",
  scrub = false,
  decrementLabel = "Decrease",
  incrementLabel = "Increase",
  readOnly = false,
  disabled,
  editable,
  startAddon,
  endAddon,
  className,
  ref,
  onChangeText,
  onFocus,
  onBlur,
  onSubmitEditing,
  ...props
}: Omit<
  InputProps,
  keyof InputToggleProps | "type" | "smallStep" | "largeStep"
>) {
  const inputRef = React.useRef<React.ComponentRef<typeof TextInput>>(null)
  const composedRef = useComposedRefs(inputRef, ref)
  const [current, setCurrent] = useControllableState<number | null>({
    prop: readNumberInputValue(valueProp),
    defaultProp: readNumberInputValue(defaultValue) ?? null,
    onChange: onValueChange,
  })
  const [text, setText] = React.useState<string | null>(null)
  const [isFocused, setIsFocused] = React.useState(false)
  const isDisabled = disabled ?? editable === false
  const state: NumberState = {
    value: current ?? null,
    min: readNumberInputLimit(minProp),
    max: readNumberInputLimit(maxProp),
    step: readNumberInputStep(stepProp),
    disabled: isDisabled,
    readOnly,
  }
  const commitValue = (next: number | null) => {
    setCurrent(next)
    onValueCommitted?.(next)
  }
  const commitText = () => {
    if (text !== null)
      commitValue(commitNumberText(text, { ...state, locale, format }))
    setText(null)
  }
  const stepBy = (direction: 1 | -1, amount?: number) =>
    commitValue(stepValue(state.value, direction, state, amount))
  const focus = () => inputRef.current?.focus()
  const scrubDirection = scrub === "vertical" ? "vertical" : "horizontal"
  const isStacked = steppers === "stacked"
  const decrement = (
    <InputStepper
      stepper="decrement"
      steppers={steppers}
      label={decrementLabel}
      canStep={canDecrement(state.value, state)}
      isFocused={isFocused}
      isGroupDisabled={isDisabled}
      onStep={() => stepBy(-1)}
    />
  )
  const increment = (
    <InputStepper
      stepper="increment"
      steppers={steppers}
      label={incrementLabel}
      canStep={canIncrement(state.value, state)}
      isFocused={isFocused}
      isGroupDisabled={isDisabled}
      onStep={() => stepBy(1)}
    />
  )
  const stepperAddon = (
    stepper: "decrement" | "increment",
    align: "inline-start" | "inline-end",
    isJoined: boolean,
    node: React.ReactNode
  ) => (
    <InputAddon
      align={align}
      stepper={stepper}
      isJoined={isJoined}
      isFocused={isFocused}
      isDisabled={isDisabled}
      onPress={focus}
    >
      {node}
    </InputAddon>
  )
  const hasStart = hasContent(startAddon)
  const hasEnd = hasContent(endAddon)
  return (
    <InputText
      ref={composedRef}
      type="number"
      data-steppers={steppers}
      editable={!isDisabled && !readOnly}
      isReadOnly={readOnly && !isDisabled}
      disabled={isDisabled}
      value={text ?? formatNumberValue(state.value, { locale, format })}
      className={className}
      // Steppers either side centre the value between them, as on the website.
      valueClassName={cn(
        numberValueClasses(),
        steppers === "both" && "text-center"
      )}
      startAddon={
        hasStart && scrub ? (
          <InputScrubArea
            direction={scrubDirection}
            isEnabled={!isDisabled && !readOnly}
            onTap={focus}
            onSteps={(steps) =>
              stepBy(
                steps > 0 ? 1 : -1,
                getStepAmount(state.step) * Math.abs(steps)
              )
            }
          >
            {startAddon}
          </InputScrubArea>
        ) : (
          startAddon
        )
      }
      endAddon={endAddon}
      isStartJoined={steppers === "both" && hasStart}
      isEndJoined={(steppers === "both" || steppers === "end") && hasEnd}
      leading={
        steppers === "both"
          ? stepperAddon("decrement", "inline-start", false, decrement)
          : null
      }
      trailing={
        isStacked ? (
          <View
            data-slot="input-number-stack"
            className="cn-input-number-stack shrink-0 self-stretch"
          >
            {increment}
            {decrement}
          </View>
        ) : steppers === "end" ? (
          <>
            {stepperAddon("decrement", "inline-end", true, decrement)}
            {stepperAddon("increment", "inline-end", false, increment)}
          </>
        ) : steppers === "both" ? (
          stepperAddon("increment", "inline-end", false, increment)
        ) : null
      }
      onChangeText={(next) => {
        setText(next)
        onChangeText?.(next)
      }}
      onFocus={(event) => {
        setIsFocused(true)
        onFocus?.(event)
      }}
      onBlur={(event) => {
        setIsFocused(false)
        commitText()
        onBlur?.(event)
      }}
      onSubmitEditing={(event) => {
        commitText()
        onSubmitEditing?.(event)
      }}
      {...props}
    />
  )
}

// Placeholders compile only as literals, so the part chosen at runtime is a
// cva() call without variants.
const numberValueClasses = cva("cn-input-number")
const incrementClasses = cva("cn-input-number-increment")
const decrementClasses = cva("cn-input-number-decrement")
const incrementWashClasses = cva("cn-input-number-increment-wash")
const decrementWashClasses = cva("cn-input-number-decrement-wash")
const stepperWashClasses = cva("cn-input-group-button-wash")
const stepperGroupDisabledClasses = cva("cn-input-group-button-group-disabled")
const stackedIconClasses = cva("cn-input-number-stacked-icon")
const stackedIconDimClasses = cva("cn-input-number-stacked-icon-dim")
const stackedFocusedClasses = cva("cn-input-number-stacked-focused")

/**
 * Input Group's icon button, written out. A tap steps once. Held, it steps
 * after `NUMBER_INPUT_REPEAT.delay` and then every `interval` until the finger
 * lifts or the value reaches its limit, as the website's primitive does.
 */
function InputStepper({
  stepper,
  steppers,
  label,
  canStep,
  isFocused,
  isGroupDisabled,
  onStep,
}: {
  stepper: "decrement" | "increment"
  steppers: InputSteppers
  label: string
  canStep: boolean
  isFocused: boolean
  isGroupDisabled: boolean
  onStep: () => void
}) {
  const isIncrement = stepper === "increment"
  const isStacked = steppers === "stacked"
  const latest = useLatest({ canStep, onStep })
  const timer = React.useRef<ReturnType<typeof setInterval> | null>(null)
  const stop = React.useCallback(() => {
    if (timer.current) clearInterval(timer.current)
    timer.current = null
  }, [])
  React.useEffect(() => stop, [stop])
  React.useEffect(() => {
    if (!canStep) stop()
  }, [canStep, stop])
  const step = React.useCallback(() => {
    if (!latest.current.canStep) return stop()
    latest.current.onStep()
  }, [latest, stop])
  // Stacked, each arrow's target reaches over the column's inset to the
  // frame's edge, as on the website, and stops at the hairline.
  const inset = parseNumber(useCSSVariable("--density-4"), 4)
  const iconSize = parseNumber(useCSSVariable("--density-icon-14"), 14)
  const height = parseNumber(useCSSVariable("--density-24"), 24)
  const icon = isStacked ? (
    isIncrement ? (
      <ChevronUpIcon />
    ) : (
      <ChevronDownIcon />
    )
  ) : isIncrement ? (
    <PlusIcon />
  ) : (
    <MinusIcon />
  )
  return (
    <ButtonJoinedContext value={true}>
      <Button
        {...(isIncrement
          ? { "data-slot": "input-increment" }
          : { "data-slot": "input-decrement" })}
        data-size="icon-xs"
        data-steppers={steppers}
        accessibilityLabel={label}
        variant="ghost"
        disabled={!canStep}
        delayLongPress={NUMBER_INPUT_REPEAT.delay}
        hitSlop={
          isStacked
            ? {
                top: isIncrement ? inset : 0,
                bottom: isIncrement ? 0 : inset,
                left: inset,
                right: inset,
              }
            : getTouchSlop(height)
        }
        washClassName={
          isStacked
            ? isIncrement
              ? incrementWashClasses()
              : decrementWashClasses()
            : stepperWashClasses()
        }
        onPress={step}
        onLongPress={() => {
          step()
          stop()
          timer.current = setInterval(step, NUMBER_INPUT_REPEAT.interval)
        }}
        onPressOut={stop}
        className={cn(
          "cn-input-group-button cn-input-group-button-size-icon-xs flex-row items-center",
          isGroupDisabled ? stepperGroupDisabledClasses() : undefined,
          isIncrement ? incrementClasses() : decrementClasses()
        )}
      >
        <TextStyle className="cn-input-group-button-text">
          {isStacked ? (
            // Stacked, the half keeps its fill when it can't step and only its
            // chevron fades, so the column keeps its shape; the chevrons wake
            // with the field's focus and take the 14 step, as on the website.
            <TextStyle
              eases
              className={isFocused ? stackedFocusedClasses() : undefined}
            >
              <IconProvider size={iconSize}>
                <View
                  className={cn(
                    stackedIconClasses(),
                    canStep ? undefined : stackedIconDimClasses()
                  )}
                >
                  {icon}
                </View>
              </IconProvider>
            </TextStyle>
          ) : (
            icon
          )}
        </TextStyle>
      </Button>
    </ButtonJoinedContext>
  )
}

/**
 * Dragging the start addon changes the value, a step per `pixelSensitivity`
 * points of travel: right (or up, when vertical) adds. The addon sits in a
 * pressable that focuses the field, which would take the touch first, so the
 * area claims it at the start and hands a touch that doesn't move on as a tap.
 */
function InputScrubArea({
  direction,
  isEnabled,
  onSteps,
  onTap,
  children,
}: {
  direction: "horizontal" | "vertical"
  isEnabled: boolean
  onSteps: (steps: number) => void
  onTap: () => void
  children: React.ReactNode
}) {
  const pixelSensitivity = 2
  const latest = useLatest({ direction, isEnabled, onSteps, onTap })
  const [isScrubbing, setIsScrubbing] = React.useState(false)
  const travel = React.useRef({ last: 0, remainder: 0, hasMoved: false })
  const responder = React.useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => latest.current.isEnabled,
        onPanResponderGrant: () => {
          travel.current = { last: 0, remainder: 0, hasMoved: false }
        },
        onPanResponderMove: (_, gesture) => {
          const { direction: axis, onSteps: step } = latest.current
          const along = axis === "vertical" ? -gesture.dy : gesture.dx
          if (!travel.current.hasMoved) {
            const across = axis === "vertical" ? gesture.dx : gesture.dy
            if (Math.abs(along) <= 4 || Math.abs(along) <= Math.abs(across))
              return
            travel.current = { last: along, remainder: 0, hasMoved: true }
            setIsScrubbing(true)
            return
          }
          const { steps, remainder } = getScrubSteps(
            travel.current.remainder,
            along - travel.current.last,
            pixelSensitivity
          )
          travel.current = { last: along, remainder, hasMoved: true }
          if (steps !== 0) step(steps)
        },
        onPanResponderTerminationRequest: () => !travel.current.hasMoved,
        onPanResponderRelease: () => {
          if (!travel.current.hasMoved) latest.current.onTap()
          setIsScrubbing(false)
        },
        onPanResponderTerminate: () => setIsScrubbing(false),
      }),
    [latest]
  )
  return (
    <View
      data-slot="input-scrub-area"
      data-direction={direction}
      data-scrubbing={isScrubbing}
      className="cn-input-scrub-area self-start"
      {...responder.panHandlers}
    >
      {renderAddonContent(children)}
    </View>
  )
}

function InputText({
  type,
  accessibilityHint,
  className,
  "aria-invalid": isInvalid,
  disabled,
  editable,
  ref,
  style,
  onFocus,
  onBlur,
  startAddon,
  endAddon,
  leading,
  trailing,
  isStartJoined,
  isEndJoined,
  valueClassName,
  isReadOnly = false,
  ...props
}: Omit<
  InputProps,
  keyof InputToggleProps | keyof InputNumberProps | "value" | "defaultValue"
> & {
  value?: string
  defaultValue?: string
  /** A number that can't change: not editable, but not drawn as disabled. */
  isReadOnly?: boolean
  /** A number's steppers and addons before the value, already in addons. */
  leading?: React.ReactNode
  /** A number's addons and steppers after the value, already in addons. */
  trailing?: React.ReactNode
  isStartJoined?: boolean
  isEndJoined?: boolean
  /** Classes for the value itself, framed or not. */
  valueClassName?: string
}) {
  const inputRef = React.useRef<React.ComponentRef<typeof TextInput>>(null)
  const composedRef = useComposedRefs(inputRef, ref)
  const field = useFieldControl({
    hint: accessibilityHint,
    activate: () => inputRef.current?.focus(),
  })
  const isFieldInvalid = isInvalid ?? field.isInvalid
  const isEditable =
    !isReadOnly && (editable ?? !(disabled ?? field.isDisabled))
  // Read only keeps the frame and the value at full strength, as the
  // website's does: only a disabled field fills and fades.
  const isFrameDisabled = !isEditable && !isReadOnly
  const frame = useFieldFrame({
    restClassName: inputRestVariants(),
    focusClassName: inputFocusVariants(),
    isInvalid: Boolean(isFieldInvalid),
    onFocus,
    onBlur,
  })
  const height = parseNumber(useCSSVariable("--density-36"), 36)
  const traits = getTextInputTraits(type)
  const hasAddon =
    hasContent(startAddon) ||
    hasContent(endAddon) ||
    hasContent(leading) ||
    hasContent(trailing)
  const input = (
    <AnimatedTextInput
      ref={composedRef}
      accessibilityHint={field.hint}
      accessibilityLabel={props["aria-label"] ?? field.label}
      {...(hasAddon
        ? { "data-slot": "input-group-control" }
        : { "data-slot": "input" })}
      data-invalid={Boolean(isFieldInvalid)}
      aria-invalid={isFieldInvalid}
      aria-disabled={isFrameDisabled}
      editable={isEditable}
      hitSlop={getTouchSlop(height)}
      inputMode={traits.inputMode}
      secureTextEntry={traits.isSecret}
      autoCapitalize={traits.autoCapitalize}
      placeholderTextColorClassName="accent-muted-foreground"
      selectionColorClassName="accent-primary"
      className={
        hasAddon
          ? cn(inputTextClasses(), inputGroupedClasses(), valueClassName)
          : cn(inputTextClasses(), valueClassName, className)
      }
      style={[hasAddon ? CLEAR_FRAME : frame.frameStyle, style]}
      onFocus={frame.onFocus}
      onBlur={frame.onBlur}
      {...props}
    />
  )
  if (!hasAddon) return input
  // The frame an Input Group draws, written out: Input Group imports Input,
  // so Input can't import it. Same slots and placeholders, so the two match.
  return (
    <View
      data-slot="input-group"
      data-focused={frame.isFocused}
      data-invalid={Boolean(isFieldInvalid)}
      data-disabled={isFrameDisabled}
      role="group"
      className={cn(
        "cn-input-group relative w-full min-w-0 flex-row items-center",
        className
      )}
    >
      {leading}
      {hasContent(startAddon) ? (
        <InputAddon
          align="inline-start"
          isJoined={isStartJoined}
          isFocused={frame.isFocused}
          isDisabled={isFrameDisabled}
          onPress={() => inputRef.current?.focus()}
        >
          {startAddon}
        </InputAddon>
      ) : null}
      {input}
      {hasContent(endAddon) ? (
        <InputAddon
          align="inline-end"
          isJoined={isEndJoined}
          isFocused={frame.isFocused}
          isDisabled={isFrameDisabled}
          onPress={() => inputRef.current?.focus()}
        >
          {endAddon}
        </InputAddon>
      ) : null}
      {trailing}
    </View>
  )
}

function hasContent(node: React.ReactNode) {
  return node !== undefined && node !== null && node !== false && node !== ""
}

// Placeholders compile only as literals in className, cn() or cva(), so the
// classes chosen at runtime are cva() calls without variants (variants would
// read as public props).
const inputTextClasses = cva("cn-input w-full disabled:text-muted-foreground")
const inputGroupedClasses = cva("cn-input-group-input flex-1")
const inputAddonStartClasses = cva(
  "cn-input-group-addon cn-input-group-addon-align-inline-start flex-row items-center justify-center"
)
const inputAddonEndClasses = cva(
  "cn-input-group-addon cn-input-group-addon-align-inline-end flex-row items-center justify-center"
)
const inputAddonTextClasses = cva(
  "cn-input-group-addon-text cn-input-group-addon-text-inline"
)
const inputAddonTextFocusedClasses = cva("cn-input-group-addon-text-focused")
const inputStepperAddonClasses = cva("cn-input-number-addon")
// Between steppers at both ends the value is centred, as on the website.
/** The group's frame comes from the View; the control clears its own. */
const CLEAR_FRAME = {
  backgroundColor: "transparent",
  borderColor: "transparent",
} as const

// Input Group's addon, written out (see above). A press on it focuses the input.
function InputAddon({
  align,
  isFocused,
  isDisabled,
  isJoined,
  stepper,
  onPress,
  children,
}: {
  align: "inline-start" | "inline-end"
  isFocused: boolean
  isDisabled: boolean
  /** Beside another addon on its side, nearer the value: Input Group's data-joined. */
  isJoined?: boolean
  /** A number's stepper addon: which stepper it holds. */
  stepper?: "decrement" | "increment"
  onPress: () => void
  children: React.ReactNode
}) {
  return (
    <Pressable
      role="group"
      data-slot="input-group-addon"
      data-align={align}
      data-disabled={isDisabled}
      data-joined={isJoined || undefined}
      data-stepper={stepper}
      data-content={stepper ? "button" : undefined}
      accessible={false}
      className={cn(
        align === "inline-start"
          ? inputAddonStartClasses()
          : inputAddonEndClasses(),
        stepper ? inputStepperAddonClasses() : undefined
      )}
      onPress={onPress}
    >
      <TextStyle
        className={
          isFocused
            ? cn(inputAddonTextClasses(), inputAddonTextFocusedClasses())
            : inputAddonTextClasses()
        }
      >
        <IconProvider strokeWidth={useIconStroke(isFocused)}>
          {renderAddonContent(children)}
        </IconProvider>
      </TextStyle>
    </Pressable>
  )
}

// Bare text takes the Input Group text slot, as it does on the web.
function renderAddonContent(children: React.ReactNode) {
  return React.Children.map(children, (child) =>
    (typeof child === "string" && child.trim() !== "") ||
    typeof child === "number" ? (
      <View
        data-slot="input-group-text"
        className="cn-input-group-text flex-row items-center"
      >
        {renderTextChildren(child)}
      </View>
    ) : (
      renderTextChildren(child)
    )
  )
}

export { Input }
