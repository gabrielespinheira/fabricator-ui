// Keeps two copies of one text the same while both are being edited: the
// app's document on React Native and the page that draws it. Each side applies
// its own edits at once and hears of the other's later, so an edit that
// arrives is moved over the ones its sender hadn't seen yet. Messages must
// arrive in the order they were sent, which a WebView's do.

import { ChangeSet, EditorSelection } from "@codemirror/state"

/** An edit on its way over, as plain data. */
type CodeLinkEdit = {
  changes: unknown
  /** How many of the other side's edits were in the text it was made in. */
  seen: number
}

type CodeLink = {
  /** What to send for an edit made here. */
  send: (changes: ChangeSet) => CodeLinkEdit
  /** An edit that arrived, as it goes into the text here. */
  receive: (edit: CodeLinkEdit) => ChangeSet
  /** A selection that arrived, in the text here. */
  placeSelection: (selection: unknown) => EditorSelection
  /** Drops what the other side says it has seen. */
  settle: (seen: number) => void
  /** How many edits have arrived that the other side hasn't been told of. */
  readonly unsaid: number
  /** What to tell it, when there is no edit to tell it with. */
  say: () => number
}

/**
 * One end of the link. `isFirst` is true on one side only: when both write at
 * the same place, that side's text goes first.
 */
function createCodeLink(isFirst: boolean): CodeLink {
  /** Made here and not seen there yet, each in the text the last one left. */
  let waiting: ChangeSet[] = []
  let settled = 0
  let seen = 0
  let said = 0

  const settle = (count: number) => {
    waiting = waiting.slice(count - settled)
    settled = count
  }

  return {
    send: (changes) => {
      waiting.push(changes)
      said = seen
      return { changes: changes.toJSON(), seen }
    },
    receive: (edit) => {
      settle(edit.seen)
      seen += 1
      let theirs = ChangeSet.fromJSON(edit.changes)
      waiting = waiting.map((mine) => {
        const moved = mine.map(theirs, isFirst)
        theirs = theirs.map(mine, !isFirst)
        return moved
      })
      return theirs
    },
    placeSelection: (selection) =>
      waiting.reduce(
        (placed, changes) => placed.map(changes),
        EditorSelection.fromJSON(selection)
      ),
    settle: (count) => {
      if (count > settled) settle(count)
    },
    get unsaid() {
      return seen - said
    },
    say: () => {
      said = seen
      return seen
    },
  }
}

export { createCodeLink }
export type { CodeLink, CodeLinkEdit }
