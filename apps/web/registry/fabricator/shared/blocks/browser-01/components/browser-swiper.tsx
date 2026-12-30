"use client"

import * as React from "react"
import { cn } from "cn"

import { BrowserIconButton } from "@/registry/bases/__base__/blocks/browser-01/components/browser-controls"
import { browserIcons } from "@/registry/bases/__base__/blocks/browser-01/components/browser-icons"
import { useBrowserContext } from "@/registry/bases/__base__/blocks/browser-01/hooks/use-browser"
import {
  getSpaceShades,
  type SpaceShades,
} from "@/registry/bases/__base__/blocks/browser-01/lib/browser-color"
import type { BrowserSpace } from "@/registry/bases/__base__/blocks/browser-01/lib/browser-model"
import { isMotionReduced } from "@/registry/bases/__base__/lib/motion-policy"

// Spaces side by side, a swipe apart. The scroller is the page's own, so a
// trackpad, a finger and a wheel all move it as they move everything else, and
// the window's colour is only where it has been scrolled to: halfway between
// two spaces is halfway between their colours.

/** Paints the window: 0 is the first space, 1.5 halfway to the third. */
type Paint = (position: number) => void

const PaintContext = React.createContext<Paint>(() => {})

const MODES = ["light", "dark"] as const
const SHADES = ["frame", "muted"] as const satisfies (keyof SpaceShades)[]

/** Holds the colour everything inside is drawn on. */
export function BrowserWindow({ children }: { children: React.ReactNode }) {
  const { space, spaces } = useBrowserContext()
  const ref = React.useRef<HTMLDivElement>(null)
  const shades = React.useMemo(
    () => spaces.map(({ color }) => getSpaceShades(color)),
    [spaces]
  )
  // Written to the element and not to state: it changes with every frame of a
  // swipe, and nothing has to render for it.
  const paint = React.useCallback<Paint>(
    (position) => {
      const at = Math.min(Math.max(position, 0), shades.length - 1)
      const from = shades[Math.floor(at)]
      const to = shades[Math.ceil(at)]
      if (!ref.current || !from || !to) return
      const share = `${((1 - (at % 1)) * 100).toFixed(1)}%`
      for (const mode of MODES) {
        for (const shade of SHADES) {
          ref.current.style.setProperty(
            `--browser-${mode}-${shade}`,
            from === to
              ? from[mode][shade]
              : `color-mix(in oklab, ${from[mode][shade]} ${share}, ${to[mode][shade]})`
          )
        }
      }
    },
    [shades]
  )
  const index = spaces.findIndex(({ id }) => id === space?.id)
  // A colour picked for the space on screen shows at once. Going to another
  // space is the swiper's to paint, as it moves there.
  const paintCurrent = React.useEffectEvent(() => {
    if (index !== -1) paint(index)
  })
  React.useLayoutEffect(() => paintCurrent(), [paint])
  return (
    <PaintContext value={paint}>
      <div ref={ref} className="contents">
        {children}
      </div>
    </PaintContext>
  )
}

/**
 * One page for each space. Swiping to one goes to it, and going to one another
 * way swipes to it. Only the leading swiper paints: a phone has two, the one
 * in the open sidebar and the one under the page.
 */
export function SpaceSwiper({
  isLeading,
  className,
  children,
}: {
  isLeading: boolean
  className?: string
  children: (space: BrowserSpace) => React.ReactNode
}) {
  const { goToSpace, space, spaces } = useBrowserContext()
  const paint = React.use(PaintContext)
  const ref = React.useRef<HTMLDivElement>(null)
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const index = spaces.findIndex(({ id }) => id === space?.id)

  // Right-to-left pages scroll from zero down.
  const read = (element: HTMLElement) =>
    Math.abs(element.scrollLeft) / (element.clientWidth || 1)

  const swipeTo = React.useEffectEvent((to: number, isInstant: boolean) => {
    const element = ref.current
    if (!element || Math.abs(read(element) - to) < 0.01) {
      if (isLeading) paint(to)
      return
    }
    const sign = getComputedStyle(element).direction === "rtl" ? -1 : 1
    element.scrollTo({
      left: sign * to * element.clientWidth,
      behavior: isInstant || isMotionReduced() ? "instant" : "smooth",
    })
  })
  const hasMounted = React.useRef(false)
  React.useLayoutEffect(() => {
    if (index === -1) return
    swipeTo(index, !hasMounted.current || !isLeading)
    hasMounted.current = true
  }, [index, spaces.length, isLeading])

  const settle = () => {
    if (!ref.current || !isLeading) return
    const landed = spaces[Math.round(read(ref.current))]
    if (landed && landed.id !== space?.id) goToSpace(landed.id)
  }

  return (
    <div
      ref={ref}
      className={cn(
        "no-scrollbar flex snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain",
        className
      )}
      onScroll={(event) => {
        // Lists inside scroll too, and theirs bubbles in React.
        if (event.target !== event.currentTarget || !isLeading) return
        paint(read(event.currentTarget))
        if ("onscrollend" in window) return
        if (timer.current) clearTimeout(timer.current)
        timer.current = setTimeout(settle, 150)
      }}
      onScrollEnd={(event) => {
        if (event.target === event.currentTarget) settle()
      }}
    >
      {spaces.map((entry) => (
        <div
          key={entry.id}
          role="group"
          aria-label={entry.name}
          // The ones beside it are for the eye until they're here.
          inert={entry.id !== space?.id}
          className="flex w-full shrink-0 snap-start snap-always flex-col"
        >
          {children(entry)}
        </div>
      ))}
    </div>
  )
}

/** The spaces by colour, and with `onAdd` a way to a new one. */
export function SpaceDots({ onAdd }: { onAdd?: () => void }) {
  const { goToSpace, space, spaces } = useBrowserContext()
  return (
    <div
      role="group"
      aria-label="Spaces"
      className="no-scrollbar flex min-w-0 items-center overflow-x-auto p-px"
    >
      {spaces.map((entry) => {
        const isCurrent = entry.id === space?.id
        return (
          <button
            key={entry.id}
            type="button"
            aria-label={entry.name}
            title={entry.name}
            aria-current={isCurrent ? "true" : undefined}
            className="group/dot flex h-(--density-32) min-w-6 shrink-0 items-center justify-center rounded-(--radius-control) px-1.5 ring-ring outline-none focus-visible:ring-1 pointer-coarse:min-w-9"
            onClick={() => goToSpace(entry.id)}
          >
            <span
              className="h-2 w-2 rounded-full opacity-55 transition-[width,opacity] duration-move ease-move group-hover/dot:opacity-100 group-aria-[current]/dot:w-5 group-aria-[current]/dot:opacity-100"
              style={{ backgroundColor: entry.color }}
            />
          </button>
        )
      })}
      {onAdd && (
        <BrowserIconButton
          label="New space"
          className="text-(--app-shell-frame-muted)"
          onClick={onAdd}
        >
          {browserIcons.add}
        </BrowserIconButton>
      )}
    </div>
  )
}
