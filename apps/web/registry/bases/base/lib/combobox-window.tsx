"use client"

import * as React from "react"
import { Combobox as ComboboxPrimitive } from "@base-ui/react/combobox"
import { useVirtualizer, type Virtualizer } from "@tanstack/react-virtual"

// A Combobox or Multi Select given a long list as data renders only the
// options in view, through Base UI's `virtualized` mode: 5,000 options cost
// what 30 do to open, filter and move through. A short list, a grouped one or
// one the app virtualizes itself renders as it always has.

/** Past this many options given as data, a list renders the ones in view. */
const LONG_LIST = 100

/** Options drawn beyond each edge of the view, for a fast scroll or fling. */
const OVERSCAN = 10

function isGroup(item: unknown) {
  return (
    typeof item === "object" &&
    item !== null &&
    "items" in item &&
    Array.isArray(item.items)
  )
}

/**
 * Whether a list windows its options: a flat list past `LONG_LIST`, unless
 * the app says whether it virtualizes the list itself.
 */
function shouldWindowList(items: unknown, virtualized: boolean | undefined) {
  // A collection from `createItems()` stays the app's to render.
  if (virtualized !== undefined || !Array.isArray(items)) return false
  return items.length > LONG_LIST && !isGroup(items[0])
}

type ListVirtualizer = Virtualizer<HTMLElement, HTMLDivElement>

type HighlightDetails = { reason: string; index: number }

const ComboboxWindowContext =
  React.createContext<React.RefObject<ListVirtualizer | null> | null>(null)

/**
 * A windowed option's place in the filtered list: Base UI needs the index,
 * and assistive tech the place and the count, as only a few options exist.
 */
type ItemPlace = { index: number; size: number }

const ComboboxItemPlaceContext = React.createContext<ItemPlace | undefined>(
  undefined
)

/**
 * For the root: whether its list windows, the `virtualized` prop that tells
 * Base UI so, and a highlight handler that scrolls an option out of view
 * into it (the first and last, which wrap, and one highlighted without a
 * key, as on open).
 */
function useComboboxWindow(items: unknown, virtualized: boolean | undefined) {
  const isWindowed = shouldWindowList(items, virtualized)
  const virtualizer = React.useRef<ListVirtualizer | null>(null)
  const followHighlight = React.useCallback(
    (hasItem: boolean, details: HighlightDetails) => {
      const current = virtualizer.current
      if (!hasItem || !current) return
      const isStart = details.index === 0
      const isEnd = details.index === current.options.count - 1
      const shouldScroll =
        details.reason === "none" ||
        (details.reason === "keyboard" && (isStart || isEnd))
      if (!shouldScroll) return
      queueMicrotask(() =>
        current.scrollToIndex(details.index, {
          align: isEnd ? "start" : "end",
        })
      )
    },
    []
  )
  return {
    context: isWindowed ? virtualizer : null,
    virtualized: virtualized ?? (isWindowed || undefined),
    followHighlight,
  }
}

function useIsListWindowed() {
  return React.useContext(ComboboxWindowContext) !== null
}

/** The props a windowed option takes from its place; none for the rest. */
function useWindowedItemProps() {
  const place = React.useContext(ComboboxItemPlaceContext)
  if (!place) return undefined
  return {
    index: place.index,
    "aria-setsize": place.size,
    "aria-posinset": place.index + 1,
  }
}

function WindowedPlace({
  index,
  size,
  children,
}: ItemPlace & { children: React.ReactNode }) {
  const place = React.useMemo(() => ({ index, size }), [index, size])
  return (
    <ComboboxItemPlaceContext.Provider value={place}>
      {children}
    </ComboboxItemPlaceContext.Provider>
  )
}

/**
 * The options in view, inside the list that scrolls them. Each sits in a
 * presentational row placed by the virtualizer and tells its item its index.
 */
function ComboboxWindowedOptions<Item>({
  children,
}: {
  children: (item: Item, index: number) => React.ReactNode
}) {
  const virtualizerRef = React.useContext(ComboboxWindowContext)
  const items = ComboboxPrimitive.useFilteredItems<Item>()
  const spacer = React.useRef<HTMLDivElement>(null)
  // The list's padding sits above the rows; the virtualizer counts it so a
  // scroll to an option lands where the list would have put it.
  const [offset, setOffset] = React.useState(0)
  const virtualizer = useVirtualizer<HTMLElement, HTMLDivElement>({
    count: items.length,
    getScrollElement: () => spacer.current?.parentElement ?? null,
    estimateSize: () => 36,
    overscan: OVERSCAN,
    scrollMargin: offset,
  })
  React.useImperativeHandle(virtualizerRef, () => virtualizer)
  React.useLayoutEffect(() => {
    setOffset(spacer.current?.offsetTop ?? 0)
  }, [])

  if (items.length === 0) return null
  return (
    <div
      ref={spacer}
      role="presentation"
      data-slot="combobox-window"
      className="relative w-full"
      style={{ height: virtualizer.getTotalSize() }}
    >
      {virtualizer.getVirtualItems().map((row) => {
        const item = items[row.index]
        return (
          <div
            key={row.key}
            ref={virtualizer.measureElement}
            role="presentation"
            data-index={row.index}
            className="absolute inset-x-0"
            // `top`, not a transform: Fluid Hover places its highlight from
            // offsets, which a transform doesn't move.
            style={{ top: row.start - offset }}
          >
            <WindowedPlace index={row.index} size={items.length}>
              {item === undefined ? null : children(item, row.index)}
            </WindowedPlace>
          </div>
        )
      })}
    </div>
  )
}

export {
  ComboboxWindowContext,
  ComboboxWindowedOptions,
  LONG_LIST,
  shouldWindowList,
  useComboboxWindow,
  useIsListWindowed,
  useWindowedItemProps,
}
