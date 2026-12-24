"use client"

import * as React from "react"
import { cn } from "cn"

import { isElement } from "@/registry/bases/__base__/lib/composite-dom"
import {
  controlRadius,
  type ShapeName,
  usePopupScope,
  useShape,
} from "@/registry/bases/__base__/lib/composite-frame"
import {
  type Country,
  CountryPicker,
  getCountryId,
  NumberSteps,
  PasswordToggle,
  type PhoneOptions,
  TextareaGrip,
} from "@/registry/bases/__base__/lib/composite-input-controls"
import {
  findCountry,
  formatPhone,
  getWholeNumber,
  toE164,
} from "@/registry/bases/__base__/lib/composite-model"
import { useMergedRef } from "@/registry/bases/__base__/lib/fluid-hover"
import { Checkbox } from "@/registry/bases/__base__/ui/checkbox"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupTextarea,
} from "@/registry/bases/__base__/ui/input-group"
import {
  RadioGroup,
  RadioGroupItem,
} from "@/registry/bases/__base__/ui/radio-group"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/registry/bases/__base__/ui/select"
import { Switch } from "@/registry/bases/__base__/ui/switch"
import { textVariants } from "@/registry/bases/__base__/ui/text"

type FieldProps = {
  /** Visible hint under the control, linked by aria-describedby. */
  description?: React.ReactNode
  /** Visible error under the control. Marks it invalid. */
  error?: React.ReactNode
  invalid?: boolean
}

type PhoneDetails = {
  /** The whole number, or "" while a part is missing. Not checked. */
  e164: string
  /** Its country, unless it belongs to one that isn't listed. */
  countryCode?: string
}

type EditorProps = FieldProps &
  Omit<
    React.InputHTMLAttributes<HTMLInputElement> &
      React.TextareaHTMLAttributes<HTMLTextAreaElement>,
    "children" | "value" | "defaultValue" | "onChange" | "type" | "size"
  > & {
    ref?: React.Ref<HTMLInputElement | HTMLTextAreaElement>
    shape?: ShapeName
    start?: React.ReactNode
    end?: React.ReactNode
    multiline?: boolean
    resizable?: boolean
    label: string
    size?: keyof typeof densities
    value?: string
    defaultValue?: string
    /** Phone fields add the E.164 number and country code. */
    onValueChange?: (value: string, details?: PhoneDetails) => void
    onChange?: React.ChangeEventHandler<HTMLInputElement | HTMLTextAreaElement>
    type?: EditorType
  }

type EditorType =
  | "text"
  | "search"
  | "email"
  | "url"
  | "tel"
  | "password"
  | "number"
  | "date"
  | "time"
  | "datetime-local"
  | "month"
  | "week"
  | "textarea"

// The attributes go to the control, with the `onBlur` a form library needs.
type ChoiceProps = FieldProps &
  Omit<
    React.HTMLAttributes<HTMLElement>,
    "autoFocus" | "children" | "defaultChecked" | "defaultValue" | "onChange"
  > & {
    label: string
    name?: string
    form?: string
    disabled?: boolean
    readOnly?: boolean
    required?: boolean
  }

type ToggleProps = ChoiceProps & {
  type: "switch" | "checkbox"
  ref?: React.Ref<HTMLElement>
  /** Keep the label for assistive technology and hide its text. */
  hideLabel?: boolean
  checked?: boolean
  defaultChecked?: boolean
  indeterminate?: boolean
  onCheckedChange?: (checked: boolean) => void
  value?: string
}

type Option =
  string | { label: React.ReactNode; value: string; disabled?: boolean }

type RadioProps = ChoiceProps & {
  type: "radio"
  ref?: React.Ref<HTMLDivElement>
  options: readonly Option[]
  orientation?: "vertical" | "horizontal"
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
}

type SelectProps = ChoiceProps & {
  type: "select"
  ref?: React.Ref<HTMLButtonElement>
  options: readonly Option[]
  autoFocus?: boolean
  placeholder?: string
  size?: "sm" | "default"
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
}

export type InputProps =
  (EditorProps & PhoneOptions) | ToggleProps | RadioProps | SelectProps

/** One field, by type: a text editor, a switch or checkbox, radios or a select. */
export function Input(props: InputProps) {
  if (props.type === "select") return <SelectField {...props} />
  if (props.type === "radio") return <RadioField {...props} />
  if (isToggle(props)) return <ToggleField {...props} />
  if (props.multiline || props.type === "textarea")
    return <Editor {...withoutPhone(props)} multiline />
  if (props.type === "tel" && (props.mask || props.countryCodes?.length))
    return <PhoneEditor {...props} />
  if (props.type === "password")
    return <PasswordEditor {...withoutPhone(props)} />
  if (props.type === "number") return <NumberEditor {...withoutPhone(props)} />
  return <Editor {...withoutPhone(props)} />
}

function isToggle(
  props: (EditorProps & PhoneOptions) | ToggleProps
): props is ToggleProps {
  return props.type === "switch" || props.type === "checkbox"
}

// Set on a field that is only sometimes a phone number.
function withoutPhone({
  mask,
  countryCodes,
  countryCode,
  defaultCountryCode,
  countryCodeName,
  onCountryCodeChange,
  ...props
}: EditorProps & PhoneOptions): EditorProps {
  return props
}

// In a row, a field gives way before the words that name it, down to a width
// that is still of use.
const elastic = cn("min-w-[min(100%,8rem)] shrink-9999")

/** Words that wrap whole beside a switch or a radio, and break only alone. */
function toWords(label: React.ReactNode) {
  if (typeof label !== "string") return label
  return <span className="min-w-0 wrap-break-word">{label}</span>
}

function toOption(option: Option) {
  return typeof option === "string"
    ? { label: option, value: option, disabled: false }
    : option
}

/** The hint and the error under a control, and the ids that link them to it. */
function useField(
  { description, error, invalid }: FieldProps,
  describedBy?: string
) {
  const id = React.useId()
  const ids = [
    describedBy,
    description && id + "-description",
    error && id + "-error",
  ].filter(Boolean)
  return {
    describedBy: ids.join(" ") || undefined,
    invalid: invalid || Boolean(error) || undefined,
    wrap(control: React.ReactNode) {
      if (!description && !error) return control
      return (
        <div
          data-slot="composite-field"
          className={cn("flex w-full flex-col gap-(--density-6)", elastic)}
        >
          {control}
          {description && (
            <span
              id={id + "-description"}
              data-slot="composite-field-description"
              className={cn(textVariants({ variant: "sm", tone: "muted" }))}
            >
              {description}
            </span>
          )}
          {error && (
            <span
              id={id + "-error"}
              role="alert"
              data-slot="composite-field-error"
              className={cn(
                textVariants({ variant: "sm", tone: "destructive" })
              )}
            >
              {error}
            </span>
          )}
        </div>
      )
    },
  }
}

/** What a form counts as its own knows it, even from outside the form. */
type Part = HTMLElement & { form?: HTMLFormElement | null }

/** Runs with a reset of the form around a part. The ref goes on the part. */
function useFormReset<T extends Part>(reset: () => void) {
  const part = React.useRef<T>(null)
  const latest = React.useRef(reset)
  React.useEffect(() => {
    latest.current = reset
  })
  React.useEffect(() => {
    const form = part.current?.form ?? part.current?.closest("form")
    if (!form) return
    function onReset(event: Event) {
      queueMicrotask(() => {
        if (!event.defaultPrevented) latest.current()
      })
    }
    form.addEventListener("reset", onReset)
    return () => form.removeEventListener("reset", onReset)
  }, [])
  return part
}

/**
 * A key that starts a control over from its default when its form resets. The
 * browser resets what the form sends, and Base UI would go on showing the rest.
 */
function useResetKey<T extends Part>(ref?: React.Ref<T>) {
  const [key, restart] = React.useReducer((count: number) => count + 1, 0)
  const part = useFormReset<T>(restart)
  return { key, ref: useMergedRef(part, ref) }
}

function RadioField({
  type,
  label,
  options,
  orientation = "vertical",
  onValueChange,
  description,
  error,
  invalid,
  className,
  ref,
  ...group
}: RadioProps) {
  const reset = useResetKey(ref)
  const field = useField(
    { description, error, invalid },
    group["aria-describedby"]
  )
  return field.wrap(
    <RadioGroup
      {...group}
      key={reset.key}
      ref={reset.ref}
      aria-label={label}
      aria-invalid={field.invalid}
      aria-describedby={field.describedBy}
      aria-orientation={orientation}
      className={cn(
        orientation === "horizontal" &&
          "flex w-auto flex-row flex-wrap gap-(--density-16)",
        className
      )}
      onValueChange={(value) => {
        if (typeof value === "string") onValueChange?.(value)
      }}
    >
      {options.map(toOption).map((option) => (
        <label
          key={option.value}
          data-slot="composite-field-option"
          className="flex min-w-0 items-center gap-(--density-8) type-base has-disabled:cursor-not-allowed has-disabled:opacity-50"
        >
          <RadioGroupItem
            value={option.value}
            disabled={group.disabled || option.disabled}
          />
          {toWords(option.label)}
        </label>
      ))}
    </RadioGroup>
  )
}

function SelectField({
  type,
  label,
  options,
  placeholder,
  name,
  form,
  value,
  defaultValue,
  onValueChange,
  disabled,
  readOnly,
  required,
  description,
  error,
  invalid,
  className,
  ref,
  ...trigger
}: SelectProps) {
  const reset = useResetKey(ref)
  const field = useField(
    { description, error, invalid },
    trigger["aria-describedby"]
  )
  const scope = usePopupScope()
  const items = options.map(toOption)
  // Words that don't fit end in an ellipsis. A label of several parts can't.
  const isText = items.every((option) => typeof option.label === "string")
  return field.wrap(
    <Select
      key={reset.key}
      name={name}
      form={form}
      value={value}
      defaultValue={defaultValue}
      disabled={disabled}
      readOnly={readOnly}
      required={required}
      items={items}
      onValueChange={(next) => {
        if (typeof next === "string") onValueChange?.(next)
      }}
    >
      <SelectTrigger
        {...trigger}
        ref={reset.ref}
        aria-label={label}
        aria-invalid={field.invalid}
        aria-describedby={field.describedBy}
        className={cn(
          "min-h-(--density-36) w-full",
          elastic,
          isText &&
            "*:data-[slot=select-value]:block *:data-[slot=select-value]:truncate",
          controlRadius,
          className
        )}
      >
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent {...scope}>
        {items.map((option) => (
          <SelectItem
            key={option.value}
            value={option.value}
            disabled={option.disabled}
            className={cn(
              isText && "*:first:block *:first:shrink *:first:truncate"
            )}
          >
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function ToggleField({
  type,
  label,
  hideLabel,
  onCheckedChange,
  description,
  error,
  invalid,
  className,
  style,
  ref,
  ...toggle
}: ToggleProps) {
  const reset = useResetKey(ref)
  const field = useField(
    { description, error, invalid },
    toggle["aria-describedby"]
  )
  const Control = type === "switch" ? Switch : Checkbox
  const control = (
    <Control
      {...toggle}
      key={reset.key}
      ref={reset.ref}
      className={hideLabel ? className : undefined}
      style={hideLabel ? style : undefined}
      aria-label={hideLabel ? label : undefined}
      aria-invalid={field.invalid}
      aria-describedby={field.describedBy}
      onCheckedChange={(checked) => onCheckedChange?.(checked)}
    />
  )
  return field.wrap(
    hideLabel ? (
      control
    ) : (
      <label
        data-slot="composite-field-option"
        className={cn(
          "inline-flex items-center gap-(--density-8) type-base has-disabled:cursor-not-allowed has-disabled:opacity-50",
          className
        )}
        style={style}
      >
        {control}
        {toWords(label)}
      </label>
    )
  )
}

function NumberEditor(props: EditorProps) {
  const [draft, setDraft] = React.useState(props.defaultValue)
  const input = useFormReset<HTMLInputElement>(() =>
    setDraft(props.defaultValue)
  )
  const value = props.value ?? draft
  const number = value ? Number(value) : NaN
  return (
    <Editor
      {...props}
      inputRef={input}
      onChange={(event) => {
        props.onChange?.(event)
        if (props.value === undefined) setDraft(event.currentTarget.value)
      }}
      end={
        <>
          {props.end}
          <NumberSteps
            input={input}
            disabled={props.disabled || props.readOnly}
            atMin={number <= Number(props.min)}
            atMax={number >= Number(props.max)}
          />
        </>
      }
    />
  )
}

function PasswordEditor(props: EditorProps) {
  const [isVisible, setVisible] = React.useState(false)
  const input = useFormReset<HTMLInputElement>(() => setVisible(false))
  if (props.disabled && isVisible) setVisible(false)
  return (
    <Editor
      {...props}
      inputRef={input}
      type={isVisible ? "text" : "password"}
      end={
        <>
          {props.end}
          <PasswordToggle
            visible={isVisible}
            disabled={props.disabled}
            toggle={() => setVisible(!isVisible)}
          />
        </>
      }
    />
  )
}

function PhoneEditor({
  mask,
  countryCodes,
  countryCode,
  defaultCountryCode,
  countryCodeName,
  onCountryCodeChange,
  value,
  defaultValue = "",
  onChange,
  onValueChange,
  onCompositionEnd,
  start,
  ...props
}: EditorProps & PhoneOptions) {
  const [localCode, setCode] = React.useState(defaultCountryCode)
  const [draft, setDraft] = React.useState(defaultValue)
  // What an input method is writing. Changing it would write it twice.
  const [composed, setComposed] = React.useState<string>()
  const input = useFormReset<HTMLInputElement>(() => {
    setCode(defaultCountryCode)
    setDraft(defaultValue)
  })
  const raw = value ?? draft
  function getCountry(id: string | undefined) {
    return countryCodes?.find((option) => getCountryId(option) === id)
  }
  // A stored number says where it is from.
  const country =
    getCountry(countryCode) ??
    findCountry(raw, countryCodes, getCountry(localCode)) ??
    getCountry(localCode) ??
    countryCodes?.[0]
  function format(
    text: string,
    from: Country | undefined,
    edit?: { caret?: number; previous?: string; deletion?: string }
  ) {
    return formatPhone(text, from?.mask ?? mask, { ...edit, code: from?.code })
  }
  const display = format(raw, country).value

  function write(
    field: HTMLInputElement | HTMLTextAreaElement,
    { value: text, caret }: ReturnType<typeof formatPhone>
  ) {
    if (text === field.value) return
    field.value = text
    field.setSelectionRange(caret, caret)
  }
  function change(text: string, from: Country | undefined) {
    if (value === undefined) setDraft(text)
    if (from && countryCode === undefined) setCode(getCountryId(from))
  }
  function report(text: string, from: Country | undefined) {
    // Still whole, so it isn't one of the country that is chosen.
    const isAbroad = getWholeNumber(text) !== undefined
    onValueChange?.(text, {
      e164: toE164(from?.code, text),
      countryCode: from && !isAbroad ? getCountryId(from) : undefined,
    })
  }
  return (
    <Editor
      {...props}
      inputRef={input}
      value={composed ?? display}
      start={
        country ? (
          <>
            {start}
            <CountryPicker
              countries={countryCodes}
              country={country}
              name={countryCodeName}
              onChange={(id) => {
                const next = getCountry(id)
                const text = format(display, next).value
                change(text, next)
                onCountryCodeChange?.(id)
                report(text, next)
              }}
              disabled={props.disabled}
              readOnly={props.readOnly}
              form={props.form}
            />
          </>
        ) : (
          start
        )
      }
      onChange={(event) => {
        const field = event.currentTarget
        const { isComposing, inputType } = event.nativeEvent as InputEvent
        // Without a handler, a country that is set can't change.
        const isFixed = countryCode !== undefined && !onCountryCodeChange
        const next =
          (!isFixed && findCountry(field.value, countryCodes, country)) ||
          country
        const text = format(field.value, next, {
          caret: field.selectionStart ?? undefined,
          previous: display,
          deletion: inputType,
        })
        setComposed(isComposing ? field.value : undefined)
        if (!isComposing) write(field, text)
        onChange?.(event)
        change(text.value, next)
        if (event.defaultPrevented) return
        if (next && next !== country) onCountryCodeChange?.(getCountryId(next))
        if (text.value !== display || next !== country) report(text.value, next)
      }}
      onCompositionEnd={(
        event: React.CompositionEvent<HTMLInputElement & HTMLTextAreaElement>
      ) => {
        onCompositionEnd?.(event)
        const field = event.currentTarget
        // Firefox tells of the last change after this, and React would miss it
        // if the field were already rewritten.
        if (field.value !== composed) return
        const caret = field.selectionStart ?? undefined
        write(field, format(field.value, country, { caret }))
        setComposed(undefined)
      }}
    />
  )
}

// Like a Button's sizes: small pins the field to the compact density and large
// to the spacious one, so the two line up wherever they are.
const densities = {
  sm: "density-compact",
  default: "",
  lg: "density-spacious",
}

/** Whether a press is in the part, and not in a layer opened from inside it. */
function isWithin({ target, currentTarget }: React.MouseEvent) {
  return isElement(target) && currentTarget.contains(target)
}

/** The control inside an addon that a press belongs to, if any. */
function getAddonAction(target: EventTarget, addon: Element) {
  if (!isElement(target)) return null
  const action = target.closest(
    "button, a[href], input, select, textarea, label, [tabindex], [contenteditable=true]"
  )
  return action && addon.contains(action) ? action : null
}

function focusEditor(group: Element | null) {
  group
    ?.querySelector<HTMLElement>("[data-slot=input-group-control]")
    ?.focus({ preventScroll: true })
}

function Editor({
  start,
  end,
  multiline,
  resizable = true,
  inputRef,
  label,
  onValueChange,
  onChange,
  type,
  shape,
  size = "default",
  invalid,
  description,
  error,
  className,
  style,
  ref,
  ...props
}: EditorProps & { inputRef?: React.RefObject<HTMLInputElement | null> }) {
  const curve = useShape(shape)
  const merged = useMergedRef(inputRef, ref)
  const field = useField(
    { description, error, invalid },
    props["aria-describedby"]
  )
  const isNumber = type === "number"
  const isResizable = multiline && resizable && !props.disabled
  const control = {
    ...props,
    ref: merged,
    "aria-label": label,
    "aria-invalid": field.invalid,
    "aria-describedby": field.describedBy,
    className: cn(
      "min-w-0 not-focus:caret-transparent read-only:caret-transparent",
      // The first line sits where the single line of an input does.
      multiline &&
        "py-[calc((var(--density-36)-1lh)/2)] [:has(>[data-align=inline-end])>&]:pe-(--density-6) [:has(>[data-align=inline-start])>&]:ps-(--density-6)",
      isResizable && !end && "pe-(--density-24)",
      isNumber && "[appearance:textfield] tabular-nums"
    ),
    onChange(event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) {
      onChange?.(event)
      if (!event.defaultPrevented) onValueChange?.(event.currentTarget.value)
    },
  }
  const addon = cn(
    "shrink-0",
    // Beside a textarea, addons keep to its first line.
    multiline && "h-(--density-36) self-start py-0",
    props.disabled && "cursor-not-allowed"
  )
  function onAddonClick(event: React.MouseEvent<HTMLDivElement>) {
    const group = event.currentTarget.parentElement
    if (props.disabled || event.defaultPrevented || !isWithin(event)) return
    const action = getAddonAction(event.target, event.currentTarget)
    if (!action) return focusEditor(group)
    // A clear button can disappear on activation. Let persistent actions
    // and anything they open keep their own focus.
    const { ownerDocument } = action
    queueMicrotask(() => {
      if (
        !action.isConnected &&
        ownerDocument.activeElement === ownerDocument.body
      )
        focusEditor(group)
    })
  }
  return field.wrap(
    <InputGroup
      data-shape={shape}
      data-disabled={props.disabled || undefined}
      className={cn(
        densities[size],
        elastic,
        curve === "pill" ? "rounded-full" : controlRadius,
        className
      )}
      style={style}
      onMouseDown={(event) => {
        // Pressing a passive icon must not blur and re-focus a live editor.
        if (
          event.button === 0 &&
          isWithin(event) &&
          !getAddonAction(event.target, event.currentTarget)
        )
          event.preventDefault()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget)
          focusEditor(event.currentTarget)
      }}
    >
      {start && (
        <InputGroupAddon className={addon} onClick={onAddonClick}>
          {start}
        </InputGroupAddon>
      )}
      {multiline ? (
        <InputGroupTextarea {...control} />
      ) : (
        // Composite's own steps call stepUp on the platform's number input. A
        // phone number reads from the left everywhere, which Safari leaves out.
        <InputGroupInput
          dir={type === "tel" ? "ltr" : undefined}
          {...control}
          type={type}
          data-native-number
        />
      )}
      {end && (
        <InputGroupAddon
          className={cn(addon, isNumber && "gap-(--density-2)")}
          align="inline-end"
          onClick={onAddonClick}
        >
          {end}
        </InputGroupAddon>
      )}
      {isResizable && <TextareaGrip label={label} />}
    </InputGroup>
  )
}
