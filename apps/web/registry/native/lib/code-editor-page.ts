// The app's side of the page a Code Editor draws its code in. The text and
// its undo live here, in the document; the page has a copy it types into. So
// a page the system throws away, which phones do to save memory, loses
// nothing, and several editors can show one document.

import { isolateHistory } from "@codemirror/commands"
import { ChangeSet, EditorState, Transaction } from "@codemirror/state"

import {
  type CodeDocument,
  type CodeDocumentView,
  editAuthor,
} from "@/registry/fabricator/shared/lib/code-document"
import type { CodeEditorState } from "@/registry/fabricator/shared/lib/code-editor-store"
import type {
  CodeEditorCommand,
  CodeEditorCommandItem,
  CodeEditorViewState,
  CodeLanguage,
  CodeRevealOptions,
  CodeRevealTarget,
} from "@/registry/fabricator/shared/lib/code-editor-types"
import { createCodeLink } from "@/registry/native/lib/code-editor-link"
import {
  CODE_PAGE_PROTOCOL,
  type CodeEditorMessage,
  type CodePageLook,
  type CodePageMessage,
  type CodePageOptions,
  type CodePagePart,
} from "@/registry/native/lib/code-editor-messages"

/** What draws the code, as the parts and the app reach it. */
type CodeEditorRemote = {
  /** The file it shows. */
  readonly document: CodeDocument
  focus: () => void
  blur: () => void
  run: (command: CodeEditorCommand) => void
  /** Types text at the carets, as a key would: brackets close themselves. */
  insert: (text: string) => void
  reveal: (target: CodeRevealTarget, options?: CodeRevealOptions) => void
  /** What the command menu lists, as of when the page last asked to open it. */
  getCommands: () => readonly CodeEditorCommandItem[]
  /** The languages a file can be read in, those most files are in first. */
  getLanguages: () => readonly CodeLanguage[]
  /** Where the person was when they last stopped moving. */
  getViewState: () => CodeEditorViewState | null
  setViewState: (state: CodeEditorViewState) => void
}

/** What the page asks of the component around it. */
type CodePageHost = {
  /** Sends it on its way. */
  post: (message: CodePageMessage) => void
  /** Into the store the parts read. */
  set: (changes: Partial<CodeEditorState<CodeEditorRemote>>) => void
  setHeight: (height: number) => void
  /** Gives the page the keyboard, before it focuses the code. */
  takeFocus: () => void
  save: () => void
  openCommands: () => void
  /** A function that a part was given. */
  call: (part: string, name: string, given: unknown) => unknown
  fix: (diagnostic: number, action: number) => void
}

/** How many edits arrive before the page is told, when none go back to it. */
const SEEN_EVERY = 16

/** What differs between two sets of options. Written in the render, so by value. */
function getChangedOptions(
  before: CodePageOptions,
  after: CodePageOptions
): Partial<CodePageOptions> {
  return Object.fromEntries(
    Object.entries(after).filter(([key, value]) => {
      const last = before[key as keyof CodePageOptions]
      if (Object.is(last, value)) return false
      if (typeof value !== "object" || typeof last !== "object") return true
      return JSON.stringify(last) !== JSON.stringify(value)
    })
  )
}

/** One file on the page: its document here and the copy there, kept the same. */
function openFile(
  file: number,
  document: CodeDocument,
  post: (message: CodePageMessage) => void
) {
  const link = createCodeLink(true)
  // The page's view of the document: the same text, with its own caret.
  let shown = EditorState.create({
    doc: document.engine.state.doc,
    extensions: EditorState.allowMultipleSelections.of(true),
  })
  const view: CodeDocumentView = {
    dispatch: (spec) => {
      const transaction = shown.update(spec)
      shown = transaction.state
      post({
        type: "edit",
        file,
        edit: transaction.docChanged ? link.send(transaction.changes) : null,
        author: transaction.annotation(editAuthor) ?? null,
        selection: transaction.selection?.toJSON() ?? null,
      })
    },
  }
  const close = document.engine.attach(view)
  return {
    file,
    document,
    view,
    close,
    settle: link.settle,
    receive: ({
      edit,
      selection,
      userEvent,
      time,
      isolate,
      addToHistory,
    }: Extract<CodeEditorMessage, { type: "edit" }>) => {
      const changes = edit
        ? link.receive(edit)
        : ChangeSet.empty(shown.doc.length)
      const transaction = shown.update({
        changes,
        selection: link.placeSelection(selection),
        annotations: [
          Transaction.time.of(time),
          Transaction.addToHistory.of(addToHistory),
          ...(userEvent ? [Transaction.userEvent.of(userEvent)] : []),
          ...(isolate ? [isolateHistory.of(isolate)] : []),
        ],
      })
      shown = transaction.state
      document.engine.receive(transaction, view)
      if (link.unsaid >= SEEN_EVERY) {
        post({ type: "seen", file, seen: link.say() })
      }
    },
  }
}

type OpenFile = ReturnType<typeof openFile>

function createCodePage(host: CodePageHost) {
  let isReady = false
  let look: CodePageLook | null = null
  let options: CodePageOptions | null = null
  let parts: readonly CodePagePart[] = []
  let wanted: CodeDocument | null = null
  let current: OpenFile | null = null
  let commands: readonly CodeEditorCommandItem[] = []
  let languages: readonly CodeLanguage[] = []
  let count = 0
  /** Files the page has been given and hasn't left: its last keys can be on their way. */
  const open = new Map<number, OpenFile>()
  const viewStates = new WeakMap<CodeDocument, CodeEditorViewState>()
  const waiting = new Map<number, AbortController>()
  let locate: ((bottom: number | null) => void) | null = null

  const post = (message: CodePageMessage) => {
    if (isReady) host.post(message)
  }

  const leave = (keep: number | null) => {
    for (const [file, opened] of open) {
      if (file === keep) continue
      opened.close()
      open.delete(file)
    }
  }

  const createRemote = ({ document, file }: OpenFile): CodeEditorRemote => {
    // Asked of a file that has been left, it does nothing.
    const ask = (message: CodePageMessage) => {
      if (current?.file === file) post(message)
    }
    return {
      document,
      focus: () => {
        if (current?.file !== file) return
        host.takeFocus()
        post({ type: "focus" })
      },
      blur: () => ask({ type: "blur" }),
      run: (command) => ask({ type: "run", command }),
      insert: (text) => ask({ type: "insert", text }),
      reveal: (target, given = {}) => {
        if (given.focus) host.takeFocus()
        ask({ type: "reveal", target, options: given })
      },
      getCommands: () => commands,
      getLanguages: () => languages,
      getViewState: () => viewStates.get(document) ?? null,
      setViewState: (state) => ask({ type: "viewState", state }),
    }
  }

  const show = () => {
    if (!isReady || !look || !options || !wanted) return
    count += 1
    current = openFile(count, wanted, post)
    open.set(count, current)
    host.set({ engine: null, isFocused: false })
    post({ type: "look", ...look })
    post({
      type: "open",
      file: count,
      text: wanted.engine.state.doc.toString(),
      options,
      parts,
      viewState: viewStates.get(wanted) ?? null,
    })
  }

  const answer = async (
    call: number,
    part: string,
    name: string,
    given: object
  ) => {
    const controller = new AbortController()
    waiting.set(call, controller)
    let value: unknown = null
    try {
      value = await host.call(part, name, {
        ...given,
        signal: controller.signal,
      })
    } catch (error) {
      if (!controller.signal.aborted) console.error(error)
    }
    waiting.delete(call)
    if (!controller.signal.aborted) {
      post({ type: "answer", call, value: value ?? null })
    }
  }

  const receive = (message: CodeEditorMessage) => {
    switch (message.type) {
      case "ready": {
        if (message.protocol !== CODE_PAGE_PROTOCOL) {
          console.warn(
            "Code Editor and @fabricator-ui/code-editor-native are of different versions. Update both."
          )
        }
        // Also after the system threw the page away and loaded it again.
        isReady = true
        leave(null)
        show()
        return
      }
      case "languages":
        ;({ languages } = message)
        return
      case "drawn": {
        if (message.file !== current?.file) return
        leave(message.file)
        host.set({ engine: createRemote(current) })
        return
      }
      case "edit":
        open.get(message.file)?.receive(message)
        return
      case "undo":
      case "redo":
      case "undoSelection": {
        const opened = open.get(message.file)
        opened?.document.engine[message.type](opened.view)
        return
      }
      case "seen":
        open.get(message.file)?.settle(message.seen)
        return
      case "state": {
        if (message.file !== current?.file) return
        const { wordWrap, ...state } = message.state
        host.set(
          wordWrap && options
            ? { ...state, settings: { ...options.settings, wordWrap } }
            : state
        )
        return
      }
      case "viewState": {
        const opened = open.get(message.file)
        if (opened) viewStates.set(opened.document, message.state)
        return
      }
      case "located":
        locate?.(message.bottom)
        return
      case "height":
        host.setHeight(message.height)
        return
      case "save":
        host.save()
        return
      case "commands":
        ;({ commands } = message)
        host.openCommands()
        return
      case "call": {
        const { call, part, name, given } = message
        if (call === null) host.call(part, name, given)
        else void answer(call, part, name, given as object)
        return
      }
      case "abort":
        waiting.get(message.call)?.abort()
        waiting.delete(message.call)
        return
      case "fix":
        host.fix(message.diagnostic, message.action)
        return
      case "error":
        console.error(`Code Editor: ${message.message}`)
    }
  }

  return {
    receive,
    /** The file to show and how. The one before keeps its place for when it's back. */
    update: (document: CodeDocument, next: CodePageOptions) => {
      const before = options
      const isAnother = document !== wanted
      wanted = document
      options = next
      if (isAnother || !current || !before) {
        show()
        return
      }
      const changed = getChangedOptions(before, next)
      if (Object.keys(changed).length > 0) {
        post({ type: "options", options: changed })
      }
    },
    setLook: (next: CodePageLook) => {
      look = next
      if (current) post({ type: "look", ...look })
      else show()
    },
    setParts: (next: readonly CodePagePart[]) => {
      if (JSON.stringify(next) === JSON.stringify(parts)) return
      parts = next
      if (current) post({ type: "parts", parts })
    },
    setInset: (bottom: number) => post({ type: "inset", bottom }),
    /** Where what is being typed in ends on the page, or null when it can't say. */
    locate: () =>
      new Promise<number | null>((resolve) => {
        if (!isReady) {
          resolve(null)
          return
        }
        locate?.(null)
        locate = resolve
        post({ type: "locate" })
      }),
    /** The page is gone; it says when it's back. */
    lose: () => {
      isReady = false
      current = null
      locate?.(null)
      leave(null)
      for (const controller of waiting.values()) controller.abort()
      waiting.clear()
      host.set({ engine: null, isFocused: false, problems: [] })
    },
  }
}

type CodePage = ReturnType<typeof createCodePage>

export { createCodePage }
export type { CodeEditorRemote, CodePage, CodePageHost }
