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

export type FrameValue = {
  /** From a `shape` prop above. Without one, the page's shape applies. */
  shape?: ShapeName
  /** Padding between the outermost Surface's edge and here, in spacing units. */
  inset: number
  /** The same distance added by a Float, in pixels. */
  offset: number
  inverted: boolean
  /** Whether the nearest Surface is a grid, whose columns set every width. */
  hasColumns?: boolean
  arrow?: FloatArrow
}

export const Frame = React.createContext<FrameValue>({
  inset: 0,
  offset: 0,
  inverted: false,
})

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

// A layer over a Surface measures from the Surface's edge, not its padding. In
// a portal it has no edge to share.
export function FloatFrame({
  children,
  offset = 0,
  arrow,
}: {
  children: React.ReactNode
  offset?: number
  arrow?: FloatArrow
}) {
  const { shape, inverted } = React.useContext(Frame)
  const frame = React.useMemo(
    () => ({ shape, inset: 0, offset, inverted, arrow }),
    [shape, offset, inverted, arrow]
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
