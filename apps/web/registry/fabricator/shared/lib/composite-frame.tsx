"use client"

// The corners and colours a Surface passes down, and the elements every part
// can render as.
import * as React from "react"
import { cn } from "cn"

import {
  MotionSpeed,
  useLinkComponent,
} from "@/registry/bases/__base__/lib/composite-context"

/**
 * What a Trait passes on to its element: a ref, a style, an id, ARIA and data
 * attributes, and events. Yours run first, and `preventDefault` refuses what
 * the Trait does with one. `Own` names the props it answers itself. Traits
 * move things with pointer events, so the browser's drag events never fire.
 */
export type ElementProps<Own extends PropertyKey = never> = Omit<
  React.HTMLAttributes<HTMLElement>,
  Own | "children" | "className" | `onDrag${string}` | `onDrop${string}`
> & { ref?: React.Ref<HTMLElement> }

/**
 * Without the props an app left undefined, as a component that passes its own
 * on does. They would take the place of the Trait's.
 */
export function getSetProps<T extends object>(props: T) {
  return Object.fromEntries(
    Object.entries(props).filter(([, value]) => value !== undefined)
  ) as T
}

export type ShapeName = "rounded" | "squircle" | "pill"

/** Geometry a Float hands to the first Surface it paints, so the arrow shares its fill. */
export type FloatArrow = {
  ref: (node: HTMLElement | null) => void
  style: React.CSSProperties
  side: "top" | "bottom" | "left" | "right"
}

/** The nearest edge that shows, and how far in from it something is. */
export type Edge = {
  /** Its corner, as a CSS length. */
  corner: string
  /** In spacing units. */
  inset: number
  /** On top of the inset, in pixels. */
  offset: number
}

export type FrameValue = {
  /** From a `shape` prop above. Without one, the page's shape applies. */
  shape?: ShapeName
  /** Missing on a page, where nothing around has a corner to follow. */
  edge?: Edge
  /** The nearest Surface's own corner, whether or not its edge shows. */
  corner?: string
  inverted: boolean
  /** Whether the nearest Surface is a grid, whose columns set every width. */
  hasColumns?: boolean
  /** The direction in which hairlines split the nearest Surface into parts. */
  divided?: "row" | "column"
  arrow?: FloatArrow
}

export const Frame = React.createContext<FrameValue>({ inverted: false })

export const corners = {
  card: "var(--radius-card)",
  container: "var(--radius-surface)",
  control: "var(--radius-control)",
}

/**
 * Two edges share a centre while the gap between them is narrower than the
 * corner around. Past that nobody reads the curves together, so the inner one
 * has its own.
 */
export function nestCorner(edge: Edge | undefined, own: string) {
  if (!edge) return own
  const { corner, inset, offset } = edge
  const gap = [
    inset > 0 && `${inset}*var(--composite-unit)`,
    offset > 0 && `${offset}px`,
  ]
    .filter(Boolean)
    .join(" + ")
  if (!gap) return corner
  return `max(var(--radius-mark),${corner} - (${gap}),min(${own},${gap}))`
}

/** A layer's corner: a card's on a page and a container's inside a card. */
export function getLayerCorner(edge?: Edge) {
  const isClose = edge && edge.inset * 4 + edge.offset <= 16
  return nestCorner(edge, isClose ? corners.container : corners.card)
}

/**
 * The corner of a Trait's own box, so that a ring or a tint on it hugs the
 * layer inside. An element of yours has its own.
 */
export function useTraitCorner(render?: React.ReactElement) {
  const { edge } = React.useContext(Frame)
  if (render) return
  const style: Record<string, string> = {
    "--composite-corner": getLayerCorner(edge),
  }
  return { className: cn("rounded-(--composite-corner)"), style }
}

/** An explicit shape, from the part's own prop or a Surface above it. */
export function useShape(shape?: ShapeName) {
  const parent = React.useContext(Frame)
  return shape ?? parent.shape
}

/** The nearest Surface's shape and local theme, for layers portalled out of it. */
export function useFrameScope() {
  const { shape, inverted } = React.useContext(Frame)
  return { shape, inverted }
}

/** The speed and shape around a trigger, which its popup's portal would lose. */
export function usePopupScope() {
  return {
    "data-motion": React.useContext(MotionSpeed),
    "data-shape": useShape(),
  }
}

/** What a layer starts with. In a portal it has no edge around to follow. */
export function FloatFrame({
  children,
  edge,
  arrow,
}: {
  children: React.ReactNode
  edge?: Edge
  arrow?: FloatArrow
}) {
  const { shape, inverted } = React.useContext(Frame)
  const frame = React.useMemo(
    () => ({ shape, edge, inverted, arrow }),
    [shape, edge, inverted, arrow]
  )
  return <Frame.Provider value={frame}>{children}</Frame.Provider>
}

/**
 * A control's own corner, unless the Surface around it hugs it closely enough
 * for the two curves to be read together.
 */
export const controlRadius = cn(
  "rounded-[min(var(--radius-control),var(--composite-control,var(--radius-control)))]"
)

/** Widens a tag chosen while rendering, so one set of props fits them all. */
export function toElement(tag: React.ElementType): React.ElementType {
  return tag
}

/** An anchor, or the app's router link from CompositeProvider. */
export function LinkElement({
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
  const Link = toElement(useLinkComponent() ?? "a")
  if (!disabled) return <Link {...props} href={href} />
  // A link without an address isn't one: name what it was and that it's off.
  const Anchor = toElement("a")
  return <Anchor role="link" {...props} aria-disabled />
}
