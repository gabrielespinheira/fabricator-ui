// Container queries for React Native. A screen beside a sidebar or a panel
// lays itself out by the width it gets, not the window's, as `@2xl:` does on
// the web: a view measures itself and compares that with the same sizes.
import * as React from "react"
import type { LayoutChangeEvent } from "react-native"

/** Tailwind's container sizes, the `@<size>:` queries, at 16pt to the rem. */
export const CONTAINER_SIZES = {
  sm: 384,
  md: 448,
  lg: 512,
  xl: 576,
  "2xl": 672,
  "3xl": 768,
  "4xl": 896,
} as const

export type ContainerSize = keyof typeof CONTAINER_SIZES

/** Whether a view this wide matches Tailwind's `@<size>:` query. */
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
