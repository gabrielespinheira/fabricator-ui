// Keys in text fields, shared by every component that acts on Enter or
// Escape while someone types. Pure: no DOM or React imports.

type CompositionKeyEvent = Pick<KeyboardEvent, "isComposing" | "keyCode">

/**
 * True while an input method editor (Japanese, Chinese, Korean) is composing:
 * the Enter that picks a candidate, or the Escape that drops one, belongs to
 * the IME and must not commit or cancel the field. Safari ends the
 * composition before it delivers that keydown, so `isComposing` is already
 * false there; its keyCode is still 229 (VK_PROCESSKEY).
 */
function isImeComposing(event: CompositionKeyEvent): boolean {
  return event.isComposing || event.keyCode === 229
}

/** Inputs that hold no text: a key pressed on one isn't being typed. */
const TOGGLES = new Set([
  "button",
  "checkbox",
  "color",
  "file",
  "image",
  "radio",
  "range",
  "reset",
  "submit",
])

/** Roles whose letters pick or type something, as a list of options does. */
const TYPING_ROLES = new Set(["combobox", "listbox", "searchbox", "textbox"])

/**
 * Whether a key pressed there belongs to what someone types, so a shortcut
 * should leave it alone. Takes the event's `target`.
 */
function isTypingTarget(target: unknown): boolean {
  if (typeof target !== "object" || target === null) return false
  const element: {
    tagName?: string
    type?: string
    isContentEditable?: boolean
    getAttribute?: (name: string) => string | null
  } = target
  const tag = element.tagName?.toLowerCase()
  if (tag === "input") return !TOGGLES.has(element.type ?? "text")
  return (
    tag === "textarea" ||
    tag === "select" ||
    element.isContentEditable === true ||
    TYPING_ROLES.has(element.getAttribute?.("role") ?? "")
  )
}

export { isImeComposing, isTypingTarget }
export type { CompositionKeyEvent }
