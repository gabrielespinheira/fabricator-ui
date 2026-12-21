// The website lays a card's rows out with a container query
// (`@md/field-group:`): by the width the card's fields get, not the window's,
// because the sidebar takes part of it. Here a view measures itself and the
// same threshold applies.
import * as React from "react"
import type { LayoutChangeEvent } from "react-native"

/** Tailwind's container sizes, the `@<size>:` queries, at 16pt to the rem. */
export const CONTAINER_SIZES = {
  md: 448,
} as const

export type ContainerSize = keyof typeof CONTAINER_SIZES

/** Whether a view this wide matches the website's `@<size>:` query. */
export function reaches(width: number, size: ContainerSize) {
  return width >= CONTAINER_SIZES[size]
}

/**
 * The width of the view `onLayout` goes on: 0 until it has been laid out,
 * so a caller can hold a width-dependent layout back for that first frame.
 */
export function useContentWidth() {
  const [width, setWidth] = React.useState(0)
  const onLayout = React.useCallback((event: LayoutChangeEvent) => {
    const next = event.nativeEvent.layout.width
    // Layout reports fractions of a point; a hair's change re-renders nothing.
    setWidth((current) => (Math.abs(current - next) < 0.5 ? current : next))
  }, [])
  return { width, onLayout }
}
