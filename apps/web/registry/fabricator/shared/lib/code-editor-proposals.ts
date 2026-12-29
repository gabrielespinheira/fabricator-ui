// Another version of the open file, drawn inside it: the lines it takes out in
// red, the ones it puts in under them in green, each part to keep or undo.
// None of it is in the text until it's kept, so the file is still what's on
// screen in black, and keeping is one undo step. The file can be typed in
// meanwhile: the parts move with their lines.

import { Chunk } from "@codemirror/merge"
import {
  ChangeSet,
  type EditorState,
  type Extension,
  type Range,
  RangeSet,
  StateEffect,
  StateField,
  Text,
  type Transaction,
} from "@codemirror/state"
import {
  Decoration,
  type DecorationSet,
  EditorView,
  gutterLineClass,
  type GutterMarker,
  ViewPlugin,
} from "@codemirror/view"

import {
  changedLines,
  DIFF,
  type DiffSide,
  getChunkLines,
  getLineChange,
  getWords,
} from "./code-editor-chunks"
import { createDraft, type Draft } from "./code-editor-draft"
import {
  createReader,
  drawAgain,
  drawLines,
  drawnGutter,
  GUTTER,
} from "./code-editor-drawn"
import type { CodeEditorEngine } from "./code-editor-engine"
import type { GetTokenClass } from "./code-editor-highlight"
import {
  type ChangedLine,
  changeSource,
  stepToChange,
} from "./code-editor-keymap"
import type { LoadedLanguage } from "./code-editor-languages"
import { getTextEdits, toEditedText } from "./code-editor-model"
import { getScroller } from "./code-editor-theme"
import type {
  CodeProposalChoice,
  CodeProposalResult,
} from "./code-editor-types"

/** One stretch of lines to keep or undo. */
type CodeProposalPart = {
  id: number
  /** The line its buttons go over, in the text as it is. */
  line: number
  added: number
  removed: number
}

// MARK: The parts

type Part = CodeProposalPart & {
  /** Its place in the text as it is, and in the proposal. */
  chunk: Chunk
}

type Proposal = {
  /** The text it was made from, and what was typed since. */
  base: Text
  since: ChangeSet
  proposed: Text
  /** What it changes, by order: a part's id is its place here. */
  chunks: readonly Chunk[]
  settled: ReadonlyMap<number, CodeProposalChoice>
  parts: readonly Part[]
}

const setProposed = StateEffect.define<{
  proposed: Text
  /** What changed in the one before, when that is known. */
  change: Draft["change"]
}>()
const settle = StateEffect.define<{
  ids: readonly number[]
  choice: CodeProposalChoice
}>()

/** Where a chunk is now. Both ends are starts of lines, or past the last one. */
function findPlace({ base, since }: Proposal, doc: Text, chunk: Chunk) {
  const isEmpty = chunk.fromA === chunk.toA
  const move = (at: number, side: 1 | -1) => {
    if (at > base.length) return doc.length + 1
    const moved = since.mapPos(at, side)
    const line = doc.lineAt(moved)
    if (line.from === moved) return moved
    // Typed right before it, or the break between the two is gone.
    return side === 1 ? line.from : line.to + 1
  }
  const from = move(chunk.fromA, isEmpty ? -1 : 1)
  return [from, isEmpty ? from : Math.max(from, move(chunk.toA, -1))] as const
}

const NO_PARTS: readonly Part[] = []

function getParts(proposal: Proposal, doc: Text): readonly Part[] {
  const { proposed, chunks, settled } = proposal
  let last = 0
  const parts = chunks.flatMap((chunk, id) => {
    if (settled.has(id)) return []
    const [from, to] = findPlace(proposal, doc, chunk)
    // Two parts whose lines were joined: the later one has nowhere to go.
    if (from < last) return []
    last = to
    const { insert } = getLineChange(doc, [from, to], proposed, [
      chunk.fromB,
      chunk.toB,
    ])
    // Typed in by hand, or by whoever wrote the file.
    const end = Math.min(doc.length, to)
    if (doc.sliceString(Math.min(from, end), end) === insert) return []
    const live = new Chunk(chunk.changes, from, to, chunk.fromB, chunk.toB)
    const [removed, added] = [
      getChunkLines(live, doc, "a"),
      getChunkLines(live, proposed, "b"),
    ]
    const count = (lines: typeof added) =>
      lines ? lines.last - lines.first + 1 : 0
    return [
      {
        id,
        chunk: live,
        line: doc.lineAt(Math.min(doc.length, from)).number,
        added: count(added),
        removed: count(removed),
      },
    ]
  })
  return parts.length > 0 ? parts : NO_PARTS
}

const proposals = StateField.define<Proposal | null>({
  create: () => null,
  update: (current, transaction) => {
    let next = current
    for (const effect of transaction.effects) {
      if (effect.is(setProposed)) {
        const { proposed, change } = effect.value
        // More of the same one, unless it was answered: then it's another, and
        // what was kept is in the text.
        const isSame = next !== null && next.settled.size === 0
        const base = isSame ? next!.base : transaction.startState.doc
        const since = isSame ? next!.since : ChangeSet.empty(base.length)
        const chunks =
          isSame && change
            ? Chunk.updateB(
                next!.chunks,
                base,
                proposed,
                ChangeSet.of(change, next!.proposed.length),
                DIFF
              )
            : Chunk.build(base, proposed, DIFF)
        next = { base, since, proposed, chunks, settled: new Map(), parts: [] }
      }
      if (effect.is(settle) && next) {
        const { ids, choice } = effect.value
        const settled = new Map(next.settled)
        for (const id of ids) settled.set(id, choice)
        next = { ...next, settled }
      }
    }
    if (!next || (next === current && !transaction.docChanged)) return next
    if (transaction.docChanged) {
      next = { ...next, since: next.since.compose(transaction.changes) }
    }
    return { ...next, parts: getParts(next, transaction.newDoc) }
  },
})

const NONE: readonly Chunk[] = []
const chunksOf = new WeakMap<readonly Part[], readonly Chunk[]>()

/** The parts as one side of a diff: the lines that would go. */
const SIDE: DiffSide = {
  side: "a",
  getChunks: (state) => {
    const parts = state.field(proposals)?.parts
    if (!parts || parts.length === 0) return NONE
    const chunks = chunksOf.get(parts) ?? parts.map(({ chunk }) => chunk)
    chunksOf.set(parts, chunks)
    return chunks
  },
  getOther: (state) => state.field(proposals)?.proposed ?? Text.empty,
}

// MARK: Keep and undo

/** Settles parts, all at once: what's kept goes in as one undo step. */
function settleParts(
  view: EditorView,
  choice: CodeProposalChoice,
  ids?: readonly number[]
) {
  const { state } = view
  const proposal = state.field(proposals)
  const parts = proposal?.parts.filter(({ id }) => ids?.includes(id) ?? true)
  if (!proposal || !parts?.length || state.readOnly) return false
  view.dispatch({
    changes:
      choice === "keep"
        ? parts.map(({ chunk }) =>
            getLineChange(
              state.doc,
              [chunk.fromA, chunk.toA],
              proposal.proposed,
              [chunk.fromB, chunk.toB]
            )
          )
        : undefined,
    effects: settle.of({ ids: parts.map(({ id }) => id), choice }),
    userEvent: "input.proposal",
  })
  return true
}

/** Moves the caret to the next part, and from the last to the first. */
function stepToPart(view: EditorView, direction: 1 | -1) {
  const { doc } = view.state
  const parts = view.state.field(proposals)?.parts ?? []
  const stops = parts.map(({ line }) => doc.line(line).from)
  return stepToChange(view, direction, stops)
}

/** The part the caret is in, or right under. */
function getPartAtCaret(state: EditorState) {
  const { number } = state.doc.lineAt(state.selection.main.head)
  return state
    .field(proposals)
    ?.parts.find(
      ({ line, removed }) =>
        number >= line && number < line + Math.max(1, removed)
    )
}

function settleAtCaret(choice: CodeProposalChoice) {
  return (view: EditorView) => {
    const part = getPartAtCaret(view.state)
    if (!part || !settleParts(view, choice, [part.id])) return false
    // On to the next one, so reviewing is one key after another.
    stepToPart(view, 1)
    return true
  }
}

const proposalSource = changeSource.of({
  getLines: (state) =>
    (state.field(proposals)?.parts ?? []).flatMap(
      ({ line, removed }): ChangedLine[] =>
        removed === 0
          ? [{ line, change: "added" }]
          : Array.from({ length: removed }, (_, index) => ({
              line: line + index,
              change: "changed",
            }))
    ),
  settle: (view, choice) => settleAtCaret(choice)(view),
  isSettleable: (state) => getPartAtCaret(state) !== undefined,
})

// MARK: Drawing

/** The lines it would put in, under the ones it takes out. */
function addedLines(
  getReader: () => EditorView,
  getHeight: () => number
): Extension {
  const draw = (state: EditorState, version: number): DecorationSet => {
    const proposal = state.field(proposals)
    if (!proposal) return Decoration.none
    const { doc } = state
    const source = getReader()
    const ranges: Range<Decoration>[] = []
    for (const { chunk } of proposal.parts) {
      const lines = getChunkLines(chunk, proposal.proposed, "b")
      // The proposal has changed and the reader hasn't, for a moment.
      if (!lines || lines.last > source.state.doc.lines) continue
      const removed = getChunkLines(chunk, doc, "a")
      const isPastEnd = chunk.fromA > doc.length
      const at = removed
        ? doc.line(removed.last).to
        : Math.min(doc.length, chunk.fromA)
      const side = removed || isPastEnd ? 1 : -1
      const widgets = drawLines(
        { kind: "added", source, version, height: getHeight() },
        lines.first,
        lines.last,
        (line) => getWords(chunk, line.number, "b", doc, proposal.proposed),
        "+"
      )
      for (const widget of widgets) {
        ranges.push(Decoration.widget({ widget, block: true, side }).range(at))
      }
    }
    return Decoration.set(ranges, true)
  }
  return StateField.define<{ version: number; lines: DecorationSet }>({
    create: (state) => ({ version: 0, lines: draw(state, 0) }),
    update: (current, transaction) => {
      const isStale = transaction.effects.some((effect) => effect.is(drawAgain))
      if (!isStale && !hasMoved(transaction)) return current
      const version = current.version + (isStale ? 1 : 0)
      return { version, lines: draw(transaction.state, version) }
    },
    provide: (field) =>
      EditorView.decorations.from(field, ({ lines }) => lines),
  })
}

const hasMoved = ({ startState, state }: Transaction) =>
  startState.field(proposals, false)?.parts !== state.field(proposals)?.parts

/** The red of the lines that would go, on through the gutter. */
const removedGutter = StateField.define<RangeSet<GutterMarker>>({
  create: () => RangeSet.empty,
  update: (current, transaction) => {
    if (!hasMoved(transaction)) return current
    const { doc } = transaction.state
    return RangeSet.of(
      (transaction.state.field(proposals)?.parts ?? []).flatMap(
        ({ line, removed }) =>
          Array.from({ length: removed }, (_, index) =>
            GUTTER.removed.range(doc.line(line + index).from)
          )
      )
    )
  },
  provide: (field) => gutterLineClass.from(field),
})

/** Room at the end of the file and in sight for the bar the parts go under. */
const BAR = 64
const barRoom: Extension = [
  EditorView.theme({
    "&.cm-editor .cm-content": {
      paddingBottom: `calc(${BAR}px * var(--code-editor-zoom, 1))`,
    },
  }),
  EditorView.coveredMargins.of((view) => {
    const elt = getScroller(view)
    return { bottom: elt.getBoundingClientRect().bottom - BAR, elt }
  }),
]

// MARK: For the part

type CodeProposalHandle = {
  /** Another version, or more of the same one. Parts settled before are open again. */
  setText: (text: string, isWriting: boolean) => void
  /** The parts with these ids, or all that are left. */
  settle: (choice: CodeProposalChoice, ids?: readonly number[]) => boolean
  /** Moves the caret to the next part. */
  step: (direction: 1 | -1) => boolean
  remove: () => void
}

/** Draws a proposal in an open file, and says which parts of it are left. */
function showProposal(
  engine: CodeEditorEngine,
  {
    getClass,
    onChange,
    onSettle,
  }: {
    getClass: GetTokenClass
    onChange: (parts: readonly CodeProposalPart[]) => void
    /** None are left, by button or by key. */
    onSettle: (result: CodeProposalResult) => void
  }
): CodeProposalHandle {
  const { view } = engine
  const base = view.state.doc
  const read = (text: Text, language: LoadedLanguage) =>
    createReader(text, language, getClass, () =>
      view.dispatch({ effects: drawAgain.of(null) })
    )
  let reader = read(base, engine.getLanguage())
  let draft: ReturnType<typeof createDraft> | null = null
  const remove = engine.extend([
    proposals,
    removedGutter,
    changedLines(SIDE),
    addedLines(
      () => reader.view,
      () => view.defaultLineHeight
    ),
    drawnGutter,
    barRoom,
    proposalSource,
    ViewPlugin.define(() => ({
      update({ startState, state }) {
        const { parts = NO_PARTS, settled } = state.field(proposals) ?? {}
        const before = startState.field(proposals, false)?.parts ?? NO_PARTS
        if (before === parts) return
        // After the engine is done: the listener puts components between lines.
        queueMicrotask(() => {
          onChange(parts)
          if (parts.length > 0 || !settled || settled.size === 0) return
          const kept = [...settled.values()].filter(
            (choice) => choice === "keep"
          )
          onSettle({ kept: kept.length, undone: settled.size - kept.length })
        })
      },
    })),
  ])
  const stopLanguage = engine.onLanguage(() => {
    const { doc } = reader.view.state
    reader.destroy()
    reader = read(doc, engine.getLanguage())
    view.dispatch({ effects: drawAgain.of(null) })
  })
  return {
    setText: (text, isWriting) => {
      const whole = toEditedText(text)
      const source = reader.view
      const show = (change: Draft["change"]) =>
        view.dispatch({
          effects: setProposed.of({ proposed: source.state.doc, change }),
        })
      // By what differs, so a file that is being written isn't read from its
      // first line on every word.
      if (isWriting && draft) {
        const { change } = draft(whole)
        if (!change) return
        source.dispatch({ changes: change })
        show(change)
        return
      }
      draft = isWriting ? createDraft(base) : null
      const next = draft?.(whole).text.toString() ?? whole
      source.dispatch({
        changes: getTextEdits(source.state.doc.toString(), next),
      })
      show(null)
    },
    settle: (choice, ids) => settleParts(view, choice, ids),
    step: (direction) => stepToPart(view, direction),
    remove: () => {
      stopLanguage()
      remove()
      reader.destroy()
    },
  }
}

export { showProposal }
export type { CodeProposalHandle, CodeProposalPart }
