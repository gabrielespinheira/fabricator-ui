import { describe, expect, it } from "vitest"

import { getCommandKeys, getKeyCaps, type Platform } from "./code-editor-keymap"
import type { CodeEditorCommand } from "./code-editor-types"

// VS Code's own defaults, copied from its keyboard shortcut references for
// each platform (code.visualstudio.com/shortcuts), in the engine's notation.
const VS_CODE: Partial<
  Record<CodeEditorCommand, readonly [mac: string, win: string, linux: string]>
> = {
  undo: ["Cmd-z", "Ctrl-z", "Ctrl-z"],
  redo: ["Shift-Cmd-z", "Ctrl-y", "Ctrl-y"],
  save: ["Cmd-s", "Ctrl-s", "Ctrl-s"],
  find: ["Cmd-f", "Ctrl-f", "Ctrl-f"],
  replace: ["Alt-Cmd-f", "Ctrl-h", "Ctrl-h"],
  findNext: ["Cmd-g", "F3", "F3"],
  findPrevious: ["Shift-Cmd-g", "Shift-F3", "Shift-F3"],
  goToLine: ["Ctrl-g", "Ctrl-g", "Ctrl-g"],
  commands: ["F1", "F1", "F1"],
  selectAll: ["Cmd-a", "Ctrl-a", "Ctrl-a"],
  selectLine: ["Cmd-l", "Ctrl-l", "Ctrl-l"],
  expandSelection: [
    "Ctrl-Shift-Cmd-ArrowRight",
    "Shift-Alt-ArrowRight",
    "Shift-Alt-ArrowRight",
  ],
  shrinkSelection: [
    "Ctrl-Shift-Cmd-ArrowLeft",
    "Shift-Alt-ArrowLeft",
    "Shift-Alt-ArrowLeft",
  ],
  selectNextOccurrence: ["Cmd-d", "Ctrl-d", "Ctrl-d"],
  moveToNextOccurrence: ["Cmd-k Cmd-d", "Ctrl-k Ctrl-d", "Ctrl-k Ctrl-d"],
  selectAllOccurrences: ["Shift-Cmd-l", "Shift-Ctrl-l", "Shift-Ctrl-l"],
  addCursorAbove: ["Alt-Cmd-ArrowUp", "Ctrl-Alt-ArrowUp", "Shift-Alt-ArrowUp"],
  addCursorBelow: [
    "Alt-Cmd-ArrowDown",
    "Ctrl-Alt-ArrowDown",
    "Shift-Alt-ArrowDown",
  ],
  addCursorsToLineEnds: ["Shift-Alt-i", "Shift-Alt-i", "Shift-Alt-i"],
  undoSelection: ["Cmd-u", "Ctrl-u", "Ctrl-u"],
  matchingBracket: ["Shift-Cmd-\\", "Shift-Ctrl-\\", "Shift-Ctrl-\\"],
  moveLineUp: ["Alt-ArrowUp", "Alt-ArrowUp", "Alt-ArrowUp"],
  moveLineDown: ["Alt-ArrowDown", "Alt-ArrowDown", "Alt-ArrowDown"],
  copyLineUp: [
    "Shift-Alt-ArrowUp",
    "Shift-Alt-ArrowUp",
    "Ctrl-Shift-Alt-ArrowUp",
  ],
  copyLineDown: [
    "Shift-Alt-ArrowDown",
    "Shift-Alt-ArrowDown",
    "Ctrl-Shift-Alt-ArrowDown",
  ],
  deleteLine: ["Shift-Cmd-k", "Shift-Ctrl-k", "Shift-Ctrl-k"],
  insertLineBelow: ["Cmd-Enter", "Ctrl-Enter", "Ctrl-Enter"],
  insertLineAbove: ["Shift-Cmd-Enter", "Shift-Ctrl-Enter", "Shift-Ctrl-Enter"],
  indent: ["Cmd-]", "Ctrl-]", "Ctrl-]"],
  outdent: ["Cmd-[", "Ctrl-[", "Ctrl-["],
  toggleComment: ["Cmd-/", "Ctrl-/", "Ctrl-/"],
  addComment: ["Cmd-k Cmd-c", "Ctrl-k Ctrl-c", "Ctrl-k Ctrl-c"],
  removeComment: ["Cmd-k Cmd-u", "Ctrl-k Ctrl-u", "Ctrl-k Ctrl-u"],
  toggleBlockComment: ["Shift-Alt-a", "Shift-Alt-a", "Ctrl-Shift-a"],
  trimTrailingWhitespace: ["Cmd-k Cmd-x", "Ctrl-k Ctrl-x", "Ctrl-k Ctrl-x"],
  fold: ["Alt-Cmd-[", "Ctrl-Shift-[", "Ctrl-Shift-["],
  unfold: ["Alt-Cmd-]", "Ctrl-Shift-]", "Ctrl-Shift-]"],
  toggleFold: ["Cmd-k Cmd-l", "Ctrl-k Ctrl-l", "Ctrl-k Ctrl-l"],
  foldAll: ["Cmd-k Cmd-0", "Ctrl-k Ctrl-0", "Ctrl-k Ctrl-0"],
  unfoldAll: ["Cmd-k Cmd-j", "Ctrl-k Ctrl-j", "Ctrl-k Ctrl-j"],
  suggest: ["Ctrl-Space", "Ctrl-Space", "Ctrl-Space"],
  toggleWordWrap: ["Alt-z", "Alt-z", "Alt-z"],
  toggleTabFocus: ["Ctrl-Shift-m", "Ctrl-m", "Ctrl-m"],
  nextProblem: ["F8", "F8", "F8"],
  previousProblem: ["Shift-F8", "Shift-F8", "Shift-F8"],
  nextChange: ["Alt-F5", "Alt-F5", "Alt-F5"],
  previousChange: ["Shift-Alt-F5", "Shift-Alt-F5", "Shift-Alt-F5"],
  scrollLineUp: ["Ctrl-PageUp", "Ctrl-ArrowUp", "Ctrl-ArrowUp"],
  scrollLineDown: ["Ctrl-PageDown", "Ctrl-ArrowDown", "Ctrl-ArrowDown"],
  scrollPageUp: ["Cmd-PageUp", "Alt-PageUp", "Alt-PageUp"],
  scrollPageDown: ["Cmd-PageDown", "Alt-PageDown", "Alt-PageDown"],
}

const PLATFORMS: readonly Platform[] = ["mac", "win", "linux"]

describe("the editor's keys", () => {
  it.each(PLATFORMS)("are VS Code's on %s", (platform) => {
    const index = PLATFORMS.indexOf(platform)
    const wrong = (Object.keys(VS_CODE) as CodeEditorCommand[]).filter(
      (command) =>
        !getCommandKeys(command, platform).includes(
          VS_CODE[command]?.[index] ?? ""
        )
    )
    expect(wrong).toEqual([])
  })
})

describe("getKeyCaps", () => {
  it("writes a key as each platform prints it", () => {
    expect(getKeyCaps("Shift-Cmd-k", "mac")).toEqual(["⇧", "⌘", "K"])
    expect(getKeyCaps("Cmd-k Cmd-0", "mac")).toEqual(["⌘", "K", "⌘", "0"])
    expect(getKeyCaps("Shift-Ctrl-k", "win")).toEqual(["Ctrl", "Shift", "K"])
    expect(getKeyCaps("Alt-ArrowUp", "linux")).toEqual(["Alt", "↑"])
    expect(getKeyCaps("F8", "mac")).toEqual(["F8"])
  })
})
