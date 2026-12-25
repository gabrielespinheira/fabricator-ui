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
  isFromElsewhere,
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
  /** Names the field above it, or beside a switch or a checkbox. */
  label: string
  /** Keep the label for assistive technology and hide its text. */
  hideLabel?: boolean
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

type EditorOptions = FieldProps & {
  shape?: ShapeName
  start?: React.ReactNode
  end?: React.ReactNode
  resizable?: boolean
  size?: keyof typeof densities
  value?: string
  defaultValue?: string
}

type Replaced =
  "children" | "value" | "defaultValue" | "onChange" | "type" | "size"

/** The ref of a field that is a textarea at times. */
type EitherRef = React.Ref<HTMLInputElement | HTMLTextAreaElement>

type LineProps = EditorOptions &
  Omit<React.InputHTMLAttributes<HTMLInputElement>, Replaced> & {
    ref?: React.Ref<HTMLInputElement> | EitherRef
    multiline?: false
    onChange?: React.ChangeEventHandler<HTMLInputElement>
  }

type TextProps = LineProps & {
  type?: Exclude<EditorType, "tel" | "textarea">
  onValueChange?: (value: string) => void
}

type PhoneProps = LineProps &
  PhoneOptions & {
    type: "tel"
    onValueChange?: (value: string, details: PhoneDetails) => void
  }

type AreaProps = EditorOptions &
  Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, Replaced> & {
    ref?: React.Ref<HTMLTextAreaElement> | EitherRef
    onChange?: React.ChangeEventHandler<HTMLTextAreaElement>
    onValueChange?: (value: string) => void
  } & (
    | { type: "textarea"; multiline?: boolean }
    | { type?: undefined; multiline: true }
  )

/** Any of the three, as the editors below take them. */
type EditorProps = EditorOptions &
  Omit<
    React.InputHTMLAttributes<HTMLInputElement> &
      React.TextareaHTMLAttributes<HTMLTextAreaElement>,
    Replaced
  > & {
    ref?: EitherRef
    multiline?: boolean
    type?: EditorType
    onChange?: React.ChangeEventHandler<HTMLInputElement | HTMLTextAreaElement>
    onValueChange?: (value: string) => void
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

// The attributes go to the control, with the `onBlur` a form library needs. The
// browser tells `onInvalid` to an input behind it, which only the form hears.
type ChoiceProps = FieldProps &
  Omit<
    React.HTMLAttributes<HTMLElement>,
    | "autoFocus"
    | "children"
    | "defaultChecked"
    | "defaultValue"
    | "onChange"
    | "onInvalid"
  > & {
    /** Named, so that TypeScript tells a text field without a type apart. */
    multiline?: undefined
    name?: string
    form?: string
    disabled?: boolean
    readOnly?: boolean
    required?: boolean
  }

type ToggleProps = ChoiceProps & {
  ref?: React.Ref<HTMLElement>
  checked?: boolean
  defaultChecked?: boolean
  onCheckedChange?: (checked: boolean) => void
  value?: string
} & (
    | { type: "checkbox"; indeterminate?: boolean }
    | { type: "switch"; indeterminate?: undefined }
  )

type Option =
  string | { label: React.ReactNode; value: string; disabled?: boolean }

// The type of `value` is the handler's too, so that it can be the setter of a
// state that holds "day" or "week".
type OptionProps<Value extends string> = ChoiceProps & {
  options: readonly Option[]
  value?: Value
  defaultValue?: string
  onValueChange?: (value: Value) => void
}

type RadioProps<Value extends string = string> = OptionProps<Value> & {
  type: "radio"
  ref?: React.Ref<HTMLDivElement>
  orientation?: "vertical" | "horizontal"
}

type SelectProps<Value extends string = string> = OptionProps<Value> & {
  type: "select"
  ref?: React.Ref<HTMLButtonElement>
  autoFocus?: boolean
  placeholder?: string
  size?: "sm" | "default"
}

export type InputProps<Value extends string = string> =
  | TextProps
  | PhoneProps
  | AreaProps
  | ToggleProps
  | RadioProps<Value>
  | SelectProps<Value>

/** One field, by type: a text editor, a switch or checkbox, radios or a select. */
export function Input<Value extends string>(props: InputProps<Value>) {
  if (props.type === "select")
    return <SelectField {...(props as SelectProps)} />
  if (props.type === "radio") return <RadioField {...(props as RadioProps)} />
  if (props.type === "switch" || props.type === "checkbox")
    return <ToggleField {...props} />
  const editor = withoutPhone(props)
  if (props.multiline || props.type === "textarea")
    return <Editor {...editor} multiline />
  if (props.type === "password") return <PasswordEditor {...editor} />
  if (props.type === "number") return <NumberEditor {...editor} />
  if (props.type !== "tel") return <Editor {...editor} />
  if (props.mask || props.countryCodes)
    return <PhoneEditor {...(props as PhoneEditorProps)} />
  const { onValueChange } = props
  return (
    <Editor
      {...editor}
      onValueChange={(text) =>
        onValueChange?.(text, { e164: toE164(undefined, text) })
      }
    />
  )
}

// They stay set on a field that is only sometimes a phone number.
function withoutPhone(props: TextProps | PhoneProps | AreaProps) {
  const {
    mask,
    countryCodes,
    countryCode,
    defaultCountryCode,
    countryCodeName,
    onCountryCodeChange,
    ...editor
  } = props as EditorProps & PhoneOptions
  return editor
}

// In a row, a field gives way before the words that name it, down to a width
// that is still of use.
const elastic = cn("min-w-[min(100%,8rem)] shrink-9999")

/** A control and the words beside it, level with their first line. */
const beside = cn(
  "flex min-w-0 items-start gap-(--density-8) type-base has-disabled:cursor-not-allowed has-disabled:opacity-50"
)

/** A press on the words of a select reaches it, but only its own opens it. */
function focusList(event: React.MouseEvent<HTMLLabelElement>) {
  const { control } = event.currentTarget
  if (control?.role !== "combobox") return
  event.preventDefault()
  control.focus()
}

function Lead({ children }: { children: React.ReactNode }) {
  return <span className="flex h-[1lh] shrink-0 items-center">{children}</span>
}

/** Words that wrap whole beside a switch or a radio, and break only alone. */
function toWords(label: React.ReactNode) {
  if (typeof label !== "string") return label
  return <span className="min-w-0 wrap-break-word select-none">{label}</span>
}

function toOption(option: Option) {
  return typeof option === "string"
    ? { label: option, value: option, disabled: false }
    : option
}

type FieldBox = Pick<
  React.HTMLAttributes<HTMLElement>,
  "id" | "hidden" | "className" | "style" | "aria-describedby"
> & { disabled?: boolean }

/**
 * The words around a control and the ids that link them to it. An app's
 * classes place and size the box around all of them, or the control where
 * nothing is around it.
 */
function useField(
  {
    label,
    hideLabel = false,
    description,
    error,
    invalid,
    disabled,
    id,
    hidden,
    className,
    style,
    "aria-describedby": describedBy,
  }: FieldProps & FieldBox,
  /** A toggle has its words beside it, and only a control takes a `for`. */
  kind: "control" | "group" | "toggle" = "control"
) {
  const ownId = React.useId()
  const labelId = ownId + "-label"
  const isToggle = kind === "toggle"
  const isInvalid = invalid || Boolean(error)
  const hasBox = !hideLabel || Boolean(description) || Boolean(error)
  const controlId = kind === "control" && !hideLabel ? (id ?? ownId) : id
  const ids = [
    describedBy,
    description && ownId + "-description",
    error && ownId + "-error",
  ].filter(Boolean)
  const title = {
    id: labelId,
    "data-slot": "composite-field-label",
    className: cn(
      textVariants({
        weight: "medium",
        // A toggle that is off fades as a whole.
        tone: isInvalid
          ? "destructive"
          : disabled && !isToggle
            ? "muted"
            : "default",
      }),
      "w-fit max-w-full wrap-break-word select-none"
    ),
    children: label,
  }
  const hints = (
    <>
      {description && (
        <span
          id={ownId + "-description"}
          data-slot="composite-field-description"
          className={textVariants({ variant: "sm", tone: "muted" })}
        >
          {description}
        </span>
      )}
      {error && (
        <span
          id={ownId + "-error"}
          role="alert"
          data-slot="composite-field-error"
          className={textVariants({ variant: "sm", tone: "destructive" })}
        >
          {error}
        </span>
      )}
    </>
  )
  return {
    hasBox,
    /** Set on the control, unless the box around it has them. */
    layout: hasBox ? {} : { className, style },
    control: {
      hidden,
      id: controlId,
      ...(hideLabel
        ? { "aria-label": label }
        : kind !== "control" && { "aria-labelledby": labelId }),
      "aria-invalid": isInvalid || undefined,
      "aria-describedby": ids.join(" ") || undefined,
    },
    wrap(
      control: React.ReactNode,
      onClick?: React.MouseEventHandler<HTMLElement>
    ) {
      if (!hasBox) return control
      const box = { "data-slot": "composite-field", hidden, style }
      if (isToggle)
        return (
          <label
            {...box}
            className={cn(beside, "w-fit max-w-full", className)}
            // The words press the control too.
            onClick={disabled ? undefined : onClick}
          >
            <Lead>{control}</Lead>
            <span className="flex min-h-[1lh] min-w-0 flex-col justify-center gap-0.5">
              {!hideLabel && <span {...title} />}
              {hints}
            </span>
          </label>
        )
      // Under a list of options, a hint would read as the last one's.
      const isGroup = kind === "group"
      return (
        <div
          {...box}
          className={cn(
            "flex w-full flex-col",
            isGroup ? "gap-(--density-10)" : "gap-(--density-6)",
            elastic,
            className
          )}
        >
          {isGroup ? (
            <span className="flex flex-col gap-0.5">
              {!hideLabel && <span {...title} />}
              {hints}
            </span>
          ) : (
            !hideLabel && (
              <label {...title} htmlFor={controlId} onClick={focusList} />
            )
          )}
          {control}
          {!isGroup && hints}
        </div>
      )
    },
  }
}

/** What a form counts as its own knows it, even from outside the form. */
type Part = HTMLElement & { form?: HTMLFormElement | null }

/** Runs after the form around a part, or the one it names, has been reset. */
function useFormReset<T extends Part>(reset: () => void, form?: string) {
  const part = React.useRef<T>(null)
  const latest = React.useRef(reset)
  React.useEffect(() => {
    latest.current = reset
  })
  React.useEffect(() => {
    const node = part.current
    const owner = form
      ? node?.ownerDocument.getElementById(form)
      : (node?.form ?? node?.closest("form"))
    if (!owner) return
    function onReset(event: Event) {
      // Later, the app has had its say and the browser has reset the inputs.
      setTimeout(() => {
        if (!event.defaultPrevented) latest.current()
      })
    }
    owner.addEventListener("reset", onReset)
    return () => owner.removeEventListener("reset", onReset)
  }, [form])
  return part
}

/** The choice of a control, held here unless the app holds it. */
function useChoice<T, P extends Part>(
  value: T | undefined,
  defaultValue: T,
  { ref, form }: { ref?: React.Ref<P>; form?: string }
) {
  // In an object of its own, so that every reset renders. The browser has
  // reset the inputs that Base UI sends, and React then sets them again.
  const [own, setOwn] = React.useState({ value: defaultValue })
  const part = useFormReset<P>(() => setOwn({ value: defaultValue }), form)
  return {
    value: value ?? own.value,
    choose(next: T) {
      if (value === undefined) setOwn({ value: next })
    },
    part,
    ref: useMergedRef(part, ref),
  }
}

/**
 * Focus that moves between the parts of one field, such as a button and the
 * list it opens, never left the field.
 */
function onLeaving(
  handler: React.FocusEventHandler<HTMLElement> | undefined,
  getParts: (field: Element) => (Element | null)[]
) {
  return (event: React.FocusEvent<HTMLElement>) => {
    const other = event.relatedTarget
    const parts = getParts(event.currentTarget)
    if (isElement(other) && parts.some((part) => part?.contains(other))) return
    handler?.(event)
  }
}

function RadioField({
  type,
  label,
  hideLabel,
  options,
  orientation = "vertical",
  value,
  defaultValue,
  onValueChange,
  onFocus,
  onBlur,
  description,
  error,
  invalid,
  className,
  style,
  ref,
  ...group
}: RadioProps) {
  const choice = useChoice(value, defaultValue, { ref, form: group.form })
  const field = useField(
    {
      ...group,
      label,
      hideLabel,
      description,
      error,
      invalid,
      className,
      style,
    },
    "group"
  )
  return field.wrap(
    <RadioGroup
      {...group}
      {...field.control}
      ref={choice.ref}
      // Without a choice it is null. Undefined would leave the value to Base UI.
      value={choice.value ?? null}
      aria-orientation={orientation}
      className={cn(
        orientation === "horizontal" &&
          "flex w-auto flex-row flex-wrap gap-(--density-16)",
        field.layout.className
      )}
      style={field.layout.style}
      onFocus={onLeaving(onFocus, (field) => [field])}
      onBlur={onLeaving(onBlur, (field) => [field])}
      onValueChange={(next) => {
        if (typeof next !== "string") return
        choice.choose(next)
        onValueChange?.(next)
      }}
    >
      {options.map(toOption).map((option) => (
        <label
          key={option.value}
          data-slot="composite-field-option"
          className={beside}
        >
          <Lead>
            <RadioGroupItem
              value={option.value}
              disabled={group.disabled || option.disabled}
            />
          </Lead>
          {toWords(option.label)}
        </label>
      ))}
    </RadioGroup>
  )
}

function SelectField({
  type,
  label,
  hideLabel,
  options,
  placeholder,
  name,
  form,
  value,
  defaultValue,
  onValueChange,
  onFocus,
  onBlur,
  disabled,
  readOnly,
  required,
  description,
  error,
  invalid,
  className,
  style,
  ref,
  ...trigger
}: SelectProps) {
  const choice = useChoice(value, defaultValue, { ref, form })
  const popup = React.useRef<HTMLDivElement>(null)
  const field = useField({
    ...trigger,
    label,
    hideLabel,
    description,
    error,
    invalid,
    disabled,
    className,
    style,
  })
  const scope = usePopupScope()
  const items = options.map(toOption)
  // Words that don't fit end in an ellipsis. A label of several parts can't.
  const isText = items.every((option) => typeof option.label === "string")
  const getParts = () => [choice.part.current, popup.current]
  return field.wrap(
    <Select
      name={name}
      form={form}
      value={choice.value ?? null}
      disabled={disabled}
      readOnly={readOnly}
      required={required}
      items={items}
      onValueChange={(next) => {
        if (typeof next !== "string") return
        choice.choose(next)
        onValueChange?.(next)
      }}
    >
      <SelectTrigger
        {...trigger}
        {...field.control}
        ref={choice.ref}
        onFocus={onLeaving(onFocus, getParts)}
        onBlur={onLeaving(onBlur, getParts)}
        className={cn(
          "min-h-(--density-36) w-full",
          elastic,
          isText &&
            "*:data-[slot=select-value]:block *:data-[slot=select-value]:truncate",
          controlRadius,
          field.layout.className
        )}
        style={field.layout.style}
      >
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent
        {...scope}
        ref={popup}
        onBlur={onLeaving(onBlur, getParts)}
      >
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
  checked,
  defaultChecked = false,
  indeterminate,
  onCheckedChange,
  onClick,
  description,
  error,
  invalid,
  className,
  style,
  ref,
  ...toggle
}: ToggleProps) {
  const choice = useChoice(checked, defaultChecked, { ref, form: toggle.form })
  const field = useField(
    {
      ...toggle,
      label,
      hideLabel,
      description,
      error,
      invalid,
      className,
      style,
    },
    "toggle"
  )
  const props = {
    ...toggle,
    ...field.control,
    ref: choice.ref,
    checked: choice.value,
    onCheckedChange(next: boolean) {
      choice.choose(next)
      onCheckedChange?.(next)
    },
    ...field.layout,
    ...(!field.hasBox && { onClick }),
  }
  return field.wrap(
    type === "switch" ? (
      <Switch {...props} />
    ) : (
      <Checkbox {...props} indeterminate={indeterminate} />
    ),
    onClick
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

type PhoneEditorProps = Omit<EditorProps, "onValueChange"> &
  Pick<PhoneProps, keyof PhoneOptions | "onValueChange">

/** The text of a phone field, and what is known of it. */
type PhoneEntry = {
  text: string
  /** Of a text a person wrote: its E.164 form and the country it was for. */
  e164?: string
  country?: string
  /** What the app gave as `value` since. */
  held?: string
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
  onBlur,
  start,
  ...props
}: PhoneEditorProps) {
  const [lastCode, setLastCode] = React.useState(defaultCountryCode)
  const [entry, setEntry] = React.useState<PhoneEntry>({
    text: value ?? defaultValue,
    held: value,
  })
  // What an input method is writing. Changing it would write it twice.
  const [composed, setComposed] = React.useState<string>()
  const input = useFormReset<HTMLInputElement>(() => {
    setLastCode(defaultCountryCode)
    setEntry({ text: defaultValue })
  })
  // An app keeps the text or its E.164 form, and gets back the text as it was
  // written: "+" and "0" have no such form yet. Anything else is a new number.
  if (value !== undefined && value !== entry.held) {
    const isEntry =
      entry.held === undefined && (value === entry.text || value === entry.e164)
    setEntry(isEntry ? { ...entry, held: value } : { text: value, held: value })
  }
  function getCountry(id: string | undefined) {
    return countryCodes?.find((option) => getCountryId(option) === id)
  }
  const last = getCountry(lastCode)
  const country =
    getCountry(countryCode) ??
    getCountry(entry.country) ??
    // A stored number says where it is from.
    findCountry(entry.text, countryCodes, last) ??
    last ??
    countryCodes?.[0]
  // Without a handler, a country that is set can't change.
  const isFixed = countryCode !== undefined && !onCountryCodeChange
  function format(
    text: string,
    from: Country | undefined,
    edit?: { caret?: number; previous?: string; deletion?: string }
  ) {
    return formatPhone(text, from?.mask ?? mask, { ...edit, code: from?.code })
  }
  const display = format(entry.text, country).value

  function write(
    field: HTMLInputElement | HTMLTextAreaElement,
    { value: text, caret }: ReturnType<typeof formatPhone>
  ) {
    if (text === field.value) return
    field.value = text
    field.setSelectionRange(caret, caret)
  }
  function change(text: string, from: Country | undefined) {
    const id = from && getCountryId(from)
    setEntry({ text, e164: toE164(from?.code, text), country: id })
    if (id !== undefined) setLastCode(id)
  }
  function report(text: string, from: Country | undefined) {
    onValueChange?.(text, {
      e164: toE164(from?.code, text),
      countryCode:
        from && !isFromElsewhere(text, from.code)
          ? getCountryId(from)
          : undefined,
    })
  }
  function choose(next: Country | undefined) {
    if (!next || next === country) return
    const text = format(display, next).value
    change(text, next)
    onCountryCodeChange?.(getCountryId(next))
    report(text, next)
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
              // A number from elsewhere has its own code, so none goes with it.
              name={
                isFromElsewhere(display, country.code)
                  ? undefined
                  : countryCodeName
              }
              onChange={(id) => choose(getCountry(id))}
              disabled={props.disabled}
              readOnly={props.readOnly || isFixed}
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
        const caret = field.selectionStart ?? undefined
        // A code can be typed in front of a number, whose digits are not part
        // of it. Without a caret, the whole text came at once.
        const typed = field.value.slice(0, caret || undefined)
        const next =
          (!isFixed && findCountry(typed, countryCodes, country)) || country
        const text = format(field.value, next, {
          caret,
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
      onBlur={(
        event: React.FocusEvent<HTMLInputElement & HTMLTextAreaElement>
      ) => {
        onBlur?.(event)
        // A "+" put in front of its code made the number whole.
        if (!isFixed) choose(findCountry(display, countryCodes, country))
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
  hideLabel,
  onValueChange,
  onChange,
  type,
  shape,
  size = "default",
  invalid,
  description,
  error,
  hidden,
  rows,
  className,
  style,
  ref,
  ...props
}: EditorProps & { inputRef?: React.RefObject<HTMLInputElement | null> }) {
  const curve = useShape(shape)
  const merged = useMergedRef(inputRef, ref)
  const field = useField({
    ...props,
    label,
    hideLabel,
    description,
    error,
    invalid,
    hidden,
    className,
    style,
  })
  const isNumber = type === "number"
  const isResizable = multiline && resizable && !props.disabled
  const control = {
    ...props,
    ...field.control,
    ref: merged,
    rows: multiline ? rows : undefined,
    style: { "--composite-rows": rows } as React.CSSProperties,
    className: cn(
      "min-w-0 not-focus:caret-transparent read-only:caret-transparent",
      // The first line sits where the single line of an input does. Past the
      // height an app allows, the text scrolls.
      multiline &&
        "self-stretch py-[calc((var(--density-36)-1lh)/2)] [:has(>[data-align=inline-end])>&]:pe-(--density-6) [:has(>[data-align=inline-start])>&]:ps-(--density-6)",
      // It grows with its content, for which the browser ignores the rows.
      multiline &&
        rows !== undefined &&
        "min-h-[calc((var(--composite-rows)-1)*1lh+var(--density-36))]",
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
      hidden={hidden}
      className={cn(
        densities[size],
        elastic,
        multiline && "min-h-0",
        curve === "pill" ? "rounded-full" : controlRadius,
        field.layout.className
      )}
      style={field.layout.style}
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
