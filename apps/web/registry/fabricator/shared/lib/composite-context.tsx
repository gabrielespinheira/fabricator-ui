"use client"

// What every Composite part shares: the built-in words, the app's link, the
// live region, and what a Trait tells the parts inside it.
import * as React from "react"

import type { TextMotion } from "@/registry/bases/__base__/ui/text-motion"

const messages = {
  addText: "Add text",
  editText: "Edit text",
  loading: "Loading",
  showPassword: "Show password",
  hidePassword: "Hide password",
  increase: "Increase",
  decrease: "Decrease",
  countryCode: "Country code",
  resizePanel: "Resize panel",
  resizeField: (label: string) => "Resize " + label,
  collapsed: "Collapsed",
  move: (label: string) => "Move " + label,
  draggable: "draggable",
  moveInstructions:
    "Press the arrow keys to move, or Home to go back to the start.",
  movedTo: (x: number, y: number) => "Moved to " + x + ", " + y,
  sortInstructions:
    "Press Space to pick up, the arrow keys to move and Space to drop. Escape cancels.",
  moved: (label: string, position: number, count: number) =>
    label + " moved to position " + position + " of " + count,
  blocked: (label: string, pinned: string) =>
    label + " can't move past " + pinned,
  pickedUp: (label: string) => label + " picked up",
  dropped: (label: string) => label + " dropped",
  cancelled: (label: string) => label + " returned to its place",
  dragInstructions:
    "Press Space to pick up. Use arrow keys to choose a destination, Space to drop or Escape to cancel.",
  over: (target: string) => "Over " + target,
  before: (target: string) => "Before " + target,
  after: (target: string) => "After " + target,
  noTarget: "No destination accepts this item",
  rejected: (label: string) => label + " can't go there",
  filesAdded: (names: string[]) => "Added " + nameFiles(names),
  filesRejected: (names: string[], reason: "type" | "size" | "count") =>
    nameFiles(names) +
    " not added: " +
    { type: "wrong type", size: "too large", count: "too many" }[reason],
}

function nameFiles([name, ...others]: string[]) {
  return others.length > 0 ? others.length + 1 + " files" : name
}

export type CompositeMessages = typeof messages

type LinkComponent = React.ElementType<
  React.ComponentProps<"a"> & { href: string }
>

// Stored widened, so Button and Surface can pass their own element props.
const Settings = React.createContext<{
  messages: CompositeMessages
  link?: React.ElementType
}>({ messages })

/**
 * Translate built-in labels and announcements, and render Button and Surface
 * links with the app's router link, such as Next's Link.
 */
export function CompositeProvider({
  messages: overrides,
  link,
  children,
}: {
  messages?: Partial<CompositeMessages>
  link?: LinkComponent
  children: React.ReactNode
}) {
  const parent = React.useContext(Settings)
  const value = React.useMemo(
    () => ({
      messages: { ...parent.messages, ...overrides },
      link: link ?? parent.link,
    }),
    [parent, overrides, link]
  )
  return <Settings.Provider value={value}>{children}</Settings.Provider>
}

export function useMessages() {
  return React.useContext(Settings).messages
}

export function useLinkComponent() {
  return React.useContext(Settings).link
}

// One polite region for the page. Messages from the same task are read
// together, and each batch replaces the last, so holding an arrow key doesn't
// queue up every position it passed. A new node makes a repeat audible.
let region: HTMLElement | undefined
let pending: string[] = []
let clearing: ReturnType<typeof setTimeout> | undefined

export function announce(message: string) {
  pending.push(message)
  if (pending.length > 1) return
  let delay = 0
  // A modal dialog hides the page around it, an older region included.
  if (!region?.isConnected || region.closest("[aria-hidden=true], [inert]")) {
    region?.remove()
    region = document.createElement("div")
    region.setAttribute("aria-live", "polite")
    region.dataset.slot = "composite-announcer"
    Object.assign(region.style, {
      position: "fixed",
      width: "1px",
      height: "1px",
      overflow: "hidden",
      clipPath: "inset(50%)",
      whiteSpace: "nowrap",
    })
    document.body.append(region)
    // Screen readers skip a region that arrives with its first message.
    delay = 100
  }
  const target = region
  setTimeout(() => {
    const lines = pending.map((text) => {
      const line = target.ownerDocument.createElement("p")
      line.textContent = text
      return line
    })
    pending = []
    target.replaceChildren(...lines)
    clearTimeout(clearing)
    clearing = setTimeout(() => target.replaceChildren(), 5000)
  }, delay)
}

// Bundlers replace process.env.NODE_ENV. Without a bundler or a global
// process, reading it throws and the warning stays on.
declare const process: { env: { NODE_ENV?: string } }
function isProduction() {
  try {
    return process.env.NODE_ENV === "production"
  } catch {
    return false
  }
}
const warned = new Set<string>()
/** Development-only guidance for a composition that silently fails. */
export function warnOnce(key: string, message: string, when?: () => boolean) {
  if (isProduction() || warned.has(key) || when?.() === false) return
  warned.add(key)
  console.warn("[Composite] " + message)
}

export type Speed = "smooth" | "default" | "snappy" | "instant"
/** The speed of the nearest Motion, for the layers opened from inside it. */
export const MotionSpeed = React.createContext<Speed | undefined>(undefined)

export type TextEffects = Pick<
  React.ComponentProps<typeof TextMotion>,
  "by" | "effect" | "trigger"
>
/**
 * The nearest Motion's text effects with the part that plays them, so Text
 * loads no animation code until a Motion asks for it.
 */
export const TextEffect = React.createContext<
  (TextEffects & { Player: typeof TextMotion }) | null
>(null)

export type Placement = "top" | "bottom" | "left" | "right" | "center"
/** Where the nearest Float sits, so a slide can travel from the right side. */
export const FloatPlacement = React.createContext<{
  side: Placement
  anchored: boolean
} | null>(null)

/**
 * There while the app answers a swipe or a drop. A Motion says what leaves,
 * which then goes on from where the pointer let go of it, and gets what brings
 * it back. It also says what it stands for: a slide is all that its Motion shows.
 */
export const released: {
  leave?: (part: HTMLElement, whole: Element | null) => (() => void) | undefined
  replace?: (whole: Element | null) => void
} = {}
