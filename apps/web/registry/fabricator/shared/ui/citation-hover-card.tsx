"use client"

// Citation's part that differs by base: the mark as the trigger of the
// base's own hover card. Citation decides what the mark says and what its
// preview shows; this file only wires them to the base.
import * as React from "react"

import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/registry/bases/__base__/ui/hover-card"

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
    <HoverCard>
      <HoverCardTrigger
        delay={OPEN_DELAY_MS}
        closeDelay={CLOSE_DELAY_MS}
        href={mark.href}
        aria-label={mark.label}
        data-slot="citation"
        className={mark.className}
        onClick={(event) => {
          event.preventDefault()
          mark.onSelect()
        }}
        {...mark.data}
      >
        {mark.children}
      </HoverCardTrigger>
      <HoverCardContent side="top" className={previewClassName}>
        {children}
      </HoverCardContent>
    </HoverCard>
  )
}

export { CitationHoverCard, type CitationMarkProps }
