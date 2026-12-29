// A language server behind the Code Editor: names as you type, documentation
// under the pointer, go to definition, references, rename, format and the
// problems it finds. The app runs the server and gives a connection to it;
// the protocol is CodeMirror's client. What the server writes is drawn from a
// short list of tags, so nothing it sends can run in the page.

import { setDiagnostics } from "@codemirror/lint"
import {
  findReferencesKeymap,
  formatKeymap,
  hoverTooltips,
  jumpToDefinition,
  jumpToDefinitionKeymap,
  LSPClient,
  LSPPlugin,
  serverCompletion,
  signatureHelp,
  type Transport,
  Workspace,
  type WorkspaceFile,
} from "@codemirror/lsp-client"
import {
  EditorSelection,
  type Extension,
  StateEffect,
  StateField,
  type Text,
} from "@codemirror/state"
import {
  type Command,
  EditorView,
  keymap,
  showTooltip,
  type Tooltip,
  ViewPlugin,
} from "@codemirror/view"

import type { CodePosition } from "@/registry/bases/__base__/lib/code-editor-model"
import {
  getCodeLanguage,
  highlightCode,
} from "@/registry/bases/__base__/lib/syntax-highlight-model"
import { getSyntaxTokenClassName } from "@/registry/bases/__base__/ui/syntax-highlight-tokens"

/** Edits to a file that no editor has open, for the app to make. */
type LanguageServerFileEdits = {
  uri: string
  edits: readonly { from: CodePosition; to: CodePosition; text: string }[]
}

type LanguageServerOptions = {
  /** Sends and receives the protocol's JSON. See `createSocketTransport`. */
  transport: Transport
  /** The project's folder: `file:///work/shop`. */
  rootUri?: string
  /** What this server asks for when it starts. */
  initializationOptions?: unknown
  /** Opens a file's tab, for a definition that is in another one. */
  onOpenFile?: (uri: string) => void
  /**
   * Edits files that aren't open, for a rename that reaches them. Without it,
   * such a rename changes nothing and says why.
   */
  onEditFiles?: (files: readonly LanguageServerFileEdits[]) => void
  /** Milliseconds an answer may take. Default: 10,000. */
  timeout?: number
}

type LanguageServer = {
  /**
   * What an editor of this file takes as `extensions`. The same file gives the
   * same one, so it can be called in the render. `language` is the protocol's
   * name (`typescriptreact`), read from the file's when left out.
   */
  open: (uri: string, language?: string) => Extension
  /** CodeMirror's client, for requests of your own. */
  client: LSPClient
  /** Lets go of the server. The connection itself is the app's to close. */
  disconnect: () => void
}

// MARK: The protocol

type Position = { line: number; character: number }
type ServerRange = { start: Position; end: Position }
type TextEdit = { range: ServerRange; newText: string }
type WorkspaceEdit = {
  changes?: Record<string, TextEdit[]>
  documentChanges?: { textDocument?: { uri: string }; edits?: TextEdit[] }[]
}
type Problem = {
  range: ServerRange
  severity?: number
  message: string
  source?: string
  code?: string | number
}

/** The protocol's names, where they aren't Syntax Highlight's. */
const LANGUAGE_IDS: Record<string, string> = {
  bash: "shellscript",
  docker: "dockerfile",
  js: "javascript",
  jsx: "javascriptreact",
  md: "markdown",
  py: "python",
  sh: "shellscript",
  ts: "typescript",
  tsx: "typescriptreact",
  yml: "yaml",
}

function getLanguageId(uri: string) {
  const language =
    getCodeLanguage(undefined, uri.split("/").at(-1)) ?? "plaintext"
  return LANGUAGE_IDS[language] ?? language
}

const toOffset = (doc: Text, { line, character }: Position) => {
  const { from, to } = doc.line(Math.min(doc.lines, line + 1))
  return Math.min(to, from + character)
}

// MARK: Open files

/** How long a file may take to open before a jump to it is given up. */
const OPENING = 5000

type OpenFile = WorkspaceFile & { views: EditorView[] }

/** The files editors have open, each with every editor that shows it. */
class OpenFiles extends Workspace {
  override files: OpenFile[] = []
  private readonly versions = new Map<string, number>()
  private readonly waiting = new Map<string, (view: EditorView) => void>()
  private readonly show: LanguageServerOptions["onOpenFile"]

  constructor(client: LSPClient, show: LanguageServerOptions["onOpenFile"]) {
    super(client)
    this.show = show
  }

  private nextVersion(uri: string) {
    const version = (this.versions.get(uri) ?? -1) + 1
    this.versions.set(uri, version)
    return version
  }

  override syncFiles(): ReturnType<Workspace["syncFiles"]> {
    return this.files.flatMap((file) => {
      const plugins = file.views.flatMap((view) => LSPPlugin.get(view) ?? [])
      const [first] = plugins
      if (!first || first.unsyncedChanges.empty) return []
      const update = {
        file,
        prevDoc: file.doc,
        changes: first.unsyncedChanges,
      }
      file.doc = first.view.state.doc
      file.version = this.nextVersion(file.uri)
      for (const plugin of plugins) plugin.clear()
      return [update]
    })
  }

  override openFile(uri: string, languageId: string, view: EditorView) {
    const open = this.files.find((file) => file.uri === uri)
    if (open) {
      // The new editor starts from the text as it is: the server has to too.
      this.client.sync()
      open.views.push(view)
    } else {
      const file: OpenFile = {
        uri,
        languageId,
        version: this.nextVersion(uri),
        doc: view.state.doc,
        views: [view],
        getView: (main) =>
          main && file.views.includes(main) ? main : (file.views[0] ?? null),
      }
      this.files.push(file)
      this.client.didOpen(file)
    }
    this.waiting.get(uri)?.(view)
    this.waiting.delete(uri)
  }

  override closeFile(uri: string, view: EditorView) {
    const file = this.files.find((open) => open.uri === uri)
    if (!file) return
    file.views = file.views.filter((other) => other !== view)
    if (file.views.length > 0) return
    this.files = this.files.filter((other) => other !== file)
    this.client.didClose(uri)
  }

  override async displayFile(uri: string) {
    this.show?.(uri)
    const view =
      this.getFile(uri)?.getView() ??
      (this.show
        ? await new Promise<EditorView | null>((resolve) => {
            this.waiting.set(uri, resolve)
            setTimeout(() => {
              this.waiting.delete(uri)
              resolve(null)
            }, OPENING)
          })
        : null)
    view?.focus()
    return view
  }
}

// MARK: Problems

const SEVERITIES = ["error", "warning", "info", "hint"] as const

/** What the server found, in the editors that show the file. */
function publishDiagnostics(
  client: LSPClient,
  {
    uri,
    version,
    diagnostics,
  }: {
    uri: string
    version?: number | null
    diagnostics: Problem[]
  }
) {
  const file = client.workspace.getFile(uri) as OpenFile | null
  // About a text that has been typed over: the next one is on its way.
  if (!file || (version != null && version !== file.version)) return false
  for (const view of file.views) {
    const plugin = LSPPlugin.get(view)
    if (!plugin) continue
    const move = (at: Position) =>
      plugin.unsyncedChanges.mapPos(toOffset(plugin.syncedDoc, at))
    view.dispatch(
      setDiagnostics(
        view.state,
        diagnostics.map(({ range, severity, message, source, code }) => ({
          from: move(range.start),
          to: move(range.end),
          severity: SEVERITIES[(severity ?? 1) - 1] ?? "error",
          message,
          source:
            code === undefined
              ? source
              : source
                ? `${source}(${code})`
                : `${code}`,
        }))
      )
    )
  }
  return true
}

/** Tells the server what was typed once typing rests, so it checks it. */
const syncer = ViewPlugin.define((view) => {
  let timer: ReturnType<typeof setTimeout> | undefined
  return {
    update: ({ docChanged }) => {
      if (!docChanged) return
      clearTimeout(timer)
      timer = setTimeout(() => LSPPlugin.get(view)?.client.sync(), 500)
    },
    destroy: () => clearTimeout(timer),
  }
})

// MARK: Rename

const setRename = StateEffect.define<Tooltip | null>()

const renameField = StateField.define<Tooltip | null>({
  create: () => null,
  update: (current, { effects, docChanged }) => {
    for (const effect of effects) if (effect.is(setRename)) return effect.value
    return docChanged ? null : current
  },
  provide: (field) => showTooltip.from(field),
})

/** A field under the name, for the new one: Enter renames, Escape leaves it. */
const startRename: Command = (view) => {
  const plugin = LSPPlugin.get(view)
  const word = view.state.wordAt(view.state.selection.main.head)
  if (!plugin?.client.serverCapabilities?.renameProvider || !word) return false
  if (view.state.readOnly) return false
  const name = view.state.sliceDoc(word.from, word.to)
  const close = () => view.dispatch({ effects: setRename.of(null) })
  const create = () => {
    const input = view.dom.ownerDocument.createElement("input")
    input.className = "cm-code-rename"
    input.dataset.slot = "code-editor-rename"
    input.value = name
    input.size = Math.max(name.length + 2, 16)
    input.setAttribute("aria-label", `New name for ${name}`)
    input.spellcheck = false
    input.autocapitalize = "off"
    input.addEventListener("blur", () => {
      if (view.state.field(renameField, false)) close()
    })
    input.addEventListener("keydown", (event) => {
      event.stopPropagation()
      if (event.isComposing) return
      if (event.key !== "Enter" && event.key !== "Escape") return
      event.preventDefault()
      const next = input.value.trim()
      view.focus()
      if (event.key === "Enter" && next && next !== name) {
        void rename(plugin, word.from, next)
      }
    })
    return { dom: input, mount: () => input.select() }
  }
  view.dispatch({ effects: setRename.of({ pos: word.from, create }) })
  return true
}

const renamers = new WeakMap<LSPClient, LanguageServerOptions["onEditFiles"]>()

async function rename(plugin: LSPPlugin, at: number, newName: string) {
  const { client, uri } = plugin
  client.sync()
  try {
    await client.withMapping(async (mapping) => {
      const answer = await client.request<object, WorkspaceEdit | null>(
        "textDocument/rename",
        { newName, position: plugin.toPosition(at), textDocument: { uri } }
      )
      const changes = Object.entries(answer?.changes ?? {})
      for (const { textDocument, edits } of answer?.documentChanges ?? []) {
        if (textDocument && edits) changes.push([textDocument.uri, edits])
      }
      const closed = changes.filter(([file]) => !client.workspace.getFile(file))
      const edit = renamers.get(client)
      if (closed.length > 0 && !edit) {
        const files = closed.length === 1 ? "1 file" : `${closed.length} files`
        throw new Error(`it's used in ${files} that can't be edited here`)
      }
      for (const [file, edits] of changes) {
        if (!client.workspace.getFile(file)) continue
        client.workspace.updateFile(file, {
          changes: edits.map(({ range, newText }) => ({
            from: mapping.mapPosition(file, range.start),
            to: mapping.mapPosition(file, range.end),
            insert: newText,
          })),
          userEvent: "rename",
        })
      }
      if (closed.length === 0) return
      const toPosition = ({ line, character }: Position) => ({
        line: line + 1,
        column: character + 1,
      })
      edit?.(
        closed.map(([file, edits]) => ({
          uri: file,
          edits: edits.map(({ range, newText }) => ({
            from: toPosition(range.start),
            to: toPosition(range.end),
            text: newText,
          })),
        }))
      )
    })
  } catch (error) {
    plugin.reportError(
      `${newName} wasn't used`,
      error instanceof Error ? error : String(error)
    )
  }
}

/** ⌘-click (Ctrl-click) goes to where a name is defined. */
const clickToDefinition = EditorView.domEventHandlers({
  mousedown: (event, view) => {
    const isMac = /Mac|iP/.test(
      view.dom.ownerDocument.defaultView?.navigator.platform ?? ""
    )
    const isHeld = isMac ? event.metaKey : event.ctrlKey
    if (event.button !== 0 || !isHeld || event.altKey || event.shiftKey) {
      return false
    }
    const at = view.posAtCoords({ x: event.clientX, y: event.clientY })
    if (at === null || !view.state.wordAt(at)) return false
    view.dispatch({ selection: EditorSelection.cursor(at) })
    return jumpToDefinition(view)
  },
})

// MARK: Documentation

/** What documentation is written with. Anything else is read as its text. */
const TAGS = new Set(
  "a b blockquote br code del em h1 h2 h3 h4 h5 h6 hr i li ol p pre s strong sub sup table tbody td th thead tr ul".split(
    " "
  )
)
/** Not even their text. */
const DROPPED = new Set(["iframe", "object", "script", "style", "template"])

/** The code of an example, in the editor's colours. */
function drawCode(page: Document, code: Element) {
  const language = /\blanguage-([\w+#-]+)/.exec(code.className)?.[1]
  for (const line of code.querySelectorAll("br")) line.replaceWith("\n")
  const element = page.createElement("code")
  const lines = highlightCode(
    code.textContent?.trimEnd() ?? "",
    language ?? null
  )
  lines.forEach(({ tokens }, index) => {
    if (index > 0) element.append("\n")
    for (const token of tokens) {
      const span = page.createElement("span")
      span.className = getSyntaxTokenClassName(token)
      span.textContent = token.content
      element.append(span)
    }
  })
  return element
}

function copySafely(page: Document, from: Node, to: Node) {
  for (const node of from.childNodes) {
    if (node.nodeType === Node.TEXT_NODE) {
      to.appendChild(page.createTextNode(node.textContent ?? ""))
      continue
    }
    if (!(node instanceof Element)) continue
    const name = node.localName
    if (DROPPED.has(name)) continue
    if (name === "code" && node.parentElement?.localName === "pre") {
      to.appendChild(drawCode(page, node))
      continue
    }
    const link = name === "a" ? node.getAttribute("href") : null
    const isSafe = link !== null && /^https?:\/\//i.test(link)
    if (!TAGS.has(name) || (name === "a" && !isSafe)) {
      copySafely(page, node, to)
      continue
    }
    const element = page.createElement(name)
    if (isSafe) {
      element.setAttribute("href", link)
      element.setAttribute("target", "_blank")
      element.setAttribute("rel", "noreferrer")
    }
    copySafely(page, node, element)
    to.appendChild(element)
  }
}

function cleanDocumentation(html: string) {
  const page = new DOMParser().parseFromString(html, "text/html")
  const clean = page.createElement("div")
  copySafely(page, page.body, clean)
  return clean.innerHTML
}

// MARK: Look

const languageServerTheme = EditorView.theme({
  ".cm-lsp-documentation": {
    maxHeight: "16rem",
    overflowY: "auto",
    padding: "var(--density-4) var(--density-8)",
  },
  ".cm-lsp-documentation p, .cm-lsp-documentation pre": { margin: "0" },
  ".cm-lsp-documentation > * + *": { marginTop: "var(--density-8)" },
  ".cm-lsp-documentation ul, .cm-lsp-documentation ol": {
    margin: "0",
    paddingInlineStart: "1.25em",
  },
  ".cm-lsp-documentation ul": { listStyle: "disc" },
  ".cm-lsp-documentation ol": { listStyle: "decimal" },
  ".cm-lsp-documentation code": {
    fontFamily: "var(--font-mono)",
    fontSize: "var(--type-code-size)",
  },
  ".cm-lsp-documentation pre": { whiteSpace: "pre-wrap" },
  ".cm-lsp-documentation hr": {
    height: "1px",
    border: "none",
    backgroundColor: "var(--border)",
  },
  ".cm-lsp-documentation a": {
    color: "var(--primary-text)",
    textDecoration: "underline",
    textUnderlineOffset: "3px",
  },
  ".cm-tooltip.cm-lsp-signature-tooltip": {
    maxWidth: "30em",
    maxHeight: "14em",
    overflowY: "auto",
    padding: "var(--density-4) var(--density-12)",
    borderRadius: "revert-layer",
  },
  ".cm-lsp-signature-tooltip .cm-lsp-signature": {
    fontFamily: "var(--font-mono)",
    fontSize: "var(--type-code-size)",
  },
  ".cm-lsp-signature-tooltip .cm-lsp-active-parameter": {
    color: "var(--primary-text)",
    fontWeight: "700",
  },
  ".cm-lsp-signature-tooltip .cm-lsp-documentation": {
    padding: "var(--density-4) 0 0",
    fontSize: "inherit",
    color: "var(--muted-foreground)",
  },
  ".cm-lsp-signature-tooltip .cm-lsp-signature-num": {
    position: "static",
    fontFamily: "inherit",
    fontSize: "inherit",
    lineHeight: "inherit",
    color: "var(--muted-foreground)",
  },
  ".cm-lsp-signature-tooltip.cm-lsp-signature-multiple": {
    paddingInlineStart: "var(--density-12)",
  },
  ".cm-tooltip.cm-code-rename": {
    padding: "var(--density-4) var(--density-8)",
    fontFamily: "var(--font-mono)",
    fontSize: "max(var(--type-code-size), var(--code-editor-field-size, 0px))",
    outline: "none",
  },
  // Where a name is used, under the code.
  ".cm-lsp-reference-panel": {
    maxHeight: "12rem",
    padding: "var(--density-8)",
    borderTop: "1px solid var(--border)",
    backgroundColor: "var(--code-editor-surface)",
    fontFamily: "inherit",
    outline: "none",
  },
  ".cm-lsp-reference-panel .cm-lsp-reference-file": {
    padding: "var(--density-4) var(--density-8)",
    fontFamily: "var(--font-sans)",
    fontWeight: "500",
  },
  ".cm-lsp-reference-panel .cm-lsp-reference": {
    padding: "var(--density-2) var(--density-8)",
    borderRadius: "var(--radius-nested)",
  },
  ".cm-lsp-reference-panel .cm-lsp-reference[aria-selected]": {
    backgroundColor: "var(--active)",
  },
  ".cm-lsp-reference-panel .cm-lsp-reference-line": {
    color: "var(--syntax-comment)",
    opacity: "1",
  },
  // What went wrong, over the code.
  ".cm-dialog.cm-lsp-message": {
    padding:
      "var(--density-8) var(--density-32) var(--density-8) var(--density-16)",
    borderBottom: "1px solid var(--border)",
    backgroundColor: "var(--code-editor-surface)",
    fontFamily: "var(--font-sans)",
    fontSize: "var(--type-base-size)",
    lineHeight: "var(--type-base-leading)",
  },
  ".cm-dialog.cm-lsp-message button[type=submit]": { display: "none" },
  ".cm-dialog-close": {
    color: "var(--muted-foreground)",
    cursor: "pointer",
  },
})

// MARK: Connecting

/** Connects editors to a language server. Make one for each server, outside React. */
function connectLanguageServer({
  transport,
  rootUri,
  initializationOptions,
  onOpenFile,
  onEditFiles,
  timeout = 10_000,
}: LanguageServerOptions): LanguageServer {
  const client = new LSPClient({
    rootUri,
    initializationOptions,
    timeout,
    sanitizeHTML: cleanDocumentation,
    workspace: (owner) => new OpenFiles(owner, onOpenFile),
    extensions: [
      // The server's names alone, as in VS Code: it knows the file's words too.
      serverCompletion({ override: true }),
      hoverTooltips(),
      signatureHelp(),
      keymap.of([
        ...formatKeymap,
        ...jumpToDefinitionKeymap,
        ...findReferencesKeymap,
        { key: "F2", run: startRename, preventDefault: true },
      ]),
      clickToDefinition,
      renameField,
      languageServerTheme,
      {
        clientCapabilities: {
          textDocument: { publishDiagnostics: { versionSupport: true } },
        },
        notificationHandlers: {
          "textDocument/publishDiagnostics": publishDiagnostics,
        },
        editorExtension: syncer,
      },
    ],
  }).connect(transport)
  renamers.set(client, onEditFiles)
  const files = new Map<string, Extension>()
  return {
    client,
    open: (uri, language = getLanguageId(uri)) => {
      const key = `${language} ${uri}`
      const known = files.get(key) ?? client.plugin(uri, language)
      files.set(key, known)
      return known
    },
    disconnect: () => client.disconnect(),
  }
}

/** A connection over a WebSocket that passes the protocol's JSON along. */
function createSocketTransport(socket: WebSocket): Transport {
  const handlers = new Map<
    (message: string) => void,
    (event: MessageEvent) => void
  >()
  return {
    send: (message) => {
      // What is said before it's open waits for it.
      if (socket.readyState === WebSocket.CONNECTING) {
        socket.addEventListener("open", () => socket.send(message), {
          once: true,
        })
      } else socket.send(message)
    },
    subscribe: (handler) => {
      const listen = (event: MessageEvent) => handler(String(event.data))
      handlers.set(handler, listen)
      socket.addEventListener("message", listen)
    },
    unsubscribe: (handler) => {
      const listen = handlers.get(handler)
      if (listen) socket.removeEventListener("message", listen)
      handlers.delete(handler)
    },
  }
}

export { connectLanguageServer, createSocketTransport }
export type { LanguageServer, LanguageServerFileEdits, LanguageServerOptions }
