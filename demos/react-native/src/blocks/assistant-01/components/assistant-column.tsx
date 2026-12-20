// The width the transcript, the composer and a new chat share: 720pt of text
// inside a gutter that tightens with the column, not the window. The website
// measures the column with a container query (`@2xl:`); here the column
// measures itself and the same threshold applies.
import * as React from "react"
import { cn } from "cn"
import { View, type LayoutChangeEvent } from "react-native"
import { useCSSVariable } from "uniwind"

import { parseNumber } from "@/registry/native/lib/motion-tokens"

/** The website's 45rem of text, at 16pt to the rem. */
const TEXT_WIDTH = 45 * 16
/** Tailwind's `@2xl` container, where the gutter widens. */
const WIDE_COLUMN = 42 * 16

export type AssistantColumnBox = { maxWidth: number; paddingHorizontal: number }

/** The column's width once laid out (0 before), and the box its parts take. */
export function useAssistantColumn() {
  const [width, setWidth] = React.useState(0)
  const [narrow, wide] = useCSSVariable(["--density-16", "--density-24"])
  const isWide = width >= WIDE_COLUMN
  const gutter = isWide ? parseNumber(wide, 24) : parseNumber(narrow, 16)
  const box = React.useMemo<AssistantColumnBox>(
    () => ({ maxWidth: TEXT_WIDTH + 2 * gutter, paddingHorizontal: gutter }),
    [gutter]
  )
  const onLayout = React.useCallback((event: LayoutChangeEvent) => {
    const next = event.nativeEvent.layout.width
    // Layout reports fractions of a point; a hair's change re-renders nothing.
    setWidth((current) => (Math.abs(current - next) < 0.5 ? current : next))
  }, [])
  return { width, isWide, box, onLayout }
}

/** One part of the column: the composer, a new chat's greeting. */
export function AssistantComposerSlot({
  box,
  className,
  style,
  ...props
}: React.ComponentProps<typeof View> & { box: AssistantColumnBox }) {
  return (
    <View
      className={cn("w-full self-center", className)}
      style={[box, style]}
      {...props}
    />
  )
}
