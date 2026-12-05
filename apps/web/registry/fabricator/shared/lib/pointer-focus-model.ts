// Browsers draw :focus-visible on a clicked element as soon as any key is
// pressed, and on focus a script moves after Escape or a shortcut. On a large
// region (a page's scroll area, a player, a tree) that draws a ring round
// the whole region for someone using a pointer. The tracker marks focus that
// arrives while the user isn't moving through the page with Tab or F6, so a
// region's ring can wait for keyboard navigation. Controls keep the browser's
// :focus-visible.

export const POINTER_FOCUS_ATTRIBUTE = "data-pointer-focus"

type Markable = {
  setAttribute: (name: string, value: string) => void
  removeAttribute: (name: string) => void
}

type KeyPress = Pick<KeyboardEvent, "key" | "metaKey" | "ctrlKey" | "altKey">

// F6 moves between the App Shell's regions.
const NAVIGATION_KEYS = new Set(["Tab", "F6"])

/** Tab or F6 on its own or with Shift; with ⌘, Ctrl or ⌥ it switches windows or tabs. */
export function isNavigationKey(event: KeyPress) {
  if (event.metaKey || event.ctrlKey || event.altKey) return false
  return NAVIGATION_KEYS.has(event.key)
}

export function createPointerFocusTracker() {
  let isNavigatingByKeyboard = false
  return {
    /** A pointer press; `focused` is the focused element it landed inside, if any. */
    press(focused: Markable | null) {
      isNavigatingByKeyboard = false
      focused?.setAttribute(POINTER_FOCUS_ATTRIBUTE, "")
    },
    key(event: KeyPress) {
      if (isNavigationKey(event)) isNavigatingByKeyboard = true
    },
    focus(target: Markable) {
      if (isNavigatingByKeyboard) return
      target.setAttribute(POINTER_FOCUS_ATTRIBUTE, "")
    },
    blur(target: Markable) {
      target.removeAttribute(POINTER_FOCUS_ATTRIBUTE)
    },
  }
}
