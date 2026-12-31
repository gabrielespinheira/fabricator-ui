"use client"

// How text shows while it is written, for every reply inside a Thread. Apart
// from `markdown-stream`, which Server Components read too.
import * as React from "react"

/**
 * `words` reveals live text at a steady pace and lets what runs shimmer.
 * `whole` shows each piece as it arrives and holds still.
 */
type LiveText = "words" | "whole"

const LiveTextContext = React.createContext<LiveText>("words")

/**
 * How live text shows here. Reduce Motion skips the reveal but keeps the dot
 * of a stalled reply, which holds still by itself.
 */
function useLiveText(isMotionReduced: boolean) {
  const isWhole = React.useContext(LiveTextContext) === "whole"
  return { isWhole, isStill: isWhole || isMotionReduced }
}

export { LiveTextContext, useLiveText }
export type { LiveText }
