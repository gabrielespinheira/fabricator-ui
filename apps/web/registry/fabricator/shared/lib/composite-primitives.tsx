"use client"
import * as React from "react"
import { getAutoStrokeWidth } from "@fabricator-ui/icons"
import { cn } from "cn"

import {
  CountryPicker,
  NumberSteps,
  PasswordToggle,
  TextareaGrip,
  type PhoneOptions,
} from "@/registry/bases/__base__/lib/composite-input"
import {
  changeSelection,
  formatPhone,
  getTabIndex,
} from "@/registry/bases/__base__/lib/composite-model"
import { useMergedRef } from "@/registry/bases/__base__/lib/fluid-hover"
import { Button as Control } from "@/registry/bases/__base__/ui/button"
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
import { Switch } from "@/registry/bases/__base__/ui/switch"
import { TextMotion } from "@/registry/bases/__base__/ui/text-motion"

type ShapeName = "rounded" | "pill" | "squircle"
type Shape = { shape?: ShapeName }
const Frame = React.createContext<{
  shape: ShapeName
  inset: number
  offset: number
  inverted: boolean
}>({
  shape: "squircle",
  inset: 0,
  offset: 0,
  inverted: false,
})

export function useShape(shape?: ShapeName) {
  const parent = React.useContext(Frame)
  return shape ?? parent.shape
}

// An absolutely positioned layer measures from the containing edge, not its
// content padding. A portal has no shared edge with the originating Surface.
export function FloatFrame({
  children,
  offset,
}: {
  children: React.ReactNode
  offset?: number
}) {
  const { shape, inverted } = React.useContext(Frame)
  const frame = React.useMemo(
    () => ({
      shape,
      inset: 0,
      offset: offset ?? 0,
      inverted: offset !== undefined && inverted,
    }),
    [shape, offset, inverted]
  )
  return <Frame.Provider value={frame}>{children}</Frame.Provider>
}

function getRadius(inset: number, offset: number) {
  if (!inset && !offset) return "var(--radius-card)"
  return `max(var(--radius-mark), calc(var(--radius-card) - var(--spacing) * ${inset} - ${offset}px))`
}

const controlRadius = cn(
  "rounded-[min(var(--radius-control),var(--composite-inner,var(--radius-control)))]"
)

type SurfaceProps = React.ComponentProps<"div"> &
  Shape & {
    panelFor?: string
    invert?: boolean
    level?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8
    direction?: "row" | "column"
    columns?: number
    align?: React.CSSProperties["alignItems"]
    justify?: React.CSSProperties["justifyContent"]
    padding?: number
    gap?: number
  }
export function Surface({
  panelFor,
  level,
  invert = false,
  direction = "column",
  columns,
  align,
  justify,
  padding,
  gap,
  shape: override,
  className,
  style,
  ...props
}: SurfaceProps) {
  const parent = React.useContext(Frame)
  const group = React.useContext(Selection)
  const shape = override ?? parent.shape
  const elevation = level ?? (invert ? 1 : undefined)
  const tabs = group?.tabs
  const isTrack = props.role === "tablist" && tabs !== undefined
  const isPanel = panelFor !== undefined && tabs !== undefined
  const hidden = isPanel ? !group?.values.includes(panelFor) : props.hidden
  const ref = useMergedRef(props.ref, isTrack ? tabs.list : undefined)
  const inset = shape === parent.shape ? parent.inset : 0
  const offset = shape === parent.shape ? parent.offset : 0
  const nextInset = inset + (padding ?? 0)
  const frame = React.useMemo(
    () => ({
      shape,
      inset: nextInset,
      offset,
      inverted: invert !== parent.inverted,
    }),
    [shape, nextInset, offset, invert, parent.inverted]
  )
  // A track wraps controls from the inside out. Other layers start at
  // the card corner and subtract each inset once, even through Traits.
  const corners = {
    "--composite-radius": isTrack
      ? `calc(var(--radius-control) + var(--spacing) * ${padding ?? 0})`
      : getRadius(inset, offset),
    "--composite-inner": isTrack
      ? "var(--radius-control)"
      : getRadius(nextInset, offset),
  }
  return (
    <Frame.Provider value={frame}>
      <div
        {...props}
        ref={isTrack ? ref : props.ref}
        {...(isPanel && {
          id: tabs.panelId(panelFor),
          role: "tabpanel",
          "aria-labelledby": tabs.tabId(panelFor),
          tabIndex: 0,
        })}
        hidden={hidden}
        data-composite-shape={shape}
        data-composite-theme={
          invert ? (parent.inverted ? "normal" : "inverse") : undefined
        }
        className={cn(
          "min-w-0",
          invert && "text-foreground",
          shape === "pill" ? "rounded-full" : "rounded-(--composite-radius)",
          className
        )}
        style={{
          ...corners,
          display: hidden ? "none" : columns ? "grid" : "flex",
          flexDirection: columns ? undefined : direction,
          gridTemplateColumns: columns
            ? "repeat(" + columns + ",minmax(0,1fr))"
            : undefined,
          alignItems: align,
          justifyContent: justify,
          padding:
            padding === undefined
              ? undefined
              : "calc(var(--spacing) * " + padding + ")",
          gap:
            gap === undefined
              ? undefined
              : "calc(var(--spacing) * " + gap + ")",
          ...(elevation === undefined
            ? {}
            : {
                backgroundColor: "var(--surface-" + elevation + ")",
                boxShadow:
                  elevation === 0 ? "none" : "var(--shadow-" + elevation + ")",
              }),
          ...style,
        }}
      />
    </Frame.Provider>
  )
}

export const TextEffect = React.createContext<
  Pick<React.ComponentProps<typeof TextMotion>, "by" | "effect">
>({})
type TextProps = React.ComponentPropsWithoutRef<"span"> & {
  as?:
    | "span"
    | "p"
    | "h1"
    | "h2"
    | "h3"
    | "h4"
    | "h5"
    | "h6"
    | "label"
    | "output"
  variant?: "metric" | "body" | "title" | "caption" | "label" | "subtitle"
  editable?: boolean
  htmlFor?: string
  editLabel?: string
  placeholder?: string
  onValueChange?: (value: string) => void
  onCommit?: (value: string) => void
  onCancel?: () => void
}
const roles = {
  body: cn("type-body"),
  metric: cn("type-metric font-medium tracking-tight"),
  title: cn("type-title font-semibold"),
  caption: cn("type-caption text-muted-foreground"),
  label: cn("type-label font-medium"),
  subtitle: cn("type-subtitle font-medium"),
}
export function Text({
  as: Tag = "span",
  variant = "body",
  className,
  children,
  editable,
  editLabel = "Edit text",
  placeholder = "Add text",
  onValueChange,
  onCommit,
  onCancel,
  ...props
}: TextProps) {
  const shape = useShape()
  const effect = React.useContext(TextEffect)
  const [draft, setDraft] = React.useState<string>()
  const trigger = React.useRef<HTMLButtonElement>(null)
  const finished = React.useRef(false)
  const selectEditor = React.useCallback((node: HTMLInputElement | null) => {
    if (node) node.select()
  }, [])
  function finish(value: string) {
    if (finished.current) return
    finished.current = true
    setDraft(undefined)
    onCommit?.(value)
  }
  function focusTrigger() {
    requestAnimationFrame(() => {
      const button = trigger.current
      if (
        button &&
        button.ownerDocument.activeElement === button.ownerDocument.body
      )
        button.focus({ preventScroll: true })
    })
  }
  let content = children
  if (editable && typeof children === "string") {
    content =
      draft === undefined ? (
        <button
          type="button"
          data-composite-shape={shape}
          ref={trigger}
          className={cn(
            "max-w-full cursor-text rounded-(--radius-mark) text-start wrap-anywhere focus-visible:ring-2 focus-visible:ring-ring",
            !children.trim() && "text-muted-foreground"
          )}
          onClick={() => {
            finished.current = false
            setDraft(children)
          }}
        >
          {children.trim() ? children : placeholder || editLabel}
        </button>
      ) : (
        <input
          aria-label={editLabel}
          placeholder={placeholder}
          data-composite-shape={shape}
          ref={selectEditor}
          className="w-full min-w-0 rounded-(--radius-mark) bg-transparent outline-2 outline-ring"
          value={draft}
          onChange={(event) => {
            setDraft(event.currentTarget.value)
            onValueChange?.(event.currentTarget.value)
          }}
          onBlur={(event) => finish(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return
            if (event.key === "Escape") {
              event.preventDefault()
              event.stopPropagation()
              finished.current = true
              setDraft(undefined)
              onCancel?.()
              focusTrigger()
            }
            if (event.key === "Enter") {
              event.preventDefault()
              finish(event.currentTarget.value)
              focusTrigger()
            }
          }}
        />
      )
  } else if (effect.effect && typeof children === "string")
    content = (
      <TextMotion {...effect} trigger="mount">
        {children}
      </TextMotion>
    )
  return (
    <Tag {...props} className={cn(roles[variant], className)}>
      {content}
    </Tag>
  )
}
export function Icon({
  icon: Glyph,
  strokeWidth,
  size,
  label,
  style,
  ...props
}: Omit<React.ComponentPropsWithoutRef<"svg">, "children"> & {
  icon: React.ComponentType<React.ComponentPropsWithoutRef<"svg">>
  size?: number
  label?: string
}) {
  const weight = strokeWidth ?? getAutoStrokeWidth(1.75, size || 16)
  return (
    <Glyph
      strokeWidth={weight}
      width={size ?? 16}
      height={size ?? 16}
      {...props}
      style={{
        width: size,
        height: size,
        // A control may size an implicit icon and supply its density stroke.
        strokeWidth: size === undefined ? strokeWidth : weight,
        ...style,
      }}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={!label}
    />
  )
}
type ImageProps = React.ComponentProps<"img"> &
  Shape & {
    alt: string
    ratio?: string
    fit?: React.CSSProperties["objectFit"]
    position?: React.CSSProperties["objectPosition"]
    fallback?: React.ReactNode
  }

export function Image(props: ImageProps) {
  // A new candidate list gets a fresh attempt, including a return to a failed URL.
  return (
    <ImageSource
      key={JSON.stringify([props.src, props.srcSet, props.sizes])}
      {...props}
    />
  )
}

function ImageSource({
  alt,
  src,
  fit = "cover",
  position,
  ratio,
  shape,
  fallback,
  className,
  style,
  onError,
  ...props
}: ImageProps) {
  const curve = useShape(shape)
  const [failed, setFailed] = React.useState(false)
  if (failed && fallback !== undefined) return fallback
  return (
    <img
      {...props}
      alt={alt}
      data-composite-shape={curve}
      src={src}
      style={{
        objectFit: fit,
        objectPosition: position,
        aspectRatio: ratio,
        ...style,
      }}
      className={cn(
        "max-w-full",
        curve === "pill"
          ? "rounded-full"
          : "rounded-[var(--composite-inner,var(--radius-card))]",
        className
      )}
      onError={(event) => {
        setFailed(true)
        onError?.(event)
      }}
    />
  )
}

type GroupProps = {
  children: React.ReactNode
  selection?: "single" | "multiple" | "tabs"
  value?: readonly string[]
  defaultValue?: readonly string[]
  onValueChange?: (ids: string[]) => void
}
const Selection = React.createContext<{
  values: readonly string[]
  select: (id: string) => void
  tabs?: {
    list: React.RefObject<HTMLDivElement | null>
    tabId: (id: string) => string
    panelId: (id: string) => string
  }
} | null>(null)

export function Group({
  selection,
  value,
  defaultValue = [],
  children,
  onValueChange,
}: GroupProps) {
  const prefix = React.useId()
  const list = React.useRef<HTMLDivElement>(null)
  const [local, setLocal] = React.useState(defaultValue)
  const mode = selection === "tabs" ? "single" : selection
  const values = React.useMemo(() => {
    const ids = value ?? local
    return mode === "single" ? ids.slice(0, 1) : ids
  }, [value, local, mode])
  // In uncontrolled lists the active item can disappear or become disabled.
  React.useLayoutEffect(() => {
    if (selection !== "tabs" || value !== undefined || !list.current) return
    const buttons = getEnabledTabs(list.current)
    if (buttons.some((button) => button.dataset.compositeId === values[0]))
      return
    const first = buttons[0]?.dataset.compositeId
    if (first !== undefined) setLocal([first])
  }, [selection, value, values, children])
  const select = React.useCallback(
    (id: string) => {
      if (!mode || (mode === "single" && values[0] === id)) return
      const next = changeSelection(values, id, mode)
      if (value === undefined) setLocal(next)
      onValueChange?.(next)
    },
    [mode, values, value, onValueChange]
  )
  const group = React.useMemo(() => {
    if (!selection) return null
    const tabs =
      selection === "tabs"
        ? {
            list,
            tabId: (id: string) => prefix + "-tab-" + encodeURIComponent(id),
            panelId: (id: string) =>
              prefix + "-panel-" + encodeURIComponent(id),
          }
        : undefined
    return { values, select, tabs }
  }, [selection, values, select, prefix])
  return <Selection.Provider value={group}>{children}</Selection.Provider>
}

function getEnabledTabs(list: Element) {
  return Array.from(
    list.querySelectorAll<HTMLElement>(
      '[data-composite-id][role="tab"]:not(:disabled, [aria-disabled="true"], [hidden])'
    )
  ).filter((button) => button.closest('[role="tablist"]') === list)
}

function navigateTabs(event: React.KeyboardEvent<HTMLElement>) {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey)
    return
  const current = event.currentTarget
  const list = current.closest('[role="tablist"]')
  if (!list) return
  const buttons = getEnabledTabs(list)
  const currentIndex = buttons.indexOf(current)
  if (currentIndex < 0) return
  const index = getTabIndex(
    event.key,
    currentIndex,
    buttons.length,
    list.getAttribute("aria-orientation") === "vertical",
    getComputedStyle(list).direction === "rtl"
  )
  const target = index === undefined ? undefined : buttons[index]
  if (!target) return
  event.preventDefault()
  target.focus()
}

type ButtonProps = React.ComponentProps<typeof Control> &
  Pick<React.ComponentProps<"a">, "target" | "rel" | "download"> &
  Shape & { href?: string; itemId?: string; onPress?: () => void }
export function Button({
  href,
  target,
  rel,
  download,
  itemId,
  onPress,
  onClick,
  onKeyDown,
  shape,
  className,
  ...props
}: ButtonProps) {
  const group = React.useContext(Selection)
  const curve = useShape(shape)
  const tabs = group?.tabs
  const isTab = tabs !== undefined && itemId !== undefined
  const pressed =
    itemId !== undefined && group ? group.values.includes(itemId) : undefined
  return (
    <Control
      type={href === undefined ? "button" : undefined}
      {...props}
      {...(href !== undefined
        ? {
            role: props.role ?? "link",
            render: (
              <a
                href={props.disabled ? undefined : href}
                target={target}
                rel={rel}
                download={download}
              >
                {props.children}
              </a>
            ),
            nativeButton: false,
          }
        : {})}
      data-composite-id={itemId}
      data-composite-shape={curve}
      onKeyDown={(event) => {
        onKeyDown?.(event)
        if (isTab && event.key !== "Tab") navigateTabs(event)
      }}
      {...(isTab
        ? {
            id: tabs.tabId(itemId),
            role: "tab",
            "aria-selected": pressed,
            "aria-controls": tabs.panelId(itemId),
            tabIndex: pressed ? 0 : -1,
          }
        : { "aria-pressed": pressed ?? props["aria-pressed"] })}
      className={cn(
        pressed &&
          (isTab
            ? "bg-surface-5 text-foreground shadow-surface-5"
            : "bg-accent text-accent-foreground"),
        curve === "pill" ? "rounded-full" : controlRadius,
        typeof className === "string" && className
      )}
      onClick={(event) => {
        onClick?.(event)
        if (event.defaultPrevented) return
        if (itemId !== undefined) group?.select(itemId)
        onPress?.()
      }}
    />
  )
}
type EditorProps = Shape &
  Omit<
    React.InputHTMLAttributes<HTMLInputElement> &
      React.TextareaHTMLAttributes<HTMLTextAreaElement>,
    "children" | "value" | "defaultValue" | "onChange" | "type"
  > & {
    start?: React.ReactNode
    end?: React.ReactNode
    multiline?: boolean
    resizable?: boolean
    label: string
    value?: string
    defaultValue?: string
    onValueChange?: (value: string) => void
    onChange?: React.ChangeEventHandler<HTMLInputElement | HTMLTextAreaElement>
    invalid?: boolean
    type?: React.HTMLInputTypeAttribute
  }
type ChoiceProps = {
  label: string
  name?: string
  id?: string
  disabled?: boolean
  required?: boolean
  invalid?: boolean
  className?: string
  "aria-describedby"?: string
}
type ToggleProps = ChoiceProps & {
  type: "switch" | "checkbox"
  checked?: boolean
  defaultChecked?: boolean
  onCheckedChange?: (checked: boolean) => void
  value?: string
}
type RadioProps = ChoiceProps & {
  type: "radio"
  options: readonly { label: string; value: string; disabled?: boolean }[]
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
}

export function Input(
  props: (EditorProps & PhoneOptions) | ToggleProps | RadioProps
) {
  const shape = useShape()
  if ("options" in props) {
    const { type, label, options, invalid, onValueChange, ...group } = props
    return (
      <RadioGroup
        {...group}
        aria-label={label}
        aria-invalid={invalid}
        onValueChange={(value) => {
          if (typeof value === "string") onValueChange?.(value)
        }}
      >
        {options.map((option) => (
          <label
            key={option.value}
            className="flex items-center gap-2 type-body"
          >
            <RadioGroupItem
              value={option.value}
              disabled={props.disabled || option.disabled}
            />
            {option.label}
          </label>
        ))}
      </RadioGroup>
    )
  }
  if (isToggle(props)) {
    const { type, label, invalid, ...toggle } = props
    const Control = type === "switch" ? Switch : Checkbox
    return (
      <Control
        {...toggle}
        data-composite-shape={type === "checkbox" ? shape : undefined}
        aria-label={label}
        aria-invalid={invalid}
      />
    )
  }
  const {
    mask,
    countryCodes,
    countryCode,
    defaultCountryCode,
    countryCodeName,
    onCountryCodeChange,
    ...editor
  } = props
  if (
    !editor.multiline &&
    editor.type === "tel" &&
    (mask || countryCodes?.length)
  )
    return <PhoneEditor {...props} />
  if (!editor.multiline && editor.type === "password")
    return <PasswordEditor {...editor} />
  if (!editor.multiline && editor.type === "number")
    return <NumberEditor {...editor} />
  return <Editor {...editor} />
}

function isToggle(props: EditorProps | ToggleProps): props is ToggleProps {
  return props.type === "switch" || props.type === "checkbox"
}

function useEditorReset(reset: () => void) {
  const input = React.useRef<HTMLInputElement>(null)
  React.useEffect(() => {
    const form = input.current?.form
    if (!form) return
    function onReset(event: Event) {
      queueMicrotask(() => {
        if (!event.defaultPrevented) reset()
      })
    }
    form.addEventListener("reset", onReset)
    return () => form.removeEventListener("reset", onReset)
  }, [reset])
  return input
}

function NumberEditor(props: EditorProps) {
  const [draft, setDraft] = React.useState(props.defaultValue)
  const input = useEditorReset(() => setDraft(props.defaultValue))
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
  const [visible, setVisible] = React.useState(false)
  const input = useEditorReset(() => setVisible(false))
  if (props.disabled && visible) setVisible(false)
  return (
    <Editor
      {...props}
      inputRef={input}
      type={visible ? "text" : "password"}
      end={
        <>
          {props.end}
          <PasswordToggle
            visible={visible}
            disabled={props.disabled}
            toggle={() => setVisible(!visible)}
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
  start,
  ...props
}: EditorProps & PhoneOptions) {
  const [localCode, setCode] = React.useState(defaultCountryCode)
  const [draft, setDraft] = React.useState(defaultValue)
  const input = useEditorReset(() => {
    setCode(defaultCountryCode)
    setDraft(defaultValue)
  })
  const selected =
    countryCodes?.find(({ code }) => code === (countryCode ?? localCode)) ??
    countryCodes?.[0]
  const pattern = selected?.mask ?? mask
  const raw = value ?? draft
  const display = pattern
    ? formatPhone(raw, pattern, { code: selected?.code }).value
    : raw

  function changeCountry(code: string) {
    if (countryCode === undefined) setCode(code)
    onCountryCodeChange?.(code)
    const nextMask =
      countryCodes?.find((option) => option.code === code)?.mask ?? mask
    const next = nextMask ? formatPhone(display, nextMask).value : display
    if (next !== display) {
      if (value === undefined) setDraft(next)
      onValueChange?.(next)
    }
  }
  return (
    <Editor
      {...props}
      inputRef={input}
      value={display}
      start={
        selected ? (
          <>
            {start}
            <CountryPicker
              countryCodes={countryCodes}
              countryCode={selected.code}
              countryCodeName={countryCodeName}
              onCountryCodeChange={changeCountry}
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
        if (pattern) {
          const result = formatPhone(field.value, pattern, {
            code: selected?.code,
            caret: field.selectionStart ?? undefined,
            previous: display,
            deletion:
              event.nativeEvent instanceof InputEvent
                ? event.nativeEvent.inputType
                : undefined,
          })
          if (result.value !== field.value) {
            field.value = result.value
            field.setSelectionRange(result.caret, result.caret)
          }
        }
        onChange?.(event)
        if (value === undefined) setDraft(field.value)
        if (!event.defaultPrevented && field.value !== display)
          onValueChange?.(field.value)
      }}
    />
  )
}

function getInputAction(target: Element, group: Element) {
  const action = target.closest(
    "button, a[href], input, select, textarea, label, [tabindex], [contenteditable=true]"
  )
  return action && group.contains(action) ? action : null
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
  invalid,
  className,
  ...props
}: EditorProps & { inputRef?: React.RefObject<HTMLInputElement | null> }) {
  const curve = useShape(shape)
  const input = React.useRef<HTMLInputElement>(null)
  const textarea = React.useRef<HTMLTextAreaElement>(null)
  const isMultiline = multiline || type === "textarea"
  const number = !isMultiline && type === "number"
  const resize = isMultiline && resizable && !props.disabled
  // Keep the first line in the same control-height row as both addons.
  const addon = cn(
    "h-(--density-36) shrink-0 self-start py-0 text-base leading-(--type-input-leading) md:text-(length:--type-input-size)",
    props.disabled && "cursor-not-allowed"
  )
  const common = {
    ...props,
    "aria-label": label,
    "aria-invalid": invalid,
    className: cn(
      "min-w-0 leading-(--type-input-leading) not-focus:caret-transparent read-only:caret-transparent",
      "[:has(>[data-align=inline-end])>&]:pe-(--density-8) [:has(>[data-align=inline-start])>&]:ps-(--density-8)",
      number &&
        "[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none",
      resize && !end && "pe-(--density-24)",
      isMultiline && "py-[calc((var(--density-36)-1lh)/2)]"
    ),
    onChange: (
      event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
    ) => {
      onChange?.(event)
      if (!event.defaultPrevented) onValueChange?.(event.currentTarget.value)
    },
  }
  function focusEditor() {
    const control = isMultiline ? textarea : (inputRef ?? input)
    control.current?.focus({ preventScroll: true })
  }
  function onAddonClick(event: React.MouseEvent<HTMLDivElement>) {
    if (props.disabled || event.defaultPrevented) return
    const target = event.target
    if (!(target instanceof Element) || !event.currentTarget.contains(target))
      return
    const action = getInputAction(target, event.currentTarget)
    if (!action) return focusEditor()
    // A clear button can disappear on activation. Let persistent actions
    // and anything they open keep their own focus.
    const doc = action.ownerDocument
    queueMicrotask(() => {
      if (!action.isConnected && doc.activeElement === doc.body) focusEditor()
    })
  }
  return (
    <InputGroup
      data-disabled={props.disabled || undefined}
      data-composite-shape={curve}
      onMouseDown={(event) => {
        // Pressing a passive icon must not blur and re-focus a live editor.
        if (
          event.button === 0 &&
          event.target instanceof Element &&
          event.currentTarget.contains(event.target) &&
          !getInputAction(event.target, event.currentTarget)
        )
          event.preventDefault()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) focusEditor()
      }}
      className={cn(
        curve === "pill" ? "rounded-full" : controlRadius,
        className
      )}
    >
      {start && (
        <InputGroupAddon className={addon} onClick={onAddonClick}>
          {start}
        </InputGroupAddon>
      )}
      {isMultiline ? (
        <InputGroupTextarea {...common} ref={textarea} />
      ) : (
        <InputGroupInput {...common} type={type} ref={inputRef ?? input} />
      )}
      {end && (
        <InputGroupAddon
          className={cn(addon, number && "gap-(--density-2)")}
          align="inline-end"
          onClick={onAddonClick}
        >
          {end}
        </InputGroupAddon>
      )}
      {resize && <TextareaGrip field={textarea} label={label} />}
    </InputGroup>
  )
}
