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

export { isImeComposing }
export type { CompositionKeyEvent }
