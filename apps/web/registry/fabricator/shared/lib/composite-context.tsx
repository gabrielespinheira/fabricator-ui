"use client"
import * as React from "react"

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
  noTarget: "No destination accepts this item",
  rejected: (label: string) => label + " can't go there",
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

// One polite region per document. Clearing first makes a repeated message
// audible, such as two moves to the same position.
const regions = new WeakMap<Document, HTMLElement>()
export function announce(message: string, doc: Document = document) {
  let region = regions.get(doc)
  if (!region || !region.isConnected) {
    region = doc.createElement("div")
    region.setAttribute("aria-live", "polite")
    region.setAttribute("data-composite-announcer", "")
    Object.assign(region.style, {
      position: "fixed",
      width: "1px",
      height: "1px",
      overflow: "hidden",
      clipPath: "inset(50%)",
      whiteSpace: "nowrap",
    })
    doc.body.append(region)
    regions.set(doc, region)
  }
  const target = region
  target.textContent = ""
  requestAnimationFrame(() => {
    target.textContent = message
  })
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
export function warnOnce(key: string, message: string) {
  if (isProduction() || warned.has(key)) return
  warned.add(key)
  console.warn("[Composite] " + message)
}

/** Set by gesture Traits so images inside them skip native image dragging. */
export const Gesture = React.createContext(false)
