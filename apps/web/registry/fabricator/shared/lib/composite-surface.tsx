"use client"

import * as React from "react"
import { cn } from "cn"

import {
  type FloatArrow,
  Frame,
  LinkElement,
  type ShapeName,
  toElement,
} from "@/registry/bases/__base__/lib/composite-frame"
import {
  Selection,
  useSelected,
} from "@/registry/bases/__base__/lib/composite-selection"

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

export type SurfaceProps = Omit<React.ComponentProps<"div">, "onClick"> & {
  as?: SurfaceTag
  shape?: ShapeName
  /** The itemId of the tab Button that shows this panel. */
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
  align?: keyof typeof alignments
  justify?: keyof typeof justifications
  /** Spacing units, as every distance here. */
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
  onPress?(itemId?: string): void
  onClick?: React.MouseEventHandler<HTMLElement>
  disabled?: boolean
}

const alignments = {
  start: "items-start",
  center: "items-center",
  end: "items-end",
  stretch: "items-stretch",
  baseline: "items-baseline",
}
const justifications = {
  start: "justify-start",
  center: "justify-center",
  end: "justify-end",
  stretch: "justify-stretch",
  "space-between": "justify-between",
  "space-around": "justify-around",
  "space-evenly": "justify-evenly",
}
const levels = [
  "bg-surface-0 shadow-none",
  "bg-surface-1 shadow-surface-1",
  "bg-surface-2 shadow-surface-2",
  "bg-surface-3 shadow-surface-3",
  "bg-surface-4 shadow-surface-4",
  "bg-surface-5 shadow-surface-5",
  "bg-surface-6 shadow-surface-6",
  "bg-surface-7 shadow-surface-7",
  "bg-surface-8 shadow-surface-8",
]
// A pressable Surface lifts one step under the pointer.
const hovers = [
  "hover:bg-surface-1",
  "hover:bg-surface-2",
  "hover:bg-surface-3",
  "hover:bg-surface-4",
  "hover:bg-surface-5",
  "hover:bg-surface-6",
  "hover:bg-surface-7",
  "hover:bg-surface-8",
  "hover:bg-surface-8",
]

/**
 * A layer: layout, spacing, elevation and corners. Without a level it only
 * arranges. It turns into a button with onPress and a link with href.
 */
export function Surface(props: SurfaceProps) {
  return props.itemId === undefined && props.panelFor === undefined ? (
    <Layer {...props} />
  ) : (
    <GroupedLayer {...props} />
  )
}

function GroupedLayer(props: SurfaceProps) {
  const group = React.useContext(Selection)
  const selected = useSelected(group, props.panelFor ?? props.itemId)
  return <Layer {...props} selected={selected} />
}

function Layer({
  as = "div",
  shape,
  panelFor,
  keepMounted = true,
  invert = false,
  level = invert ? 1 : undefined,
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
  hidden,
  className,
  style,
  children,
  selected = false,
  ...props
}: SurfaceProps & { selected?: boolean }) {
  const parent = React.useContext(Frame)
  const group = React.useContext(Selection)
  const curve = shape ?? parent.shape
  const isNested = curve === parent.shape
  const inset = isNested ? parent.inset : 0
  const offset = isNested ? parent.offset : 0
  // Nested corners subtract the smaller inset so they never overshoot.
  const ownInset = Math.min(
    paddingX ?? padding ?? Infinity,
    paddingY ?? padding ?? Infinity
  )
  const hasInset = Number.isFinite(ownInset)
  const innerInset = inset + (hasInset ? ownInset : 0)
  const inverted = invert !== parent.inverted
  const hasColumns = Boolean(columns)
  const frame = React.useMemo(
    () => ({ shape: curve, inset: innerInset, offset, inverted, hasColumns }),
    [curve, innerInset, offset, inverted, hasColumns]
  )

  const isRow = direction === "row"
  const Track = props.role === "tablist" ? group?.tabs?.Track : undefined
  const tabs = panelFor === undefined ? undefined : group?.tabs
  const isHidden = tabs ? !selected : hidden
  const isPressable = href !== undefined || onPress !== undefined
  const isSelected = selected && !tabs

  // Numbers reach the classes as variables, so a class of yours, responsive
  // ones included, still wins over the prop.
  const variables: Record<string, number | string> = {
    // The distance to the outermost corner, for this layer and what it holds.
    "--composite-outer": inset,
    "--composite-inset": innerInset,
    "--composite-offset": offset + "px",
  }
  function has(
    name: `--composite-${string}`,
    value: number | string | undefined
  ) {
    if (value === undefined) return false
    variables[name] = value
    return true
  }
  const shared = {
    ...props,
    hidden: isHidden,
    "data-shape": shape === parent.shape ? undefined : shape,
    "data-level": level,
    "data-composite-id": itemId,
    "data-composite-theme": invert
      ? inverted
        ? "inverse"
        : "normal"
      : undefined,
    "data-selected": isSelected ? "" : undefined,
    className: cn(
      "relative min-w-0",
      isHidden
        ? "hidden!"
        : columns
          ? "grid"
          : isRow
            ? "flex"
            : "flex flex-col",
      wrap && "flex-wrap",
      columns === "auto"
        ? has("--composite-column", minColumnWidth) &&
            "grid-cols-[repeat(auto-fill,minmax(min(100%,calc(var(--composite-column)*--spacing(1))),1fr))]"
        : has("--composite-columns", columns) &&
            "grid-cols-[repeat(var(--composite-columns),minmax(0,1fr))]",
      has("--composite-span", span) &&
        "col-[span_var(--composite-span)/span_var(--composite-span)]",
      has("--composite-row-span", rowSpan) &&
        "row-[span_var(--composite-row-span)/span_var(--composite-row-span)]",
      align && alignments[align],
      justify && justifications[justify],
      has("--composite-p", padding) &&
        "p-[calc(var(--composite-p)*--spacing(1))]",
      has("--composite-px", paddingX) &&
        "px-[calc(var(--composite-px)*--spacing(1))]",
      has("--composite-py", paddingY) &&
        "py-[calc(var(--composite-py)*--spacing(1))]",
      has("--composite-gap", gap) &&
        "gap-[calc(var(--composite-gap)*--spacing(1))]",
      clip && "overflow-hidden",
      // What is left is all it takes, so a Scroll inside has an end to reach.
      grow && "min-h-0 flex-1",
      // A column that is short of height takes it from the list that scrolls,
      // and not from what is above and below it.
      !isRow &&
        !columns &&
        "[:where(&>[data-slot=composite-scroll])]:shrink-9999 [:where(&>[data-slot=composite-scroll][data-axis=x])]:shrink-0",
      fill && "size-full",
      divide &&
        (isRow && !columns
          ? "divide-x divide-border"
          : "divide-y divide-border"),
      // A track wraps its controls from the inside out. Any other layer starts
      // at the card corner and subtracts each inset once, even through Traits.
      Track
        ? has("--composite-hug", hasInset ? ownInset : 0) &&
            "isolate rounded-[calc(var(--radius-control)+var(--composite-hug)*--spacing(1))] [--composite-control:initial] [--composite-inner:var(--radius-control)]"
        : "rounded-[max(var(--radius-mark),calc(var(--radius-card)-var(--composite-outer)*--spacing(1)-var(--composite-offset)))] [--composite-inner:max(var(--radius-mark),calc(var(--radius-card)-var(--composite-inset)*--spacing(1)-var(--composite-offset)))]",
      // A control tightens to stay concentric only while the gap is smaller
      // than its corner. Past that nobody reads the two curves together.
      !Track &&
        hasInset &&
        "[--composite-control:max(var(--composite-inner),calc((var(--composite-inset)-var(--composite-outer))*--spacing(1)))]",
      // A clipped Surface without padding cuts its own corners, so edge-to-edge
      // children such as a cover Image stay square.
      clip && !hasInset && "[--composite-inner:0px]",
      curve === "pill" && "rounded-full",
      // A fill brings the text colour that reads on it, whatever is around.
      level !== undefined && ["text-foreground", levels[level]],
      // Contrast themes drop the shadow and the fill that set it apart.
      level && "forced-colors:outline-1 forced-colors:outline-solid",
      isPressable &&
        "cursor-pointer text-start transition-[background-color,box-shadow,scale] duration-feedback ease-feedback outline-none select-none focus-visible:ring-1 focus-visible:ring-ring active:not-aria-disabled:scale-[calc(1-(1-var(--motion-press-scale))/3)] aria-disabled:cursor-not-allowed aria-disabled:opacity-50",
      isPressable &&
        !disabled &&
        (level === undefined ? "hover:bg-hover" : hovers[level]),
      isSelected &&
        "ring-2 ring-ring focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-background forced-colors:outline-2 forced-colors:outline-[Highlight] forced-colors:outline-solid",
      className
    ),
    style: { ...variables, ...style },
  }
  const content = (
    <>
      {Track && <Track />}
      {parent.arrow && <ArrowTip arrow={parent.arrow} />}
      {isHidden && !keepMounted ? null : tabs ? (
        // What a panel holds is no tab, whatever its itemId.
        <Selection.Provider value={null}>{children}</Selection.Provider>
      ) : (
        children
      )}
    </>
  )
  function press(event: React.MouseEvent<HTMLElement>) {
    if (disabled) return event.preventDefault()
    onClick?.(event)
    if (event.defaultPrevented) return
    if (itemId !== undefined) group?.select(itemId)
    onPress?.(itemId)
  }

  const Element = toElement(onPress ? "button" : as)
  return (
    <Frame.Provider value={frame}>
      {href === undefined ? (
        <Element
          data-slot="composite-surface"
          {...shared}
          {...(onPress && {
            type: "button",
            "aria-pressed":
              group && itemId !== undefined ? selected : undefined,
            "aria-disabled": disabled || undefined,
          })}
          {...(as === "fieldset" && !onPress && { disabled })}
          {...(Track && {
            "data-fluid-hover": "",
            "aria-orientation":
              props["aria-orientation"] ?? (isRow ? undefined : "vertical"),
          })}
          {...(tabs &&
            panelFor !== undefined && {
              id: tabs.panelId(panelFor),
              role: "tabpanel",
              "aria-labelledby": tabs.tabId(panelFor),
              tabIndex: 0,
            })}
          onClick={onPress ? press : onClick}
        >
          {content}
        </Element>
      ) : (
        <LinkElement
          data-slot="composite-surface"
          {...shared}
          href={href}
          disabled={disabled}
          target={target}
          rel={rel}
          onClick={press}
        >
          {content}
        </LinkElement>
      )}
    </Frame.Provider>
  )
}

// The tip shares the Surface's fill and tucks half under its edge. Without a
// fill to share, as in contrast themes, it would only cut into that edge.
const edges = { top: "bottom", bottom: "top", left: "right", right: "left" }
function ArrowTip({ arrow }: { arrow: FloatArrow }) {
  return (
    <span
      ref={arrow.ref}
      aria-hidden="true"
      data-slot="composite-float-arrow"
      data-side={arrow.side}
      className="pointer-events-none absolute size-2.5 rotate-45 rounded-[2px] bg-inherit forced-colors:hidden"
      style={{ ...arrow.style, [edges[arrow.side]]: -4 }}
    />
  )
}
