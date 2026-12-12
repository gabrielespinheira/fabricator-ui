"use client"
import * as React from "react"
import { getAutoStrokeWidth } from "@fabricator-ui/icons"
import { cn } from "cn"

import {
  changeSelection,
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

export function Input(props: EditorProps | ToggleProps | RadioProps) {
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
  return <Editor {...props} />
}

function isToggle(props: EditorProps | ToggleProps): props is ToggleProps {
  return props.type === "switch" || props.type === "checkbox"
}

function Editor({
  start,
  end,
  multiline,
  label,
  onValueChange,
  onChange,
  type,
  shape,
  invalid,
  className,
  ...props
}: EditorProps) {
  const curve = useShape(shape)
  const field = React.useRef<HTMLDivElement>(null)
  const isMultiline = multiline || type === "textarea"
  const common = {
    ...props,
    "aria-label": label,
    "aria-invalid": invalid,
    onChange: (
      event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
    ) => {
      onChange?.(event)
      if (!event.defaultPrevented) onValueChange?.(event.currentTarget.value)
    },
  }
  // Match the first line of the textarea at each density and font size.
  const addon = isMultiline
    ? cn(
        "h-[calc(1lh+2*var(--density-8))] self-start py-0 text-base leading-(--type-input-leading) md:text-(length:--type-input-size)"
      )
    : undefined
  function focusEditor() {
    field.current
      ?.querySelector<HTMLElement>("input,textarea")
      ?.focus({ preventScroll: true })
  }
  return (
    <InputGroup
      ref={field}
      data-disabled={props.disabled || undefined}
      data-composite-shape={curve}
      className={cn(
        curve === "pill" ? "rounded-full" : controlRadius,
        className
      )}
    >
      {start && (
        <InputGroupAddon className={addon} onClick={focusEditor}>
          {start}
        </InputGroupAddon>
      )}
      {isMultiline ? (
        <InputGroupTextarea
          {...common}
          className="leading-(--type-input-leading)"
        />
      ) : (
        <InputGroupInput {...common} type={type} />
      )}
      {end && (
        <InputGroupAddon
          className={addon}
          align="inline-end"
          onClick={focusEditor}
        >
          {end}
        </InputGroupAddon>
      )}
    </InputGroup>
  )
}
