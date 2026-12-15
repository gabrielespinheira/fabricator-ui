"use client"
import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"
import { getAutoStrokeWidth } from "@fabricator-ui/icons"
import { cn } from "cn"

import {
  Gesture,
  useLinkComponent,
  useMessages,
  warnOnce,
} from "@/registry/bases/__base__/lib/composite-context"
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
  getRovingIndex,
  getTabIndex,
  toE164,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/registry/bases/__base__/ui/select"
import { Switch } from "@/registry/bases/__base__/ui/switch"
import { TextMotion } from "@/registry/bases/__base__/ui/text-motion"

type ShapeName = "rounded" | "pill" | "squircle"
type Shape = { shape?: ShapeName }

/** Geometry a Float hands to the first Surface it paints, so the arrow shares its fill. */
export type FloatArrow = {
  ref: (node: HTMLElement | null) => void
  style: React.CSSProperties
  side: "top" | "bottom" | "left" | "right"
}
const Frame = React.createContext<{
  shape: ShapeName
  inset: number
  offset: number
  inverted: boolean
  arrow?: FloatArrow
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

/** The nearest Surface's shape and local theme, for layers portalled out of it. */
export function useFrameScope() {
  const { shape, inverted } = React.useContext(Frame)
  return { shape, inverted }
}

// An absolutely positioned layer measures from the containing edge, not its
// content padding. A portal has no shared edge with the originating Surface.
export function FloatFrame({
  children,
  offset,
  arrow,
}: {
  children: React.ReactNode
  offset?: number
  arrow?: FloatArrow
}) {
  const { shape, inverted } = React.useContext(Frame)
  const frame = React.useMemo(
    () => ({
      shape,
      inset: 0,
      offset: offset ?? 0,
      inverted: offset !== undefined && inverted,
      arrow,
    }),
    [shape, offset, inverted, arrow]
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

function spacing(value: number | undefined) {
  return value === undefined
    ? undefined
    : "calc(var(--spacing) * " + value + ")"
}

type SurfaceTag =
  | "div"
  | "section"
  | "article"
  | "aside"
  | "header"
  | "footer"
  | "nav"
  | "main"
  | "form"
  | "fieldset"
  | "figure"
  | "ul"
  | "ol"
  | "li"
  | "dl"
type Level = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8
type SurfaceProps = Omit<React.ComponentProps<"div">, "onClick"> &
  Shape & {
    as?: SurfaceTag
    panelFor?: string
    /** Keep an inactive tab panel's content mounted. */
    keepMounted?: boolean
    invert?: boolean
    level?: Level
    direction?: "row" | "column"
    wrap?: boolean
    /** A count of equal tracks, or "auto" to fit as many as minColumnWidth allows. */
    columns?: number | "auto"
    /** Narrowest automatic column, in spacing units. */
    minColumnWidth?: number
    /** Grid columns or rows this Surface spans inside a grid Surface. */
    span?: number
    rowSpan?: number
    align?: React.CSSProperties["alignItems"]
    justify?: React.CSSProperties["justifyContent"]
    padding?: number
    paddingX?: number
    paddingY?: number
    gap?: number
    /** Clip descendants to the corners. */
    clip?: boolean
    /** Take the remaining space in a flex parent. */
    grow?: boolean
    /** Fill the parent in both dimensions. */
    fill?: boolean
    /** A hairline between children along the direction. */
    divide?: boolean
    /** Identify this Surface for Group selection and ContextMenu targets. */
    itemId?: string
    /** Render a link with Surface styling. */
    href?: string
    target?: string
    rel?: string
    /** Render a button with Surface styling. Receives the itemId. */
    onPress?: (itemId?: string) => void
    onClick?: React.MouseEventHandler<HTMLElement>
    disabled?: boolean
  }
export function Surface({
  as: Tag = "div",
  panelFor,
  keepMounted = true,
  level,
  invert = false,
  direction = "column",
  wrap,
  columns,
  minColumnWidth = 48,
  span,
  rowSpan,
  align,
  justify,
  padding,
  paddingX,
  paddingY,
  gap,
  clip,
  grow,
  fill,
  divide,
  itemId,
  href,
  target,
  rel,
  onPress,
  onClick,
  disabled,
  shape: override,
  className,
  style,
  children,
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
  // Nested corners subtract the smaller inset so they never overshoot.
  const ownInset = Math.min(
    paddingX ?? padding ?? Infinity,
    paddingY ?? padding ?? Infinity
  )
  const nextInset = inset + (Number.isFinite(ownInset) ? ownInset : 0)
  const arrow = parent.arrow
  const frame = React.useMemo(
    () => ({
      shape,
      inset: nextInset,
      offset,
      inverted: invert !== parent.inverted,
    }),
    [shape, nextInset, offset, invert, parent.inverted]
  )
  const selected =
    itemId !== undefined && group ? group.values.includes(itemId) : undefined
  const pressable = href !== undefined || onPress !== undefined
  // A track wraps controls from the inside out. Other layers start at
  // the card corner and subtract each inset once, even through Traits.
  const corners = {
    "--composite-radius": isTrack
      ? `calc(var(--radius-control) + var(--spacing) * ${padding ?? 0})`
      : getRadius(inset, offset),
    // A clipped Surface without padding cuts its own corners, so edge-to-edge
    // children such as a cover Image stay square.
    "--composite-inner": isTrack
      ? "var(--radius-control)"
      : clip && !Number.isFinite(ownInset)
        ? "0px"
        : getRadius(nextInset, offset),
  }
  const surface =
    elevation === undefined
      ? {}
      : {
          "--composite-bg": "var(--surface-" + elevation + ")",
          "--composite-hover":
            "var(--surface-" + Math.min(8, elevation + 1) + ")",
          boxShadow:
            elevation === 0 ? "none" : "var(--shadow-" + elevation + ")",
        }
  const vertical =
    isTrack && direction === "column" && !props["aria-orientation"]
      ? "vertical"
      : props["aria-orientation"]
  const layout: React.CSSProperties = {
    ...corners,
    ...surface,
    position: "relative",
    display: hidden ? "none" : columns ? "grid" : "flex",
    flexDirection: columns ? undefined : direction,
    flexWrap: wrap ? "wrap" : undefined,
    gridTemplateColumns:
      columns === "auto"
        ? "repeat(auto-fill,minmax(min(100%," +
          spacing(minColumnWidth) +
          "),1fr))"
        : columns
          ? "repeat(" + columns + ",minmax(0,1fr))"
          : undefined,
    gridColumn: span ? "span " + span + " / span " + span : undefined,
    gridRow: rowSpan ? "span " + rowSpan + " / span " + rowSpan : undefined,
    alignItems: align,
    justifyContent: justify,
    padding: spacing(padding),
    paddingInline: spacing(paddingX),
    paddingBlock: spacing(paddingY),
    gap: spacing(gap),
    overflow: clip ? "hidden" : undefined,
    flexGrow: grow ? 1 : undefined,
    flexBasis: grow ? 0 : undefined,
    width: fill ? "100%" : undefined,
    height: fill ? "100%" : undefined,
    boxSizing: fill ? "border-box" : undefined,
    textAlign: pressable ? "start" : undefined,
    ...style,
  }
  const content = hidden && !keepMounted ? null : children
  const pointer = arrow && <ArrowTip arrow={arrow} />
  const shared = {
    "data-composite-shape": shape,
    "data-composite-id": itemId,
    "data-selected": selected ? "" : undefined,
    "data-composite-theme": invert
      ? parent.inverted
        ? "normal"
        : "inverse"
      : undefined,
    className: cn(
      "min-w-0",
      elevation !== undefined && "bg-(--composite-bg)",
      invert && "text-foreground",
      divide &&
        (direction === "row" && !columns
          ? "divide-x divide-border"
          : "divide-y divide-border"),
      pressable &&
        "cursor-pointer transition-[background-color,box-shadow,scale] duration-feedback ease-feedback outline-none select-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.99] aria-disabled:cursor-not-allowed aria-disabled:opacity-60 motion-reduce:active:scale-100",
      pressable &&
        (elevation === undefined
          ? "hover:bg-hover"
          : "hover:bg-(--composite-hover)"),
      selected && "ring-2 ring-ring",
      shape === "pill" ? "rounded-full" : "rounded-(--composite-radius)",
      className
    ),
    style: layout,
  }
  const press = (event: React.MouseEvent<HTMLElement>) => {
    onClick?.(event)
    if (event.defaultPrevented || disabled) return
    if (itemId !== undefined) group?.select(itemId)
    onPress?.(itemId)
  }
  // A link or button Surface keeps the caller's attributes and ref.
  const attributes = { ...props, ref: undefined }
  if (href !== undefined) {
    return (
      <Frame.Provider value={frame}>
        <LinkElement
          {...attributes}
          {...shared}
          ref={ref}
          href={href}
          disabled={disabled}
          target={target}
          rel={rel}
          onClick={press}
        >
          {pointer}
          {content}
        </LinkElement>
      </Frame.Provider>
    )
  }
  if (onPress) {
    return (
      <Frame.Provider value={frame}>
        <elements.button
          {...attributes}
          {...shared}
          ref={ref}
          type="button"
          aria-pressed={selected}
          aria-disabled={disabled || undefined}
          onClick={press}
        >
          {pointer}
          {content}
        </elements.button>
      </Frame.Provider>
    )
  }
  const Element = elements[Tag]
  return (
    <Frame.Provider value={frame}>
      <Element
        {...props}
        {...shared}
        ref={ref}
        aria-orientation={vertical}
        onClick={onClick}
        {...(isPanel && {
          id: tabs.panelId(panelFor),
          role: "tabpanel",
          "aria-labelledby": tabs.tabId(panelFor),
          tabIndex: 0,
        })}
        hidden={hidden}
      >
        {isTrack && <TabIndicator />}
        {pointer}
        {content}
      </Element>
    </Frame.Provider>
  )
}

// Each tag widened, so one ref and one set of props fit every choice. A
// pressable Surface is a button that keeps the div ref its props declare.
const elements: Record<
  SurfaceTag | TextTag | "a" | "button",
  React.ElementType
> = {
  div: "div",
  section: "section",
  article: "article",
  aside: "aside",
  header: "header",
  footer: "footer",
  nav: "nav",
  main: "main",
  form: "form",
  fieldset: "fieldset",
  figure: "figure",
  ul: "ul",
  ol: "ol",
  li: "li",
  dl: "dl",
  span: "span",
  p: "p",
  h1: "h1",
  h2: "h2",
  h3: "h3",
  h4: "h4",
  h5: "h5",
  h6: "h6",
  label: "label",
  legend: "legend",
  output: "output",
  strong: "strong",
  em: "em",
  small: "small",
  time: "time",
  code: "code",
  figcaption: "figcaption",
  a: "a",
  button: "button",
}

/** An anchor, or the app's router link from CompositeProvider. */
function LinkElement({
  href,
  disabled,
  ...props
}: {
  href: string
  disabled?: boolean
  target?: string
  rel?: string
  // A Surface link keeps the div attributes and ref its props declare.
  ref?: React.Ref<HTMLAnchorElement> | React.Ref<HTMLDivElement>
} & (
  | Omit<React.ComponentProps<"a">, "href" | "ref">
  | Omit<React.ComponentProps<"div">, "ref">
)) {
  const Link = useLinkComponent()
  if (disabled || !Link)
    return (
      <elements.a
        {...props}
        href={disabled ? undefined : href}
        aria-disabled={disabled || undefined}
      />
    )
  return <Link {...props} href={href} />
}

function ArrowTip({ arrow }: { arrow: FloatArrow }) {
  // The tip shares the Surface background and tucks half under its edge.
  const edge = { top: "bottom", bottom: "top", left: "right", right: "left" }[
    arrow.side
  ]
  return (
    <span
      ref={arrow.ref}
      aria-hidden="true"
      data-composite-arrow={arrow.side}
      className="pointer-events-none absolute size-2.5 rotate-45 rounded-[2px] bg-inherit"
      style={{ ...arrow.style, [edge]: -4 }}
    />
  )
}

// The selected tab's fill slides between tabs. It reads positions after
// layout and writes them as variables, so resizing never re-renders React.
function TabIndicator() {
  const indicator = React.useRef<HTMLSpanElement>(null)
  const group = React.useContext(Selection)
  const selected = group?.values[0]
  React.useLayoutEffect(() => {
    // The tablist's own ref attaches after this child's layout effect runs.
    const mark = indicator.current
    const node = mark?.parentElement
    if (!node || !mark) return
    function place() {
      if (!node || !mark) return
      const tab = Array.from(
        node.querySelectorAll<HTMLElement>('[role="tab"][aria-selected="true"]')
      ).find((item) => item.closest('[role="tablist"]') === node)
      mark.style.opacity = tab ? "1" : "0"
      if (!tab) return
      mark.style.translate = tab.offsetLeft + "px " + tab.offsetTop + "px"
      mark.style.width = tab.offsetWidth + "px"
      mark.style.height = tab.offsetHeight + "px"
    }
    place()
    // Animate later moves only, never the first placement.
    const frame = requestAnimationFrame(() => {
      mark.dataset.ready = ""
    })
    const observer = new ResizeObserver(place)
    observer.observe(node)
    for (const child of node.children) observer.observe(child)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [selected])
  return (
    <span
      ref={indicator}
      aria-hidden="true"
      data-composite-indicator=""
      className={cn(
        "pointer-events-none absolute top-0 left-0 bg-surface-5 opacity-0 shadow-surface-5 data-ready:transition-[translate,width,height] data-ready:duration-popup data-ready:ease-out motion-reduce:transition-none",
        controlRadius
      )}
    />
  )
}

export const TextEffect = React.createContext<
  Pick<React.ComponentProps<typeof TextMotion>, "by" | "effect" | "trigger">
>({})
type TextTag =
  | "span"
  | "p"
  | "div"
  | "h1"
  | "h2"
  | "h3"
  | "h4"
  | "h5"
  | "h6"
  | "label"
  | "legend"
  | "output"
  | "strong"
  | "em"
  | "small"
  | "time"
  | "code"
  | "li"
  | "figcaption"
type TextProps = Omit<React.ComponentProps<"span">, "ref"> & {
  ref?: React.Ref<HTMLElement>
  as?: TextTag
  variant?: "metric" | "body" | "title" | "caption" | "label" | "subtitle"
  tone?: "default" | "muted" | "primary" | "success" | "destructive"
  align?: "start" | "center" | "end"
  /** Cut overflow to one line with an ellipsis. */
  truncate?: boolean
  /** Clamp to this many lines with an ellipsis. */
  lines?: number
  /** Tabular figures, for numbers that change in place. */
  numeric?: boolean
  dateTime?: string
  editable?: boolean
  /** Control whether the editor is open, for example from a Rename action. */
  editing?: boolean
  defaultEditing?: boolean
  onEditingChange?: (editing: boolean) => void
  multiline?: boolean
  maxLength?: number
  htmlFor?: string
  editLabel?: string
  placeholder?: string
  /** Return a message to block the commit and show it. */
  validate?: (value: string) => string | null | undefined
  onValueChange?: (value: string) => void
  /** Return a promise to keep the editor busy until it settles. A rejection keeps the draft. */
  onCommit?: (value: string) => void | Promise<unknown>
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
const tones = {
  default: cn("text-foreground"),
  muted: cn("text-muted-foreground"),
  primary: cn("text-primary"),
  success: cn("text-success-text"),
  destructive: cn("text-destructive-text"),
}
const alignments = {
  start: cn("text-start"),
  center: cn("text-center"),
  end: cn("text-end"),
}

function isThenable(value: unknown): value is PromiseLike<unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    "then" in value &&
    typeof value.then === "function"
  )
}

export function Text({
  as: Tag = "span",
  variant = "body",
  tone,
  align,
  truncate,
  lines,
  numeric,
  className,
  style,
  children,
  editable,
  editing,
  defaultEditing = false,
  onEditingChange,
  multiline,
  maxLength,
  editLabel,
  placeholder,
  validate,
  onValueChange,
  onCommit,
  onCancel,
  ref,
  ...props
}: TextProps) {
  const shape = useShape()
  const messages = useMessages()
  const effect = React.useContext(TextEffect)
  const [localEditing, setLocalEditing] = React.useState(defaultEditing)
  const open = editable ? (editing ?? localEditing) : false
  const [draft, setDraft] = React.useState("")
  const [wasOpen, setWasOpen] = React.useState(false)
  const [error, setError] = React.useState<string>()
  const [pending, setPending] = React.useState(false)
  const trigger = React.useRef<HTMLButtonElement>(null)
  const errorId = React.useId()
  const label = editLabel ?? messages.editText
  const saved = typeof children === "string" ? children : ""
  // Opening, including from a controlled prop, starts from the saved string.
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setDraft(saved)
      setError(undefined)
    }
  }
  if (editable && typeof children !== "string")
    warnOnce(
      "text-editable",
      "Text editable needs a single string child. Rich children stay read-only."
    )
  const selectEditor = React.useCallback(
    (node: HTMLInputElement | HTMLTextAreaElement | null) => {
      node?.select()
    },
    []
  )
  function setOpen(next: boolean) {
    if (editing === undefined) setLocalEditing(next)
    onEditingChange?.(next)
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
  function finish(value: string, refocus: boolean) {
    if (pending || !open) return
    if (value === saved) {
      setOpen(false)
      if (refocus) focusTrigger()
      return
    }
    const problem = validate?.(value)
    if (problem) {
      setError(problem)
      return
    }
    const result = onCommit?.(value)
    if (!isThenable(result)) {
      setOpen(false)
      if (refocus) focusTrigger()
      return
    }
    setPending(true)
    result.then(
      () => {
        setPending(false)
        setOpen(false)
        if (refocus) focusTrigger()
      },
      (reason: unknown) => {
        setPending(false)
        setError(reason instanceof Error ? reason.message : String(reason))
      }
    )
  }
  const typography = cn(
    roles[variant],
    tone && tones[tone],
    align && alignments[align],
    truncate && "truncate",
    numeric && "tabular-nums",
    className
  )
  const clamp: React.CSSProperties | undefined = lines
    ? {
        display: "-webkit-box",
        WebkitBoxOrient: "vertical",
        WebkitLineClamp: lines,
        overflow: "hidden",
      }
    : undefined
  let content = children
  if (editable && typeof children === "string") {
    const field = {
      "aria-label": label,
      "aria-invalid": error ? true : undefined,
      "aria-describedby": error ? errorId : undefined,
      "aria-busy": pending || undefined,
      readOnly: pending,
      placeholder: placeholder ?? messages.addText,
      maxLength,
      "data-composite-shape": shape,
      value: draft,
      className: cn(
        "[field-sizing:content] max-w-full min-w-[4ch] rounded-(--radius-mark) bg-transparent outline-2 outline-ring read-only:opacity-60",
        error && "outline-destructive",
        multiline && "w-full resize-none"
      ),
      onChange(
        event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
      ) {
        setDraft(event.currentTarget.value)
        setError(undefined)
        onValueChange?.(event.currentTarget.value)
      },
      onBlur(event: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) {
        finish(event.currentTarget.value, false)
      },
      onKeyDown(
        event: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>
      ) {
        if (event.nativeEvent.isComposing) return
        if (event.key === "Escape") {
          event.preventDefault()
          event.stopPropagation()
          if (pending) return
          setOpen(false)
          onCancel?.()
          focusTrigger()
        }
        if (event.key === "Enter" && !(multiline && event.shiftKey)) {
          event.preventDefault()
          finish(event.currentTarget.value, true)
        }
      },
    }
    content = !open ? (
      <button
        type="button"
        data-composite-shape={shape}
        ref={trigger}
        className={cn(
          "max-w-full cursor-text rounded-(--radius-mark) text-start wrap-anywhere transition-[background-color,box-shadow] duration-feedback hover:bg-hover hover:shadow-[0_0_0_0.25rem_var(--color-hover)] focus-visible:ring-2 focus-visible:ring-ring",
          !children.trim() && "text-muted-foreground"
        )}
        onClick={() => setOpen(true)}
      >
        {children.trim() ? children : placeholder || label}
      </button>
    ) : (
      <>
        {multiline ? (
          <textarea {...field} ref={selectEditor} rows={1} />
        ) : (
          <input {...field} ref={selectEditor} />
        )}
        {error && (
          <span
            id={errorId}
            role="alert"
            className="mt-1 block type-caption font-normal text-destructive-text"
          >
            {error}
          </span>
        )}
      </>
    )
  } else if (effect.effect && typeof children === "string")
    content = (
      <TextMotion {...effect} trigger={effect.trigger ?? "mount"}>
        {children}
      </TextMotion>
    )
  const Element = elements[Tag]
  return (
    <Element
      {...props}
      ref={ref}
      style={clamp ? { ...clamp, ...style } : style}
      className={typography}
    >
      {content}
    </Element>
  )
}

const iconSizes = {
  xs: cn("size-(--density-icon-12)"),
  sm: cn("size-(--density-icon-14)"),
  md: cn("size-(--density-icon-16)"),
  lg: cn("size-(--density-icon-18)"),
}
export function Icon({
  icon: Glyph,
  strokeWidth,
  size,
  tone,
  label,
  className,
  style,
  ...props
}: Omit<React.ComponentPropsWithoutRef<"svg">, "children"> & {
  icon: React.ComponentType<React.ComponentPropsWithoutRef<"svg">>
  /** Pixels, or a density step that follows the app's density. */
  size?: number | keyof typeof iconSizes
  tone?: keyof typeof tones
  label?: string
}) {
  const pixels = typeof size === "number" ? size : undefined
  const weight = strokeWidth ?? getAutoStrokeWidth(1.75, pixels || 16)
  return (
    <Glyph
      strokeWidth={weight}
      width={pixels ?? 16}
      height={pixels ?? 16}
      {...props}
      className={cn(
        typeof size === "string" && iconSizes[size],
        tone && tones[tone],
        className
      )}
      style={{
        width: pixels,
        height: pixels,
        // A control may size an implicit icon and supply its density stroke.
        strokeWidth: pixels === undefined ? strokeWidth : weight,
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
    /** Shown in the image's own box when the source is missing or fails. */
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
  onLoad,
  draggable,
  ref,
  ...props
}: ImageProps) {
  const curve = useShape(shape)
  const gesture = React.useContext(Gesture)
  const [state, setState] = React.useState<"loading" | "loaded" | "revealed">(
    "loading"
  )
  const [failed, setFailed] = React.useState(false)
  // A cached image is complete before hydration and needs no reveal.
  const checkCached = React.useCallback((node: HTMLImageElement | null) => {
    if (node?.complete && node.naturalWidth) setState("loaded")
  }, [])
  const merged = useMergedRef(ref, checkCached)
  const box = cn(
    "max-w-full",
    curve === "pill"
      ? "rounded-full"
      : "rounded-[var(--composite-inner,var(--radius-card))]",
    className
  )
  if ((failed || !(src || props.srcSet)) && fallback !== undefined)
    return (
      <span
        role={alt ? "img" : undefined}
        aria-label={alt || undefined}
        aria-hidden={alt ? undefined : true}
        data-composite-shape={curve}
        className={cn(
          "inline-grid place-items-center overflow-hidden bg-muted text-muted-foreground",
          box
        )}
        style={{
          aspectRatio: ratio,
          width: props.width,
          height: props.height,
          ...style,
        }}
      >
        {fallback}
      </span>
    )
  return (
    <img
      {...props}
      ref={merged}
      alt={alt}
      draggable={draggable ?? (gesture ? false : undefined)}
      data-composite-shape={curve}
      data-loading={state === "loading" ? "" : undefined}
      src={src}
      style={{
        objectFit: fit,
        objectPosition: position,
        aspectRatio: ratio,
        ...style,
      }}
      className={cn(
        "data-loading:bg-muted",
        state === "revealed" &&
          "animate-in duration-popup fade-in-60 motion-reduce:animate-none",
        box
      )}
      onLoad={(event) => {
        setState((current) => (current === "loading" ? "revealed" : current))
        onLoad?.(event)
      }}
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
  value?: string | readonly string[]
  defaultValue?: string | readonly string[]
  onValueChange?: (ids: string[]) => void
  /** Pressing the selected item of a single Group clears it. */
  allowEmpty?: boolean
  min?: number
  max?: number
  /** Tabs only. Automatic selects a tab as soon as it receives focus. */
  activation?: "manual" | "automatic"
  /** Single and multiple only. Arrow keys move between items with one tab stop. */
  roving?: boolean
}
const Selection = React.createContext<{
  values: readonly string[]
  select: (id: string) => void
  scope: string
  roving: boolean
  focusId?: string
  setFocusId: (id: string) => void
  automatic: boolean
  tabs?: {
    list: React.RefObject<HTMLDivElement | null>
    tabId: (id: string) => string
    panelId: (id: string) => string
  }
} | null>(null)

function toIds(value: string | readonly string[] | undefined) {
  return value === undefined
    ? undefined
    : typeof value === "string"
      ? [value]
      : value
}

function getEnabledItems(scope: string, within?: Element) {
  const root = within ?? document
  return Array.from(
    root.querySelectorAll<HTMLElement>(
      '[data-composite-group="' +
        scope +
        '"]:not(:disabled, [aria-disabled="true"], [hidden])'
    )
  )
}

export function Group({
  selection,
  value: controlled,
  defaultValue,
  children,
  onValueChange,
  allowEmpty,
  min,
  max,
  activation = "manual",
  roving = true,
}: GroupProps) {
  const prefix = React.useId()
  const list = React.useRef<HTMLDivElement>(null)
  const value = toIds(controlled)
  const [local, setLocal] = React.useState(() => toIds(defaultValue) ?? [])
  const [focusId, setFocusId] = React.useState<string>()
  const repaired = React.useRef<string>(undefined)
  const mode = selection === "tabs" ? "single" : selection
  const values = React.useMemo(() => {
    const ids = value ?? local
    return mode === "single" ? ids.slice(0, 1) : ids
  }, [value, local, mode])
  // The active item can disappear or become disabled. Uncontrolled tabs
  // repair themselves; controlled tabs are asked once per missing ID.
  React.useLayoutEffect(() => {
    if (selection !== "tabs" || !list.current) return
    const buttons = getEnabledTabs(list.current)
    if (buttons.some((button) => button.dataset.compositeId === values[0]))
      return
    const first = buttons[0]?.dataset.compositeId
    if (first === undefined) return
    if (value === undefined) setLocal([first])
    else if (repaired.current !== values[0]) {
      repaired.current = values[0]
      onValueChange?.([first])
    }
  }, [selection, value, values, children, onValueChange])
  // One tab stop for a roving group: the focused, selected or first item.
  React.useLayoutEffect(() => {
    if (!selection || selection === "tabs" || !roving) return
    const items = getEnabledItems(prefix)
    const ids = items.map((item) => item.dataset.compositeId)
    if (focusId !== undefined && ids.includes(focusId)) return
    const next =
      ids.find((id) => id !== undefined && values.includes(id)) ?? ids[0]
    if (next !== undefined && next !== focusId) setFocusId(next)
  }, [selection, roving, prefix, focusId, values, children])
  const select = React.useCallback(
    (id: string) => {
      if (!mode) return
      const next = changeSelection(values, id, mode, { allowEmpty, min, max })
      if (next.join("\u0000") === values.join("\u0000")) return
      if (value === undefined) setLocal(next)
      onValueChange?.(next)
    },
    [mode, values, value, onValueChange, allowEmpty, min, max]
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
    return {
      values,
      select,
      tabs,
      scope: prefix,
      roving: roving && selection !== "tabs",
      focusId,
      setFocusId,
      automatic: activation === "automatic",
    }
  }, [selection, values, select, prefix, roving, focusId, activation])
  React.useEffect(() => {
    if (selection === "tabs" && !list.current)
      warnOnce(
        "group-tablist",
        'Group selection="tabs" needs one Surface role="tablist" around its Buttons.'
      )
  }, [selection])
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
  return target
}

function navigateGroup(event: React.KeyboardEvent<HTMLElement>, scope: string) {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey)
    return
  const items = getEnabledItems(scope, event.currentTarget.ownerDocument.body)
  const index = getRovingIndex(
    event.key,
    items.indexOf(event.currentTarget),
    items.length,
    getComputedStyle(event.currentTarget).direction === "rtl"
  )
  const target = index === undefined ? undefined : items[index]
  if (!target) return
  event.preventDefault()
  target.focus()
}

type ButtonProps = Omit<React.ComponentProps<typeof Control>, "className"> &
  Pick<React.ComponentProps<"a">, "target" | "rel" | "download"> &
  Shape & {
    className?: React.ComponentProps<typeof Control>["className"]
    href?: string
    itemId?: string
    /** A toggle state outside a Group. */
    pressed?: boolean
    /** Keep the width, show a spinner and ignore presses. */
    loading?: boolean
    /** Receives the itemId, the same as a ContextMenu action. */
    onPress?: (itemId?: string) => void
  }
export function Button({
  href,
  target,
  rel,
  download,
  itemId,
  pressed: toggled,
  loading,
  onPress,
  onClick,
  onKeyDown,
  onFocus,
  shape,
  className,
  children,
  ...props
}: ButtonProps) {
  const group = React.useContext(Selection)
  const messages = useMessages()
  const curve = useShape(shape)
  const tabs = group?.tabs
  const isTab = tabs !== undefined && itemId !== undefined
  const inGroup = group !== null && itemId !== undefined
  const pressed = inGroup ? group.values.includes(itemId) : toggled
  const roving = inGroup && group.roving
  const look = cn(
    pressed && (isTab ? "text-foreground" : "bg-accent text-accent-foreground"),
    isTab && "relative",
    loading && "relative",
    curve === "pill" ? "rounded-full" : controlRadius
  )
  return (
    <Control
      type={href === undefined ? "button" : undefined}
      {...props}
      {...(href !== undefined
        ? {
            role: props.role ?? "link",
            render: (
              <LinkElement
                href={href}
                disabled={props.disabled}
                target={target}
                rel={rel}
                download={download}
              />
            ),
            nativeButton: false,
          }
        : {})}
      data-composite-id={itemId}
      data-composite-group={inGroup ? group.scope : undefined}
      data-composite-shape={curve}
      data-selected={pressed ? "" : undefined}
      data-loading={loading ? "" : undefined}
      aria-busy={loading || undefined}
      onFocus={(event) => {
        onFocus?.(event)
        if (roving) group.setFocusId(itemId)
      }}
      onKeyDown={(event) => {
        onKeyDown?.(event)
        if (isTab && event.key !== "Tab") {
          const target = navigateTabs(event)
          const next = target?.dataset.compositeId
          if (group?.automatic && next !== undefined) group.select(next)
        } else if (roving && group) navigateGroup(event, group.scope)
      }}
      {...(isTab
        ? {
            id: tabs.tabId(itemId),
            role: "tab",
            "aria-selected": pressed,
            "aria-controls": tabs.panelId(itemId),
            tabIndex: pressed ? 0 : -1,
          }
        : {
            "aria-pressed": pressed ?? props["aria-pressed"],
            tabIndex: roving
              ? group.focusId === itemId
                ? 0
                : -1
              : props.tabIndex,
          })}
      className={
        typeof className === "function"
          ? (state) => cn(look, className(state))
          : cn(look, className)
      }
      onClick={(event) => {
        if (loading) {
          event.preventDefault()
          return
        }
        onClick?.(event)
        if (event.defaultPrevented) return
        if (itemId !== undefined) group?.select(itemId)
        onPress?.(itemId)
      }}
    >
      {loading ? (
        <>
          {/* Transparent, not hidden, so the label still names the button. */}
          <span className="inline-flex items-center justify-center gap-[inherit] opacity-0">
            {children}
          </span>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 m-auto size-4 animate-spin rounded-full border-2 border-current border-e-transparent motion-reduce:animate-[spin_1.5s_linear_infinite]"
          />
          <span className="sr-only">{messages.loading}</span>
        </>
      ) : (
        children
      )}
    </Control>
  )
}

type FieldProps = {
  /** Visible hint under the control, linked by aria-describedby. */
  description?: React.ReactNode
  /** Visible error under the control. Marks it invalid. */
  error?: React.ReactNode
}
type PhoneDetails = { e164: string; countryCode?: string }
type EditorProps = Shape &
  FieldProps &
  Omit<
    React.InputHTMLAttributes<HTMLInputElement> &
      React.TextareaHTMLAttributes<HTMLTextAreaElement>,
    "children" | "value" | "defaultValue" | "onChange" | "type" | "size"
  > & {
    ref?: React.Ref<HTMLInputElement | HTMLTextAreaElement>
    start?: React.ReactNode
    end?: React.ReactNode
    multiline?: boolean
    resizable?: boolean
    label: string
    size?: "sm" | "default" | "lg"
    value?: string
    defaultValue?: string
    /** Phone fields add the E.164 number and country code. */
    onValueChange?: (value: string, details?: PhoneDetails) => void
    onChange?: React.ChangeEventHandler<HTMLInputElement | HTMLTextAreaElement>
    invalid?: boolean
    type?: React.HTMLInputTypeAttribute
  }
type ChoiceProps = FieldProps & {
  label: string
  /** Toggles only. Keep the label for assistive technology and hide its text. */
  hideLabel?: boolean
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
  ref?: React.Ref<HTMLElement>
  checked?: boolean
  defaultChecked?: boolean
  indeterminate?: boolean
  onCheckedChange?: (checked: boolean) => void
  value?: string
}
type Option =
  | string
  | { label: React.ReactNode; value: string; disabled?: boolean }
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
  placeholder?: string
  size?: "sm" | "default"
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
}

function toOption(option: Option) {
  return typeof option === "string"
    ? { label: option, value: option, disabled: false }
    : option
}

function useField(
  { description, error, invalid }: FieldProps & { invalid?: boolean },
  describedBy?: string
) {
  const id = React.useId()
  const ids = [
    describedBy,
    description ? id + "-description" : undefined,
    error ? id + "-error" : undefined,
  ].filter(Boolean)
  return {
    describedBy: ids.length ? ids.join(" ") : undefined,
    invalid: invalid || Boolean(error) || undefined,
    wrap(control: React.ReactNode) {
      if (!description && !error) return control
      return (
        <div className="flex min-w-0 flex-col gap-1.5">
          {control}
          {description && (
            <span
              id={id + "-description"}
              className="type-caption text-muted-foreground"
            >
              {description}
            </span>
          )}
          {error && (
            <span
              id={id + "-error"}
              className="type-caption text-destructive-text"
            >
              {error}
            </span>
          )}
        </div>
      )
    },
  }
}

export function Input(
  props: (EditorProps & PhoneOptions) | ToggleProps | RadioProps | SelectProps
) {
  if ("options" in props)
    return props.type === "select" ? (
      <SelectField {...props} />
    ) : (
      <RadioField {...props} />
    )
  if (isToggle(props)) return <ToggleField {...props} />
  return <EditorField {...props} />
}

function RadioField({
  type,
  label,
  options,
  invalid,
  orientation = "vertical",
  onValueChange,
  description,
  error,
  hideLabel,
  className,
  ...group
}: RadioProps) {
  const field = useField(
    { description, error, invalid },
    group["aria-describedby"]
  )
  return field.wrap(
    <RadioGroup
      {...group}
      aria-label={label}
      aria-invalid={field.invalid}
      aria-describedby={field.describedBy}
      aria-orientation={orientation}
      className={cn(
        orientation === "horizontal" && "flex w-auto flex-row flex-wrap gap-4",
        className
      )}
      onValueChange={(value) => {
        if (typeof value === "string") onValueChange?.(value)
      }}
    >
      {options.map(toOption).map((option) => (
        <label key={option.value} className="flex items-center gap-2 type-body">
          <RadioGroupItem
            value={option.value}
            disabled={group.disabled || option.disabled}
          />
          {option.label}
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
  invalid,
  onValueChange,
  description,
  error,
  hideLabel,
  ...select
}: SelectProps) {
  const field = useField(
    { description, error, invalid },
    select["aria-describedby"]
  )
  const items = options.map(toOption)
  const { ref, id, size, className, value, defaultValue, ...root } = select
  return field.wrap(
    <Select
      {...root}
      items={items}
      value={value}
      defaultValue={defaultValue}
      onValueChange={(next) => {
        if (typeof next === "string") onValueChange?.(next)
      }}
    >
      <SelectTrigger
        ref={ref}
        id={id}
        size={size}
        aria-label={label}
        aria-invalid={field.invalid}
        aria-describedby={field.describedBy}
        className={cn("w-full", className)}
      >
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {items.map((option) => (
          <SelectItem
            key={option.value}
            value={option.value}
            disabled={option.disabled}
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
  invalid,
  description,
  error,
  className,
  ...toggle
}: ToggleProps) {
  const shape = useShape()
  const field = useField(
    { description, error, invalid },
    toggle["aria-describedby"]
  )
  const Control = type === "switch" ? Switch : Checkbox
  const control = (
    <Control
      {...toggle}
      className={hideLabel ? className : undefined}
      data-composite-shape={type === "checkbox" ? shape : undefined}
      aria-label={hideLabel ? label : undefined}
      aria-invalid={field.invalid}
      aria-describedby={field.describedBy}
    />
  )
  if (hideLabel) return field.wrap(control)
  return field.wrap(
    <label
      className={cn(
        "inline-flex items-center gap-2 type-body has-disabled:cursor-not-allowed has-disabled:opacity-60",
        className
      )}
    >
      {control}
      {label}
    </label>
  )
}

function isToggle(
  props: (EditorProps & PhoneOptions) | ToggleProps
): props is ToggleProps {
  return props.type === "switch" || props.type === "checkbox"
}

function EditorField(props: EditorProps & PhoneOptions) {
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
  function report(next: string, code = selected?.code) {
    onValueChange?.(next, { e164: toE164(code, next), countryCode: code })
  }

  function changeCountry(code: string) {
    if (countryCode === undefined) setCode(code)
    onCountryCodeChange?.(code)
    const nextMask =
      countryCodes?.find((option) => option.code === code)?.mask ?? mask
    const next = nextMask ? formatPhone(display, nextMask).value : display
    if (next !== display && value === undefined) setDraft(next)
    report(next, code)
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
          report(field.value)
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

const fieldHeights = {
  sm: cn("h-(--density-28) [--composite-field-height:var(--density-28)]"),
  default: cn("[--composite-field-height:var(--density-36)]"),
  lg: cn(
    "h-(--density-40) [--composite-field-height:var(--density-40)] md:text-base"
  ),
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
  ref,
  ...props
}: EditorProps & { inputRef?: React.RefObject<HTMLInputElement | null> }) {
  const curve = useShape(shape)
  const input = React.useRef<HTMLInputElement>(null)
  const textarea = React.useRef<HTMLTextAreaElement>(null)
  const inputRefs = useMergedRef(inputRef ?? input, ref)
  const textareaRefs = useMergedRef(textarea, ref)
  const isMultiline = multiline || type === "textarea"
  const number = !isMultiline && type === "number"
  const resize = isMultiline && resizable && !props.disabled
  const field = useField(
    { description, error, invalid },
    props["aria-describedby"]
  )
  // Keep the first line in the same control-height row as both addons.
  const addon = cn(
    "h-(--composite-field-height) shrink-0 self-start py-0 text-base leading-(--type-input-leading) md:text-(length:--type-input-size)",
    props.disabled && "cursor-not-allowed"
  )
  const common = {
    ...props,
    "aria-label": label,
    "aria-invalid": field.invalid,
    "aria-describedby": field.describedBy,
    className: cn(
      "min-w-0 leading-(--type-input-leading) not-focus:caret-transparent read-only:caret-transparent",
      "[:has(>[data-align=inline-end])>&]:pe-(--density-8) [:has(>[data-align=inline-start])>&]:ps-(--density-8)",
      number &&
        "[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none",
      resize && !end && "pe-(--density-24)",
      isMultiline && "py-[calc((var(--composite-field-height)-1lh)/2)]"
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
  return field.wrap(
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
        fieldHeights[size],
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
        <InputGroupTextarea {...common} ref={textareaRefs} />
      ) : number ? (
        // Composite owns the steppers and calls stepUp on a native number
        // input. InputGroupInput would nest a second NumberField here.
        <InputPrimitive
          {...common}
          ref={inputRefs}
          type="number"
          data-slot="input-group-control"
          className={cn(
            "cn-input cn-input-group-input w-full flex-1 outline-none placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:text-muted-foreground",
            common.className
          )}
        />
      ) : (
        <InputGroupInput {...common} type={type} ref={inputRefs} />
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
