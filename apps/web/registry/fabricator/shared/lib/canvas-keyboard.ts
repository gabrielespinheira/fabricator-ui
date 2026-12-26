// Moving about the canvas by keyboard: arrows go between nodes by where they
// sit on screen, Alt (Option) with an arrow moves the selection, Space picks.
// Keys that run a command are the command's own (canvas-command-model). The
// same map drives a hardware keyboard on an iPad.

import { type CanvasRect } from "./canvas-model"

type CanvasDirection = "left" | "right" | "up" | "down"

type CanvasKeyAction =
  | { type: "focus"; direction: CanvasDirection }
  | { type: "move"; direction: CanvasDirection; isLarge: boolean }
  | { type: "toggle-select" }
  | { type: "menu" }

type CanvasKeyInput = {
  key: string
  metaKey: boolean
  ctrlKey: boolean
  shiftKey: boolean
  altKey: boolean
}

const ARROWS: Record<string, CanvasDirection> = {
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "up",
  ArrowDown: "down",
}

/** Where a key press goes on the canvas; null when it isn't about moving. */
function getCanvasKeyAction(
  input: CanvasKeyInput,
  { isMac }: { isMac: boolean }
): CanvasKeyAction | null {
  const isCommand = isMac ? input.metaKey : input.ctrlKey
  const direction = ARROWS[input.key]
  if (direction) {
    if (input.altKey)
      return { type: "move", direction, isLarge: input.shiftKey }
    return isCommand ? null : { type: "focus", direction }
  }
  if (isCommand || input.altKey) return null
  if (input.key === "ContextMenu" || (input.shiftKey && input.key === "F10"))
    return { type: "menu" }
  if (input.key === " " && !input.shiftKey) return { type: "toggle-select" }
  return null
}

function getCenter(rect: CanvasRect) {
  return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }
}

/**
 * The node an arrow key lands on: the nearest whose centre lies in that
 * direction, within a 45° cone either side, with sideways distance counting
 * double so a node straight ahead beats a nearer one off to the side.
 */
function getNearestInDirection(
  from: CanvasRect,
  candidates: readonly { id: string; rect: CanvasRect }[],
  direction: CanvasDirection
): string | null {
  const origin = getCenter(from)
  let bestId: string | null = null
  let bestScore = Infinity
  for (const candidate of candidates) {
    const center = getCenter(candidate.rect)
    const dx = center.x - origin.x
    const dy = center.y - origin.y
    const ahead =
      direction === "right"
        ? dx
        : direction === "left"
          ? -dx
          : direction === "down"
            ? dy
            : -dy
    const side = direction === "left" || direction === "right" ? dy : dx
    if (ahead <= 0 || Math.abs(side) > ahead) continue
    const score = ahead + Math.abs(side) * 2
    if (score < bestScore) {
      bestScore = score
      bestId = candidate.id
    }
  }
  return bestId
}

/** How far a nudge moves: one grid step, ten with Shift. */
function getNudge(
  direction: CanvasDirection,
  isLarge: boolean,
  grid: number
): { x: number; y: number } {
  const step = (grid > 0 ? grid : 8) * (isLarge ? 10 : 1)
  if (direction === "left") return { x: -step, y: 0 }
  if (direction === "right") return { x: step, y: 0 }
  if (direction === "up") return { x: 0, y: -step }
  return { x: 0, y: step }
}

/** Whether a key press belongs to a text field the Canvas must not steal. */
function isTypingTarget(target: {
  tagName?: string
  isContentEditable?: boolean
}) {
  const tag = target.tagName?.toLowerCase()
  return (
    tag === "input" ||
    tag === "textarea" ||
    tag === "select" ||
    target.isContentEditable === true
  )
}

export {
  getCanvasKeyAction,
  getNearestInDirection,
  getNudge,
  isTypingTarget,
  type CanvasDirection,
  type CanvasKeyAction,
  type CanvasKeyInput,
}
