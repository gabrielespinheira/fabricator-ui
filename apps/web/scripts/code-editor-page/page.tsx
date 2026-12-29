// The page a React Native Code Editor draws its code in: the website's own
// Code Editor, told what to show by the app (registry/native/lib/code-editor-page)
// and telling it what was typed. Built into one offline file by
// build-code-editor-page.mts.

import * as React from "react"
import { isolateHistory } from "@codemirror/commands"
import { type ChangeSet, Transaction } from "@codemirror/state"
import { createRoot } from "react-dom/client"

import {
  type CodeDocument,
  type CodeDocumentEngine,
  type CodeDocumentView,
  createCodeDocument,
  fromDocument,
} from "@/registry/bases/__base__/lib/code-document"
import {
  type CodeEditorEngine,
  getLanguages,
} from "@/registry/bases/__base__/lib/code-editor-engine"
import type { SuggestCode } from "@/registry/bases/__base__/lib/code-editor-types"
import {
  CodeEditor,
  CodeEditorAsk,
  CodeEditorConflicts,
  CodeEditorContent,
  CodeEditorDiff,
  CodeEditorFind,
  CodeEditorMark,
  CodeEditorMinimap,
  CodeEditorProposal,
  CodeEditorSuggestions,
} from "@/registry/bases/__base__/ui/code-editor"
import {
  useCodeEditor,
  useCodeEditorAnswer,
} from "@/registry/bases/__base__/ui/code-editor-context"
import { createCodeLink } from "@/registry/native/lib/code-editor-link"
import {
  CODE_PAGE_PROTOCOL,
  type CodeEditorMessage,
  type CodePageMessage,
  type CodePageOptions,
  type CodePagePart,
  type CodePageState,
} from "@/registry/native/lib/code-editor-messages"

declare global {
  interface Window {
    ReactNativeWebView?: { postMessage: (message: string) => void }
    /** What the app calls with each message. */
    receiveFromApp: (message: CodePageMessage) => void
  }
}

function post(message: CodeEditorMessage) {
  window.ReactNativeWebView?.postMessage(JSON.stringify(message))
}

// MARK: The file

/** How many edits arrive before the app is told, when none go back to it. */
const SEEN_EVERY = 16

function toEdits(changes: ChangeSet) {
  const edits: { from: number; to: number; insert: string }[] = []
  changes.iterChanges((from, to, _start, _end, insert) => {
    edits.push({ from, to, insert: insert.toString() })
  })
  return edits
}

/**
 * The app's document, copied. What is typed goes in here at once and to the
 * app after; undo is asked of the app, which has the history.
 */
function createCopy({
  file,
  text,
  options,
  viewState,
}: Extract<CodePageMessage, { type: "open" }>) {
  const copy = createCodeDocument({
    text,
    filename: options.filename ?? undefined,
    language: options.language ?? undefined,
  })
  const link = createCodeLink(false)
  let view: CodeDocumentView | null = null
  const ask = (type: "undo" | "redo" | "undoSelection") => () => {
    post({ type, file })
    return true
  }
  const engine: CodeDocumentEngine = {
    get state() {
      return copy.engine.state
    },
    attach: (attached) => {
      view = attached
      return copy.engine.attach(attached)
    },
    receive: (transaction, from) => {
      copy.engine.receive(transaction, from)
      post({
        type: "edit",
        file,
        edit: transaction.docChanged ? link.send(transaction.changes) : null,
        selection: transaction.newSelection.toJSON(),
        userEvent: transaction.annotation(Transaction.userEvent) ?? null,
        time: transaction.annotation(Transaction.time) ?? Date.now(),
        isolate: transaction.annotation(isolateHistory) ?? null,
        addToHistory: transaction.annotation(Transaction.addToHistory) ?? true,
      })
    },
    undo: ask("undo"),
    redo: ask("redo"),
    undoSelection: ask("undoSelection"),
    rewind: copy.engine.rewind,
  }
  const document: CodeDocument = Object.create(copy, {
    engine: { value: engine },
  })
  return {
    file,
    document,
    /** Where the person was when the app last showed it. */
    viewState,
    settle: link.settle,
    receive: ({
      edit,
      author,
      selection,
    }: Extract<CodePageMessage, { type: "edit" }>) => {
      if (edit) {
        copy.edit(toEdits(link.receive(edit)), author ? { author } : undefined)
      }
      if (selection) {
        view?.dispatch({
          selection: link.placeSelection(selection),
          annotations: fromDocument.of(true),
          scrollIntoView: true,
        })
      }
      if (link.unsaid >= SEEN_EVERY) {
        post({ type: "seen", file, seen: link.say() })
      }
    },
  }
}

type Copy = ReturnType<typeof createCopy>

// MARK: The parts

let calls = 0
const answers = new Map<number, (value: unknown) => void>()

/** The functions a part was given, each asking the app to run its own. */
function getCallbacks({ id, name, calls: names }: CodePagePart) {
  return Object.fromEntries(
    names.map((callback) => {
      if (name === "suggestions") {
        const suggest: SuggestCode = ({ signal, ...request }) => {
          calls += 1
          const call = calls
          return new Promise((resolve) => {
            answers.set(call, resolve as (value: unknown) => void)
            signal.addEventListener("abort", () => {
              if (!answers.delete(call)) return
              post({ type: "abort", call })
              resolve(null)
            })
            post({
              type: "call",
              part: id,
              name: callback,
              given: request,
              call,
            })
          })
        }
        return [callback, suggest]
      }
      return [
        callback,
        (given: unknown) =>
          post({ type: "call", part: id, name: callback, given, call: null }),
      ]
    })
  )
}

const PARTS: Record<CodePagePart["name"], React.ComponentType<never>> = {
  ask: CodeEditorAsk,
  conflicts: CodeEditorConflicts,
  find: CodeEditorFind,
  mark: CodeEditorMark,
  minimap: CodeEditorMinimap,
  proposal: CodeEditorProposal,
  suggestions: CodeEditorSuggestions,
}

const Part = React.memo(function Part({ part }: { part: CodePagePart }) {
  const Component = PARTS[part.name] as React.ComponentType<
    Record<string, unknown>
  >
  const callbacks = React.useMemo(() => getCallbacks(part), [part])
  return <Component {...part.props} {...callbacks} />
})

// MARK: What the app hears

/** How long someone rests somewhere before the app remembers it. */
const VIEW_STATE_PAUSE = 200

function useViewState(file: number, engine: CodeEditorEngine | null) {
  React.useEffect(() => {
    if (!engine) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const tell = () =>
      post({ type: "viewState", file, state: engine.getViewState() })
    const rest = () => {
      clearTimeout(timer)
      timer = setTimeout(tell, VIEW_STATE_PAUSE)
    }
    const stops = [engine.subscribe(rest), engine.onScroll(rest)]
    document.addEventListener("selectionchange", rest)
    return () => {
      clearTimeout(timer)
      document.removeEventListener("selectionchange", rest)
      for (const stop of stops) stop()
    }
  }, [file, engine])
}

function Save() {
  useCodeEditorAnswer({
    save: () => {
      post({ type: "save" })
      return true
    },
  })
  return null
}

function Commands() {
  const { engine } = useCodeEditor()
  useCodeEditorAnswer({
    openCommands: () => {
      if (!engine) return false
      post({ type: "commands", commands: engine.getCommands() })
      return true
    },
  })
  return null
}

let engineOnPage: CodeEditorEngine | null = null

/** Tells the app what its own parts show. */
function Report({ copy: { file, viewState } }: { copy: Copy }) {
  const { engine, caret, isFocused, languageLabel, problems, settings } =
    useCodeEditor()
  const { wordWrap } = settings
  const last = React.useRef<Partial<CodePageState>>({})
  React.useLayoutEffect(() => {
    engineOnPage = engine
    last.current = {}
    if (engine && viewState) engine.setViewState(viewState)
    return () => {
      engineOnPage = null
    }
  }, [engine, viewState])
  React.useLayoutEffect(() => {
    if (!engine) return
    const next = { caret, isFocused, languageLabel, problems, wordWrap }
    const state = Object.fromEntries(
      Object.entries(next).filter(
        ([key, value]) => last.current[key as keyof CodePageState] !== value
      )
    )
    last.current = next
    if (Object.keys(state).length > 0) post({ type: "state", file, state })
  }, [engine, file, caret, isFocused, languageLabel, problems, wordWrap])
  React.useEffect(() => {
    if (!engine) return
    // Painted, so what the app drew in the meantime can go.
    const frame = requestAnimationFrame(() =>
      requestAnimationFrame(() => post({ type: "drawn", file }))
    )
    return () => cancelAnimationFrame(frame)
  }, [engine, file])
  useViewState(file, engine)
  // The height all of the code takes, for an editor with none of its own.
  React.useEffect(() => {
    const sizer = document.querySelector<HTMLElement>(".cn-code-editor-sizer")
    if (!engine || !sizer) return
    const observer = new ResizeObserver(() =>
      post({ type: "height", height: sizer.offsetHeight })
    )
    observer.observe(sizer, { box: "border-box" })
    return () => observer.disconnect()
  }, [engine])
  return null
}

// MARK: The page

type PageState = {
  copy: Copy
  options: CodePageOptions
  parts: readonly CodePagePart[]
}

function Page({ copy, options, parts }: PageState) {
  const { diff } = options
  const Content = diff ? CodeEditorDiff : CodeEditorContent
  const diagnostics = options.diagnostics.map((diagnostic, index) => ({
    ...diagnostic,
    actions: diagnostic.actions?.map((label, action) => ({
      label,
      run: () => post({ type: "fix", diagnostic: index, action }),
    })),
  }))
  return (
    <CodeEditor
      document={copy.document}
      filename={options.filename ?? undefined}
      language={options.language ?? undefined}
      original={options.original ?? undefined}
      settings={options.settings}
      readOnly={options.isReadOnly}
      disabled={options.isDisabled}
      diagnostics={diagnostics}
      // The app decides when there is a page at all.
      loading="eager"
      className="page-editor"
    >
      <Content
        {...diff}
        aria-label={options.label ?? undefined}
        placeholder={options.placeholder ?? undefined}
        showLineNumbers={options.showLineNumbers}
      >
        {parts.map((part) => (
          <Part key={part.id} part={part} />
        ))}
        {options.canSave ? <Save /> : null}
        <Commands />
        <Report copy={copy} />
      </Content>
    </CodeEditor>
  )
}

const root = createRoot(document.getElementById("root") as HTMLElement)
let page: PageState | null = null

function show(changes: Partial<PageState>) {
  page = { ...page, ...changes } as PageState
  root.render(<Page {...page} />)
}

/** Parts that say the same stay the same objects, so they don't render again. */
function keepParts(next: readonly CodePagePart[]) {
  const before = new Map(page?.parts.map((part) => [part.id, part]))
  return next.map((part) => {
    const last = before.get(part.id)
    return last && JSON.stringify(last) === JSON.stringify(part) ? last : part
  })
}

/** Where what is being typed in ends: the caret's line, or a field over the code. */
function getFocusEnd() {
  const view = engineOnPage?.view
  const { activeElement } = document
  if (view?.hasFocus) {
    return view.coordsAtPos(view.state.selection.main.head)?.bottom ?? null
  }
  return activeElement && activeElement !== document.body
    ? activeElement.getBoundingClientRect().bottom
    : null
}

function receive(message: CodePageMessage) {
  switch (message.type) {
    case "look": {
      const { documentElement } = document
      documentElement.classList.toggle("dark", message.isDark)
      documentElement.dir = message.isRtl ? "rtl" : "ltr"
      if (message.motion) documentElement.dataset.motion = message.motion
      else delete documentElement.dataset.motion
      for (const [name, value] of Object.entries(message.variables)) {
        documentElement.style.setProperty(name, value)
      }
      return
    }
    case "open":
      show({
        copy: createCopy(message),
        options: message.options,
        parts: keepParts(message.parts),
      })
      return
    case "options":
      if (page) show({ options: { ...page.options, ...message.options } })
      return
    case "parts":
      show({ parts: keepParts(message.parts) })
      return
    case "edit":
      if (page?.copy.file === message.file) page.copy.receive(message)
      return
    case "seen":
      if (page?.copy.file === message.file) page.copy.settle(message.seen)
      return
    case "run":
      engineOnPage?.run(message.command)
      return
    case "insert":
      engineOnPage?.insert(message.text)
      return
    case "reveal":
      engineOnPage?.reveal(message.target, message.options)
      return
    case "viewState":
      engineOnPage?.setViewState(message.state)
      return
    case "focus":
      engineOnPage?.focus()
      return
    case "blur":
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur()
      }
      return
    case "inset":
      document.body.style.paddingBottom = `${message.bottom}px`
      return
    case "locate":
      post({ type: "located", bottom: getFocusEnd() })
      return
    case "answer": {
      const resolve = answers.get(message.call)
      answers.delete(message.call)
      resolve?.(message.value)
    }
  }
}

window.receiveFromApp = receive
window.addEventListener("error", ({ message }) =>
  post({ type: "error", message })
)
window.addEventListener("unhandledrejection", ({ reason }) =>
  post({ type: "error", message: String(reason) })
)
post({ type: "ready", protocol: CODE_PAGE_PROTOCOL })
post({ type: "languages", languages: getLanguages() })
