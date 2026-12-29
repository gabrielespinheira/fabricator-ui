// Everything the editor can be told to do, by name: what the keys run, what the
// command menu lists and what `editor.run("foldAll")` takes. Keys are VS Code's
// on each platform, so a person's hands already know them.

import {
  acceptCompletion,
  closeBracketsKeymap,
  completionKeymap,
  startCompletion,
} from "@codemirror/autocomplete"
import {
  addCursorAbove,
  addCursorBelow,
  copyLineDown,
  copyLineUp,
  cursorMatchingBracket,
  cursorPageDown,
  cursorPageUp,
  deleteLine,
  deleteTrailingWhitespace,
  indentLess,
  indentMore,
  indentSelection,
  insertBlankLine,
  lineComment,
  lineUncomment,
  moveLineDown,
  moveLineUp,
  selectAll,
  selectLine,
  selectParentSyntax,
  simplifySelection,
  standardKeymap,
  toggleBlockComment,
  toggleComment,
  toggleTabFocusMode,
  transposeChars,
} from "@codemirror/commands"
import {
  foldAll,
  foldCode,
  getIndentUnit,
  indentUnit,
  toggleFold,
  unfoldAll,
  unfoldCode,
} from "@codemirror/language"
import { diagnosticCount } from "@codemirror/lint"
import {
  findNext,
  findPrevious,
  getSearchQuery,
  selectMatches,
  selectNextOccurrence,
  selectSelectionMatches,
} from "@codemirror/search"
import {
  type ChangeSpec,
  countColumn,
  EditorSelection,
  type EditorState,
  type Extension,
  Facet,
  Prec,
  StateEffect,
  StateField,
} from "@codemirror/state"
import {
  type Command,
  EditorView,
  type KeyBinding,
  keymap,
} from "@codemirror/view"

import { goToNextProblem, goToPreviousProblem } from "./code-editor-diagnostics"
import type { CodeLineChange } from "./code-editor-model"
import type { CodeEditorCommand, CodeEditorHost } from "./code-editor-types"

// MARK: What the page does

const NO_HOST: CodeEditorHost = {
  undo: () => false,
  redo: () => false,
  undoSelection: () => false,
  save: () => false,
  openFind: () => false,
  goToLine: () => false,
  openCommands: () => false,
  ask: () => false,
  toggleWordWrap: () => false,
  stepChange: () => false,
  answers: () => false,
}

const editorHost = Facet.define<Partial<CodeEditorHost>, CodeEditorHost>({
  combine: (hosts) => {
    const host = { ...NO_HOST }
    // The first one given wins, as with any facet.
    for (const given of [...hosts].reverse()) Object.assign(host, given)
    return host
  },
})

const host =
  (run: (host: CodeEditorHost) => boolean): Command =>
  (view) =>
    run(view.state.facet(editorHost))

// MARK: Changes

type ChangedLine = { line: number; change: CodeLineChange }

/** What the text is compared with: the saved file, or the other side of a diff. */
type ChangeSource = {
  /** The changed lines, in order. */
  getLines: (state: EditorState) => readonly ChangedLine[]
  /** Where each change starts, for F5 to go to. The lines' runs when left out. */
  getStops?: (state: EditorState) => readonly number[]
  /** Puts the change at the caret back as it was. */
  revert?: (view: EditorView) => boolean
  /** Keeps or undoes the proposed change at the caret. */
  settle?: (view: EditorView, choice: "keep" | "undo") => boolean
  /** Whether the caret is in one. */
  isSettleable?: (state: EditorState) => boolean
}

const changeSource = Facet.define<ChangeSource>()

function getStops(
  { getLines, getStops: read }: ChangeSource,
  state: EditorState
) {
  if (read) return read(state)
  const lines = getLines(state)
  return lines
    .filter(({ line }, index) => lines[index - 1]?.line !== line - 1)
    .map(({ line }) => state.doc.line(line).from)
}

const getAllStops = (state: EditorState) =>
  state
    .facet(changeSource)
    .flatMap((source) => getStops(source, state))
    .sort((a, b) => a - b)

/** Goes to the next change, and from the last one to the first. */
function stepToChange(
  view: EditorView,
  direction: 1 | -1,
  stops: readonly number[] = getAllStops(view.state)
) {
  const { state } = view
  const here = state.doc.lineAt(state.selection.main.head)
  const at =
    direction === 1
      ? (stops.find((stop) => stop > here.to) ?? stops[0])
      : (stops.findLast((stop) => stop < here.from) ?? stops.at(-1))
  if (at === undefined) return false
  view.dispatch({
    selection: { anchor: at },
    effects: EditorView.scrollIntoView(at, { y: "center" }),
    userEvent: "select.change",
  })
  return true
}

const revertChange: Command = (view) =>
  !view.state.readOnly &&
  view.state.facet(changeSource).some(({ revert }) => revert?.(view) ?? false)

const settleChange =
  (choice: "keep" | "undo"): Command =>
  (view) =>
    view.state
      .facet(changeSource)
      .some(({ settle }) => settle?.(view, choice) ?? false)

const isInProposal = (state: EditorState) =>
  state.facet(changeSource).some((source) => source.isSettleable?.(state))

// MARK: Commands of our own

/** Steps through the matches, or opens the find bar when there's nothing to find. */
const stepMatch =
  (step: Command): Command =>
  (view) =>
    getSearchQuery(view.state).valid
      ? step(view)
      : view.state.facet(editorHost).openFind("find")

/** The word at a place, or null between words. */
function getWord(state: EditorState, at: number) {
  const word = state.wordAt(at)
  return word && EditorSelection.range(word.from, word.to)
}

/** Every place that says what is selected, or the word at the caret. */
const selectAllOccurrences: Command = (view) => {
  const { state } = view
  const { main } = state.selection
  const range = main.empty ? getWord(state, main.head) : main
  if (!range) return false
  // From one selection: the ones ⌘D has added are among what it finds.
  if (main.empty || state.selection.ranges.length > 1) {
    view.dispatch({ selection: range })
  }
  return selectSelectionMatches(view)
}

/** Takes the next occurrence instead of the last one found. */
const moveToNextOccurrence: Command = (view) => {
  const before = view.state.selection.main
  if (before.empty || !selectNextOccurrence(view)) return false
  const { ranges, mainIndex } = view.state.selection
  const kept = ranges.filter((range) => !range.eq(before))
  const main = ranges[mainIndex]
  view.dispatch({
    selection: EditorSelection.create(
      kept,
      Math.max(0, main ? kept.indexOf(main) : 0)
    ),
  })
  return true
}

/** A caret at the end of each selected line. */
const addCursorsToLineEnds: Command = (view) => {
  const { doc, selection } = view.state
  const carets = selection.ranges.flatMap((range) => {
    const first = doc.lineAt(range.from).number
    const last = doc.lineAt(range.to).number
    return Array.from({ length: last - first + 1 }, (_, index) =>
      EditorSelection.cursor(doc.line(first + index).to)
    )
  })
  if (carets.length < 2) return false
  view.dispatch({
    selection: EditorSelection.create(carets, carets.length - 1),
  })
  return true
}

const insertLineAbove: Command = (view) => {
  const { state } = view
  if (state.readOnly) return false
  view.dispatch(
    state.changeByRange((range) => {
      const line = state.doc.lineAt(range.head)
      const indent = /^\s*/.exec(line.text)?.[0] ?? ""
      return {
        changes: { from: line.from, insert: `${indent}${state.lineBreak}` },
        range: EditorSelection.cursor(line.from + indent.length),
      }
    }),
    { scrollIntoView: true, userEvent: "input" }
  )
  return true
}

/** The lines a command works on: the selected ones, or the caret's. */
function getSelectedLines(state: EditorState) {
  return state.selection.ranges.map((range) => {
    const first = state.doc.lineAt(range.from)
    const last = state.doc.lineAt(range.to)
    // A selection that ends where a line starts hasn't reached into it.
    const end =
      last.number > first.number && range.to === last.from
        ? state.doc.line(last.number - 1)
        : last
    return { first, last: end }
  })
}

const joinLines: Command = (view) => {
  const { state } = view
  if (state.readOnly) return false
  const changes: ChangeSpec[] = []
  for (const { first, last } of getSelectedLines(state)) {
    const end = Math.max(
      last.number,
      Math.min(state.doc.lines, first.number + 1)
    )
    for (let number = first.number; number < end; number += 1) {
      const next = state.doc.line(number + 1)
      const indent = /^\s*/.exec(next.text)?.[0].length ?? 0
      const isBlank = indent === next.length
      changes.push({
        from: state.doc.line(number).to,
        to: next.from + indent,
        insert: isBlank ? "" : " ",
      })
    }
  }
  if (changes.length === 0) return false
  view.dispatch({ changes, scrollIntoView: true, userEvent: "delete.join" })
  return true
}

const sortLines =
  (direction: 1 | -1): Command =>
  (view) => {
    const { state } = view
    if (state.readOnly) return false
    const changes = getSelectedLines(state).flatMap(({ first, last }) => {
      if (first.number === last.number) return []
      const text = state.sliceDoc(first.from, last.to)
      const sorted = text
        .split(state.lineBreak)
        .sort((a, b) => direction * (a < b ? -1 : a > b ? 1 : 0))
        .join(state.lineBreak)
      return sorted === text
        ? []
        : [{ from: first.from, to: last.to, insert: sorted }]
    })
    if (changes.length === 0) return false
    view.dispatch({ changes, userEvent: "input.sort" })
    return true
  }

const changeCase =
  (change: (text: string) => string): Command =>
  (view) => {
    const { state } = view
    if (state.readOnly) return false
    view.dispatch(
      state.changeByRange((range) => {
        const at = range.empty ? (getWord(state, range.head) ?? range) : range
        const insert = change(state.sliceDoc(at.from, at.to))
        return {
          changes: { from: at.from, to: at.to, insert },
          range: range.empty
            ? range
            : EditorSelection.range(at.from, at.from + insert.length),
        }
      }),
      { userEvent: "input.case" }
    )
    return true
  }

/** Scrolls by a line and leaves the caret where it is. */
const scrollLine =
  (direction: 1 | -1): Command =>
  (view) => {
    const { defaultLineHeight, scaleY, scrollDOM } = view
    scrollDOM.scrollBy({ top: (direction * defaultLineHeight) / scaleY })
    return true
  }

const expanded = StateEffect.define<EditorSelection>()

/** Selections that were grown from, so shrinking goes back the same way. */
const expansions = StateField.define<readonly EditorSelection[]>({
  create: () => [],
  update: (earlier, transaction) => {
    for (const effect of transaction.effects) {
      if (effect.is(expanded)) return [...earlier, effect.value]
    }
    if (transaction.isUserEvent("select.shrink")) return earlier.slice(0, -1)
    return transaction.docChanged || transaction.selection ? [] : earlier
  },
})

const expandSelection: Command = (view) => {
  const before = view.state.selection
  // A word first, then what holds it.
  if (before.main.empty) {
    const word = getWord(view.state, before.main.head)
    if (word) {
      view.dispatch({ selection: word, effects: expanded.of(before) })
      return true
    }
  }
  let selection: EditorSelection | null = null
  selectParentSyntax({
    state: view.state,
    dispatch: (transaction) => {
      selection = transaction.newSelection
    },
  })
  if (!selection) return false
  view.dispatch({ selection, effects: expanded.of(before) })
  return true
}

const shrinkSelection: Command = (view) => {
  const before = view.state.field(expansions).at(-1)
  if (!before) return false
  view.dispatch({ selection: before, userEvent: "select.shrink" })
  return true
}

/**
 * Tab: lines go in a step when they're selected whole or several are, else it
 * writes one, up to the next stop.
 */
const indentOrInsert: Command = (view) => {
  const { state } = view
  if (state.readOnly) return false
  const hasWholeLines = state.selection.ranges.some((range) => {
    if (range.empty) return false
    const line = state.doc.lineAt(range.from)
    return (
      range.to > line.to || (range.from === line.from && range.to === line.to)
    )
  })
  if (hasWholeLines) return indentMore(view)
  const unit = state.facet(indentUnit)
  view.dispatch(
    state.changeByRange((range) => {
      const line = state.doc.lineAt(range.from)
      const column = countColumn(
        line.text.slice(0, range.from - line.from),
        state.tabSize
      )
      const size = getIndentUnit(state)
      const insert = unit.startsWith("\t")
        ? "\t"
        : " ".repeat(size - (column % size))
      return {
        changes: { from: range.from, to: range.to, insert },
        range: EditorSelection.cursor(range.from + insert.length),
      }
    }),
    { scrollIntoView: true, userEvent: "input.indent" }
  )
  return true
}

// MARK: The list

type PlatformKeys = { mac: string; win: string; linux?: string }

type CommandEntry = {
  /** As the command menu lists it. */
  label: string
  /** One key for all, or each platform's. Linux takes Windows' when left out. */
  keys?: string | PlatformKeys
  /** Other keys that do the same, which the menu leaves out. */
  aliases?: readonly (string | PlatformKeys)[]
  run: Command
  /** Works on the text, so a read-only file has no use for it. */
  edits?: boolean
  /** Left out of the menu: a move that only makes sense on a key. */
  isKeyOnly?: boolean
  /** What answers it, on a page that may have nothing that does. */
  asks?: keyof CodeEditorHost
  /** Whether there's anything for it to do here. */
  isOn?: (state: EditorState) => boolean
}

const hasProblems = (state: EditorState) => diagnosticCount(state) > 0
const hasChanges = (state: EditorState) =>
  state.facet(changeSource).some((source) => source.getLines(state).length > 0)

const COMMANDS = {
  undo: {
    label: "Undo",
    keys: "Mod-z",
    run: host((page) => page.undo()),
    edits: true,
  },
  redo: {
    label: "Redo",
    keys: { mac: "Shift-Cmd-z", win: "Ctrl-y" },
    aliases: [{ mac: "Cmd-y", win: "Ctrl-Shift-z" }],
    run: host((page) => page.redo()),
    edits: true,
  },
  save: {
    label: "Save",
    keys: "Mod-s",
    run: host((page) => page.save()),
    asks: "save",
  },
  find: {
    label: "Find",
    keys: "Mod-f",
    run: host((page) => page.openFind("find")),
    asks: "openFind",
  },
  replace: {
    label: "Replace",
    keys: { mac: "Alt-Cmd-f", win: "Ctrl-h" },
    run: host((page) => page.openFind("replace")),
    edits: true,
    asks: "openFind",
  },
  findNext: {
    label: "Find next",
    keys: { mac: "Cmd-g", win: "F3" },
    aliases: ["F3"],
    run: stepMatch(findNext),
    asks: "openFind",
  },
  findPrevious: {
    label: "Find previous",
    keys: { mac: "Shift-Cmd-g", win: "Shift-F3" },
    aliases: ["Shift-F3"],
    run: stepMatch(findPrevious),
    asks: "openFind",
  },
  selectAllMatches: {
    label: "Select all matches",
    run: selectMatches,
    isOn: (state) => getSearchQuery(state).valid,
  },
  goToLine: {
    label: "Go to line…",
    keys: "Ctrl-g",
    run: host((page) => page.goToLine()),
    asks: "goToLine",
  },
  commands: {
    label: "Commands",
    keys: "F1",
    aliases: ["Shift-Mod-p"],
    run: host((page) => page.openCommands()),
    isKeyOnly: true,
  },
  ask: {
    label: "Ask about the selection",
    keys: { mac: "Cmd-l", win: "Ctrl-l" },
    run: host((page) => page.ask()),
    asks: "ask",
  },

  selectAll: { label: "Select all", keys: "Mod-a", run: selectAll },
  selectLine: {
    label: "Select line",
    keys: { mac: "Cmd-l", win: "Ctrl-l" },
    run: selectLine,
  },
  expandSelection: {
    label: "Expand selection",
    keys: { mac: "Ctrl-Shift-Cmd-ArrowRight", win: "Shift-Alt-ArrowRight" },
    run: expandSelection,
  },
  shrinkSelection: {
    label: "Shrink selection",
    keys: { mac: "Ctrl-Shift-Cmd-ArrowLeft", win: "Shift-Alt-ArrowLeft" },
    run: shrinkSelection,
  },
  selectNextOccurrence: {
    label: "Select next occurrence",
    keys: "Mod-d",
    run: selectNextOccurrence,
  },
  moveToNextOccurrence: {
    label: "Skip to next occurrence",
    keys: "Mod-k Mod-d",
    run: moveToNextOccurrence,
  },
  selectAllOccurrences: {
    label: "Select all occurrences",
    keys: "Shift-Mod-l",
    aliases: ["Mod-F2"],
    run: selectAllOccurrences,
  },
  addCursorAbove: {
    label: "Add cursor above",
    keys: {
      mac: "Alt-Cmd-ArrowUp",
      win: "Ctrl-Alt-ArrowUp",
      linux: "Shift-Alt-ArrowUp",
    },
    run: addCursorAbove,
  },
  addCursorBelow: {
    label: "Add cursor below",
    keys: {
      mac: "Alt-Cmd-ArrowDown",
      win: "Ctrl-Alt-ArrowDown",
      linux: "Shift-Alt-ArrowDown",
    },
    run: addCursorBelow,
  },
  addCursorsToLineEnds: {
    label: "Add cursors to line ends",
    keys: "Shift-Alt-i",
    run: addCursorsToLineEnds,
  },
  undoSelection: {
    label: "Undo last cursor move",
    keys: "Mod-u",
    run: host((page) => page.undoSelection()),
  },
  matchingBracket: {
    label: "Go to matching bracket",
    keys: "Shift-Mod-\\",
    run: cursorMatchingBracket,
  },

  moveLineUp: {
    label: "Move line up",
    keys: "Alt-ArrowUp",
    run: moveLineUp,
    edits: true,
  },
  moveLineDown: {
    label: "Move line down",
    keys: "Alt-ArrowDown",
    run: moveLineDown,
    edits: true,
  },
  copyLineUp: {
    label: "Copy line up",
    keys: {
      mac: "Shift-Alt-ArrowUp",
      win: "Shift-Alt-ArrowUp",
      linux: "Ctrl-Shift-Alt-ArrowUp",
    },
    run: copyLineUp,
    edits: true,
  },
  copyLineDown: {
    label: "Copy line down",
    keys: {
      mac: "Shift-Alt-ArrowDown",
      win: "Shift-Alt-ArrowDown",
      linux: "Ctrl-Shift-Alt-ArrowDown",
    },
    run: copyLineDown,
    edits: true,
  },
  deleteLine: {
    label: "Delete line",
    keys: "Shift-Mod-k",
    run: deleteLine,
    edits: true,
  },
  // In a proposal, before what the key does elsewhere.
  keepChange: {
    label: "Keep proposed change",
    keys: "Mod-Enter",
    run: settleChange("keep"),
    edits: true,
    isOn: isInProposal,
  },
  undoChange: {
    label: "Undo proposed change",
    keys: { mac: "Cmd-Backspace", win: "Ctrl-Shift-Backspace" },
    run: settleChange("undo"),
    edits: true,
    isOn: isInProposal,
  },
  insertLineBelow: {
    label: "Insert line below",
    keys: "Mod-Enter",
    run: insertBlankLine,
    edits: true,
  },
  insertLineAbove: {
    label: "Insert line above",
    keys: "Shift-Mod-Enter",
    run: insertLineAbove,
    edits: true,
  },
  joinLines: {
    label: "Join lines",
    keys: { mac: "Ctrl-j", win: "" },
    run: joinLines,
    edits: true,
  },
  indent: { label: "Indent", keys: "Mod-]", run: indentMore, edits: true },
  outdent: { label: "Outdent", keys: "Mod-[", run: indentLess, edits: true },
  reindent: { label: "Reindent selection", run: indentSelection, edits: true },
  toggleComment: {
    label: "Toggle line comment",
    keys: "Mod-/",
    run: toggleComment,
    edits: true,
  },
  addComment: {
    label: "Add line comment",
    keys: "Mod-k Mod-c",
    run: lineComment,
    edits: true,
  },
  removeComment: {
    label: "Remove line comment",
    keys: "Mod-k Mod-u",
    run: lineUncomment,
    edits: true,
  },
  toggleBlockComment: {
    label: "Toggle block comment",
    keys: {
      mac: "Shift-Alt-a",
      win: "Shift-Alt-a",
      linux: "Ctrl-Shift-a",
    },
    run: toggleBlockComment,
    edits: true,
  },
  trimTrailingWhitespace: {
    label: "Trim trailing whitespace",
    keys: "Mod-k Mod-x",
    run: deleteTrailingWhitespace,
    edits: true,
  },
  transpose: {
    label: "Transpose letters",
    keys: { mac: "Ctrl-t", win: "" },
    run: transposeChars,
    edits: true,
  },
  sortAscending: {
    label: "Sort lines ascending",
    run: sortLines(1),
    edits: true,
  },
  sortDescending: {
    label: "Sort lines descending",
    run: sortLines(-1),
    edits: true,
  },
  upperCase: {
    label: "Change to uppercase",
    run: changeCase((text) => text.toUpperCase()),
    edits: true,
  },
  lowerCase: {
    label: "Change to lowercase",
    run: changeCase((text) => text.toLowerCase()),
    edits: true,
  },

  fold: {
    label: "Fold",
    keys: { mac: "Alt-Cmd-[", win: "Ctrl-Shift-[" },
    run: foldCode,
  },
  unfold: {
    label: "Unfold",
    keys: { mac: "Alt-Cmd-]", win: "Ctrl-Shift-]" },
    run: unfoldCode,
  },
  toggleFold: { label: "Toggle fold", keys: "Mod-k Mod-l", run: toggleFold },
  foldAll: { label: "Fold all", keys: "Mod-k Mod-0", run: foldAll },
  unfoldAll: { label: "Unfold all", keys: "Mod-k Mod-j", run: unfoldAll },

  suggest: {
    label: "Trigger suggestions",
    keys: "Ctrl-Space",
    run: startCompletion,
    edits: true,
  },
  toggleWordWrap: {
    label: "Toggle word wrap",
    keys: "Alt-z",
    run: host((page) => page.toggleWordWrap()),
    asks: "toggleWordWrap",
  },
  toggleTabFocus: {
    label: "Toggle Tab key moves focus",
    keys: { mac: "Ctrl-Shift-m", win: "Ctrl-m" },
    run: toggleTabFocusMode,
  },
  nextProblem: {
    label: "Next problem",
    keys: "F8",
    run: goToNextProblem,
    isOn: hasProblems,
  },
  previousProblem: {
    label: "Previous problem",
    keys: "Shift-F8",
    run: goToPreviousProblem,
    isOn: hasProblems,
  },
  nextChange: {
    label: "Next change",
    keys: "Alt-F5",
    aliases: ["Alt-F3"],
    run: host((page) => page.stepChange(1)),
    isOn: hasChanges,
  },
  previousChange: {
    label: "Previous change",
    keys: "Shift-Alt-F5",
    aliases: ["Shift-Alt-F3"],
    run: host((page) => page.stepChange(-1)),
    isOn: hasChanges,
  },
  revertChange: {
    label: "Revert change",
    run: revertChange,
    edits: true,
    isOn: (state) =>
      state.facet(changeSource).some(({ revert }) => revert !== undefined),
  },
  scrollLineUp: {
    label: "Scroll up a line",
    keys: { mac: "Ctrl-PageUp", win: "Ctrl-ArrowUp" },
    run: scrollLine(-1),
    isKeyOnly: true,
  },
  scrollLineDown: {
    label: "Scroll down a line",
    keys: { mac: "Ctrl-PageDown", win: "Ctrl-ArrowDown" },
    run: scrollLine(1),
    isKeyOnly: true,
  },
  scrollPageUp: {
    label: "Page up",
    keys: { mac: "Cmd-PageUp", win: "Alt-PageUp" },
    run: cursorPageUp,
    isKeyOnly: true,
  },
  scrollPageDown: {
    label: "Page down",
    keys: { mac: "Cmd-PageDown", win: "Alt-PageDown" },
    run: cursorPageDown,
    isKeyOnly: true,
  },
} satisfies Record<CodeEditorCommand, CommandEntry>

const ENTRIES = Object.entries(COMMANDS) as [CodeEditorCommand, CommandEntry][]

// MARK: Keys

type Platform = "mac" | "win" | "linux"

/** One platform's key for a command, or null when it has none. */
function getKey(keys: CommandEntry["keys"], platform: Platform) {
  if (!keys) return null
  if (typeof keys !== "string") {
    return (
      (platform === "linux" ? (keys.linux ?? keys.win) : keys[platform]) || null
    )
  }
  return keys.replaceAll("Mod-", platform === "mac" ? "Cmd-" : "Ctrl-")
}

/** Every key a command answers to on a platform, its own first. */
function getCommandKeys(command: CodeEditorCommand, platform: Platform) {
  const { keys, aliases = [] }: CommandEntry = COMMANDS[command]
  return [keys, ...aliases].flatMap((given) => getKey(given, platform) ?? [])
}

const PLATFORMS: readonly Platform[] = ["mac", "win", "linux"]

/** The commands as the engine's key bindings. */
const commandKeymap: readonly KeyBinding[] = ENTRIES.flatMap(
  ([, { keys, aliases = [], run }]) =>
    [keys, ...aliases].flatMap((given) => {
      if (!given) return []
      const [mac, win, linux] = PLATFORMS.map(
        (platform) => getKey(given, platform) ?? undefined
      )
      return [{ mac, win, linux, run }]
    })
)

/** What Escape does last: the next Tab leaves the editor. */
const LEAVE_TIME = 10_000
const letTabLeave: Command = (view) => {
  // After the engine's own handling, which allows two seconds: too few for
  // someone listening to a screen reader.
  queueMicrotask(() => view.setTabFocusMode(LEAVE_TIME))
  return false
}

/** Every key, in the order they're tried. */
const editorKeys: Extension = [
  expansions,
  // Accepting a suggestion comes before anything else Tab or Enter do.
  Prec.high(
    keymap.of([{ key: "Tab", run: acceptCompletion }, ...completionKeymap])
  ),
  keymap.of([
    ...closeBracketsKeymap,
    ...commandKeymap,
    { key: "Tab", run: indentOrInsert, shift: indentLess },
    { key: "Escape", run: simplifySelection },
    { key: "Escape", run: letTabLeave },
    ...standardKeymap,
  ]),
]

function runCommand(view: EditorView, command: CodeEditorCommand) {
  return COMMANDS[command].run(view)
}

/** What the command menu lists now, with each one's key here. */
function getCommandList({ state }: EditorView, platform: Platform) {
  const page = state.facet(editorHost)
  const taken = new Set<string>()
  return ENTRIES.flatMap(([id, entry]) => {
    const { label, keys, edits, isKeyOnly, asks, isOn }: CommandEntry = entry
    if (isKeyOnly || (edits && state.readOnly)) return []
    if ((asks && !page.answers(asks)) || isOn?.(state) === false) return []
    // Two commands can share a key, which runs the first that has an answer.
    const key = getKey(keys, platform)
    const isFree = key !== null && !taken.has(key)
    if (isFree) taken.add(key)
    return [{ id, label, keys: isFree ? getKeyCaps(key, platform) : null }]
  })
}

const MAC_CAPS: Record<string, string> = {
  Cmd: "⌘",
  Ctrl: "⌃",
  Alt: "⌥",
  Shift: "⇧",
  Enter: "↩",
}
const CAPS: Record<string, string> = {
  ArrowUp: "↑",
  ArrowDown: "↓",
  ArrowLeft: "←",
  ArrowRight: "→",
}
/** The order each platform writes modifiers in. */
const MODIFIERS = {
  mac: ["Ctrl", "Alt", "Shift", "Cmd"],
  win: ["Ctrl", "Shift", "Alt"],
}

/** A key as it's printed on this keyboard, one cap each: `["⇧", "⌘", "K"]`. */
function getKeyCaps(key: string, platform: Platform) {
  const isMac = platform === "mac"
  const order = MODIFIERS[isMac ? "mac" : "win"]
  return key.split(" ").flatMap((stroke) => {
    const names = stroke.split("-")
    const last = names.pop() || "-"
    return [
      ...names.sort((a, b) => order.indexOf(a) - order.indexOf(b)),
      last.length === 1 ? last.toUpperCase() : last,
    ].map((name) => (isMac ? MAC_CAPS[name] : undefined) ?? CAPS[name] ?? name)
  })
}

export {
  changeSource,
  editorHost,
  editorKeys,
  getCommandKeys,
  getCommandList,
  getKeyCaps,
  runCommand,
  stepToChange,
}
export type { ChangedLine, ChangeSource, Platform }
