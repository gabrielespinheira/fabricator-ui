"use client"

import * as React from "react"
import { cn } from "cn"

import {
  corners,
  type FloatArrow,
  Frame,
  type FrameValue,
  getLayerCorner,
  LinkElement,
  nestCorner,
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
  /** Unset, the parts of a row share its middle and those of a column its width. */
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
  const inverted = invert !== parent.inverted
  const hasColumns = Boolean(columns)
  const isRow = direction === "row"
  const Track = props.role === "tablist" ? group?.tabs?.Track : undefined
  const tabs = panelFor === undefined ? undefined : group?.tabs
  const isHidden = tabs ? !selected : hidden
  const isPressable = href !== undefined || onPress !== undefined
  const isSelected = selected && !tabs

  // Corners of two shapes don't nest.
  const around = curve === parent.shape ? parent.edge : undefined
  // They subtract the smaller inset, so they never overshoot.
  const ownInset = Math.min(
    paddingX ?? padding ?? Infinity,
    paddingY ?? padding ?? Infinity
  )
  const hasInset = Number.isFinite(ownInset)
  const inset = hasInset ? ownInset : 0
  const isPainted = level !== undefined || Boolean(clip)
  /** A row of a list, which only shows under the pointer or selected. */
  const isItem = isPressable && !isPainted && hasInset
  const hug = `calc(${corners.control} + ${inset}*var(--composite-unit))`
  const corner = Track
    ? // A track wraps its controls from the inside out.
      hug
    : isItem
      ? nestCorner(around, corners.control)
      : // So does a layer that holds things as close as a menu does.
        isPainted && inset > 0 && inset <= 1
        ? nestCorner(around, hug)
        : getLayerCorner(around)
  // Without an edge of its own, a layer only adds to the way to the one around.
  const hasEdge = isPainted || isPressable || Boolean(Track)
  const divided = divide ? (isRow && !columns ? "row" : "column") : undefined
  const frame = React.useMemo<FrameValue>(
    () => ({
      shape: curve,
      edge: hasEdge
        ? { corner, inset, offset: 0 }
        : around && { ...around, inset: around.inset + inset },
      corner,
      inverted,
      hasColumns,
      divided,
    }),
    [curve, hasEdge, corner, inset, around, inverted, hasColumns, divided]
  )

  // Numbers reach the classes as variables, so a class of yours, responsive
  // ones included, still wins over the prop.
  const variables: Record<string, number | string> = {
    "--composite-corner": corner,
  }
  if (hasEdge || (around && hasInset)) {
    // A clipped Surface without padding cuts its own corners, so edge-to-edge
    // children such as a cover Image stay square.
    const inner =
      clip && !hasInset ? "0px" : nestCorner(frame.edge, corners.control)
    variables["--composite-inner"] = inner
    variables["--composite-control"] = hasInset ? inner : "initial"
  } else if (parent.edge && !around) {
    variables["--composite-inner"] = "initial"
    variables["--composite-control"] = "initial"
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
      "relative min-w-0 [--composite-unit:--spacing(1)]",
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
      // A hairline between the parts of a row takes its whole height.
      align
        ? alignments[align]
        : isRow && !columns && !divided && "items-center",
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
      divided &&
        (divided === "row"
          ? "divide-x divide-border"
          : "divide-y divide-border"),
      Track && "isolate",
      // The parts of a divided layer meet along straight hairlines, and share
      // its corners at both ends.
      parent.divided === "row"
        ? "rounded-none first:rounded-s-(--composite-corner) last:rounded-e-(--composite-corner)"
        : parent.divided === "column"
          ? "rounded-none first:rounded-t-(--composite-corner) last:rounded-b-(--composite-corner)"
          : "rounded-(--composite-corner)",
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
      isSelected && [
        "forced-colors:outline-2 forced-colors:outline-[Highlight] forced-colors:outline-solid",
        // A row fills, as a selected Button does. A card or a photo hides that.
        isItem
          ? "bg-active hover:bg-active"
          : "ring-2 ring-ring focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
      ],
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
