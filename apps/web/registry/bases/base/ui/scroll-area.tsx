"use client"

import * as React from "react"
import { ScrollArea as ScrollAreaPrimitive } from "@base-ui/react/scroll-area"
import { cn } from "cn"

import { usePointerFocus } from "@/registry/bases/__base__/hooks/use-pointer-focus"
import { attachSmoothScroll } from "@/registry/bases/__base__/lib/smooth-scroll"

// The edges a scroll area blurs as content passes them; each shows while
// there is more to scroll past it.
const BLUR_EDGES = ["top", "bottom", "start", "end"] as const
type BlurEdge = (typeof BLUR_EDGES)[number]
const OVERFLOW_STATE = {
  top: "overflowYStart",
  bottom: "overflowYEnd",
  start: "overflowXStart",
  end: "overflowXEnd",
} as const
// Each blur strip's ten bands.
const BLUR_BANDS = Array.from({ length: 10 }, (_, index) => index)

type ScrollProps = React.ComponentProps<"div"> & {
  /** Ease wheel input with the local motion settings. */
  smooth?: boolean
} & (
    | {
        /** Keep the document as the scroll container. */
        page: true
        fade?: never
        horizontal?: never
        scrollbar?: never
      }
    | {
        page?: false
        /** Dissolve overflowing edges, optionally adding a progressive blur. */
        fade?: boolean | "blur"
        /** Scroll a strip along the inline axis. */
        horizontal?: boolean
        /** Show the scroll indicator when in use. */
        scrollbar?: boolean
      }
  )

// The frame owns the surface, sizing and ring. DOM events, labels and the
// forwarded ref belong to the real, keyboard-scrollable viewport.
function Scroll({
  page = false,
  smooth = false,
  fade = false,
  horizontal = false,
  scrollbar = true,
  className,
  style,
  ref,
  children,
  ...props
}: ScrollProps) {
  const viewport = React.useRef<HTMLDivElement>(null)
  React.useImperativeHandle(ref, () => viewport.current!)
  React.useEffect(() => {
    if (smooth && viewport.current) {
      return attachSmoothScroll(viewport.current, page, horizontal)
    }
  }, [smooth, page, horizontal])

  if (page) {
    return (
      <div
        data-slot="scroll-area"
        ref={viewport}
        className={className}
        style={style}
        {...props}
      >
        {children}
      </div>
    )
  }
  return (
    <Region
      className={className}
      style={style}
      fade={fade}
      horizontal={horizontal}
      scrollbar={scrollbar}
      viewportProps={{
        role:
          props["aria-label"] || props["aria-labelledby"]
            ? "region"
            : undefined,
        ...props,
        ref: viewport,
      }}
    >
      <ScrollAreaPrimitive.Content>{children}</ScrollAreaPrimitive.Content>
    </Region>
  )
}

// Keep the original root props, direct viewport children and blur by default.
function ScrollArea(props: ScrollAreaPrimitive.Root.Props) {
  return <Region {...props} fade="blur" />
}

function Region({
  className,
  children,
  fade,
  horizontal,
  scrollbar = true,
  viewportProps,
  ...props
}: ScrollAreaPrimitive.Root.Props & {
  fade: boolean | "blur"
  horizontal?: boolean
  scrollbar?: boolean
  viewportProps?: React.ComponentProps<"div">
}) {
  usePointerFocus()
  return (
    <ScrollAreaPrimitive.Root
      data-slot="scroll-area"
      className={cn("cn-scroll-area relative min-h-0 min-w-0", className)}
      {...props}
    >
      <ScrollAreaPrimitive.Viewport
        {...viewportProps}
        data-slot="scroll-area-viewport"
        data-fade={fade || undefined}
        className="cn-scroll-area-viewport size-full rounded-[inherit]"
        render={
          fade === "blur"
            ? (viewport, state) => (
                <>
                  <div {...viewport} />
                  <EdgeBlurs state={state} />
                </>
              )
            : undefined
        }
      >
        {children}
      </ScrollAreaPrimitive.Viewport>
      {scrollbar && (
        <ScrollBar orientation={horizontal ? "horizontal" : "vertical"} />
      )}
      <ScrollAreaPrimitive.Corner />
    </ScrollAreaPrimitive.Root>
  )
}

// A strip is eleven elements, and most areas never scroll past an edge: each
// mounts the first time its edge has more to show, then stays so it can fade
// out and back in.
function EdgeBlurs({ state }: { state: ScrollAreaPrimitive.Viewport.State }) {
  const [shown, setShown] = React.useState<readonly BlurEdge[]>([])
  const added = BLUR_EDGES.filter(
    (edge) => state[OVERFLOW_STATE[edge]] && !shown.includes(edge)
  )
  if (added.length > 0) setShown([...shown, ...added])

  return shown.map((edge) => (
    <span
      key={edge}
      aria-hidden
      data-slot="scroll-area-blur"
      data-edge={edge}
      className="cn-scroll-area-blur"
    >
      {BLUR_BANDS.map((band) => (
        <span key={band} />
      ))}
    </span>
  ))
}

function ScrollBar({
  className,
  orientation = "vertical",
  ...props
}: ScrollAreaPrimitive.Scrollbar.Props) {
  return (
    <ScrollAreaPrimitive.Scrollbar
      data-slot="scroll-area-scrollbar"
      data-orientation={orientation}
      orientation={orientation}
      className={cn(
        "cn-scroll-area-scrollbar flex touch-none p-px transition-colors select-none",
        className
      )}
      {...props}
    >
      <ScrollAreaPrimitive.Thumb
        data-slot="scroll-area-thumb"
        className="cn-scroll-area-thumb relative flex-1"
      />
    </ScrollAreaPrimitive.Scrollbar>
  )
}

export { Scroll, ScrollArea, ScrollBar }
