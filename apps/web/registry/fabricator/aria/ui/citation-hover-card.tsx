"use client"

// Citation's part that differs by base: the mark as the trigger of the
// base's own hover card. Citation decides what the mark says and what its
// preview shows; this file only wires them to the base.
import * as React from "react"
import { Link } from "react-aria-components"

import {
  HoverCard,
  HoverCardTrigger,
} from "@/registry/bases/aria/ui/hover-card"

// Opens a little sooner than a tooltip: a mark is small, and a pointer on
// it means to read the source.
const OPEN_DELAY_MS = 300
const CLOSE_DELAY_MS = 150

type CitationMarkProps = {
  /**
   * The mark's name: "Source 2: Animating list insertions". Leave out when
   * the mark's content names it.
   */
  label?: string
  /** The mark's row in the source list. */
  href: string
  className: string
  /** Data attributes the mark is styled by. */
  data: Record<`data-${string}`, string | boolean | undefined>
  onSelect: () => void
  children: React.ReactNode
}

function CitationHoverCard({
  mark,
  previewClassName,
  children,
}: {
  mark: CitationMarkProps
  previewClassName: string
  /** The preview. */
  children: React.ReactNode
}) {
  return (
    <HoverCardTrigger delay={OPEN_DELAY_MS} closeDelay={CLOSE_DELAY_MS}>
      {/* No href: React Aria would follow it on press, and the mark only
          lights its row in the list. */}
      <Link
        aria-label={mark.label}
        data-slot="citation"
        className={mark.className}
        onPress={mark.onSelect}
        {...mark.data}
      >
        {mark.children}
      </Link>
      <HoverCard placement="top" className={previewClassName}>
        {children}
      </HoverCard>
    </HoverCardTrigger>
  )
}

export { CitationHoverCard, type CitationMarkProps }
