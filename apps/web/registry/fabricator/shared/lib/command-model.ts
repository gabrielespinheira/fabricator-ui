// The command palette's sub-pages and keys, shared by React web and React
// Native. Pure: no DOM or React imports.

/** One level opened from the root: the page, the row that opened it and the search it left. */
type CommandPageEntry = {
  page: string
  /** The opener's value, highlighted again on the way back. */
  value: string
  /** The search typed before the page opened, restored on the way back. */
  search: string
}

type CommandKeyInput = {
  key: string
  shiftKey?: boolean
  altKey?: boolean
  metaKey?: boolean
  ctrlKey?: boolean
  isComposing?: boolean
  /** The search field's text. */
  search: string
  /** True when the caret sits after the last character with nothing selected. */
  caretAtEnd: boolean
  /** How many pages deep the palette is: 0 at the root. */
  depth: number
  /** The page the highlighted row opens, if any. */
  selectedPage?: string
}

type CommandKeyAction = { type: "open"; page: string } | { type: "back" } | null

/**
 * What a key does to the page stack. Tab, and Right arrow with the caret at
 * the end, open the highlighted row's page; Escape, and Backspace in an
 * empty field, go back one level. Escape at the root returns null so the
 * dialog around the palette closes.
 */
function getCommandKeyAction(input: CommandKeyInput): CommandKeyAction {
  if (input.isComposing) return null
  if (input.metaKey || input.ctrlKey || input.altKey) return null
  switch (input.key) {
    case "Tab":
      if (input.shiftKey || !input.selectedPage) return null
      return { type: "open", page: input.selectedPage }
    case "ArrowRight":
      if (input.shiftKey || !input.selectedPage || !input.caretAtEnd)
        return null
      return { type: "open", page: input.selectedPage }
    case "Escape":
      return input.depth > 0 ? { type: "back" } : null
    case "Backspace":
      return input.depth > 0 && input.search === "" ? { type: "back" } : null
    default:
      return null
  }
}

function openCommandPage(
  stack: readonly CommandPageEntry[],
  entry: CommandPageEntry
): readonly CommandPageEntry[] {
  if (stack.at(-1)?.page === entry.page) return stack
  return [...stack, entry]
}

function closeCommandPage(stack: readonly CommandPageEntry[]): {
  stack: readonly CommandPageEntry[]
  restored: CommandPageEntry | undefined
} {
  return { stack: stack.slice(0, -1), restored: stack.at(-1) }
}

type CommandHint = "navigate" | "select" | "open" | "back" | "close"

/** The keys a footer lists, in order, for where the palette is. */
function getCommandHints({
  depth,
  inDialog,
  selectedHasPage = false,
}: {
  depth: number
  inDialog: boolean
  selectedHasPage?: boolean
}): CommandHint[] {
  const hints: CommandHint[] = ["navigate", "select"]
  if (selectedHasPage) hints.push("open")
  if (depth > 0) hints.push("back")
  else if (inDialog) hints.push("close")
  return hints
}

export {
  closeCommandPage,
  getCommandHints,
  getCommandKeyAction,
  openCommandPage,
}
export type { CommandHint, CommandKeyAction, CommandKeyInput, CommandPageEntry }
