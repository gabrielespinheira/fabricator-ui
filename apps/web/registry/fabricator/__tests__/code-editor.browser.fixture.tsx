// The scenes code-editor.browser.mjs drives, on the harness's bundler.
import * as React from "react"
import { createRoot } from "react-dom/client"

import { createCodeDocument } from "@/registry/bases/__base__/lib/code-document"
import type { CodeHighlighter } from "@/registry/bases/__base__/lib/code-editor-highlight"
import { connectLanguageServer } from "@/registry/bases/__base__/lib/code-editor-lsp"
import {
  CodeEditor,
  type CodeEditorActions,
  CodeEditorAsk,
  CodeEditorCommands,
  CodeEditorConflicts,
  CodeEditorContent,
  CodeEditorDiff,
  CodeEditorFind,
  CodeEditorMark,
  CodeEditorMinimap,
  CodeEditorProblems,
  CodeEditorProposal,
  type CodeEditorSettings,
  CodeEditorStatus,
  CodeEditorSuggestions,
  CodeEditorWidget,
} from "@/registry/bases/__base__/ui/code-editor"

const CODE = `import { toCsv } from "./csv"

export async function exportInvoices(account: string) {
  const rows = []
  for (const row of await load(account)) {
    rows.push(row)
  }
  return toCsv(rows)
}
`
const LONG = Array.from(
  { length: 400 },
  (_, index) => `const value${index + 1} = ${index}`
).join("\n")

type Page = {
  value: string
  saved: string | null
  setValue: (next: string) => void
  setProps: (next: Record<string, unknown>) => void
  isRefusing: boolean
  actions: CodeEditorActions | null
  release: () => void
  changes: number
  heard: unknown[]
  suggestion: string | null
}

const page: Page = {
  value: "",
  saved: null,
  setValue: () => {},
  setProps: () => {},
  isRefusing: false,
  actions: null,
  release: () => {},
  changes: 0,
  heard: [],
  suggestion: null,
}
Object.assign(window, { page })

/** Everything the row under the code can say, for the tests to read. */
const STATUS = [
  "problems",
  "caret",
  "indent",
  "lineEnding",
  "language",
] as const

const setActions = (actions: CodeEditorActions | null) => {
  page.actions = actions
}

function Parts() {
  return (
    <>
      <CodeEditorContent aria-label="invoices.ts">
        <CodeEditorFind />
        <CodeEditorMinimap />
        <CodeEditorCommands
          commands={[
            {
              label: "Open file…",
              run: () => {
                page.saved = "opened"
              },
            },
          ]}
        />
      </CodeEditorContent>
      <CodeEditorStatus items={STATUS} />
    </>
  )
}

/** Twelve lines, with one changed, one gone and one new, far enough apart to fold. */
const lines = (from: number, to: number) =>
  Array.from(
    { length: to - from + 1 },
    (_, index) => `const v${from + index} = 0`
  )
const BEFORE = lines(1, 40).join("\n")
const AFTER = [
  ...lines(1, 9),
  "const v10 = 1",
  ...lines(11, 19),
  ...lines(21, 30),
  "const extra = 1",
  ...lines(31, 40),
].join("\n")

const CONFLICT = `export const a = 1
<<<<<<< HEAD
export const b = "ours"
=======
export const b = "theirs"
export const c = 2
>>>>>>> feature
export const d = 3
<<<<<<< HEAD
export const e = 1
=======
export const e = 2
>>>>>>> feature
export function last(value: string) {
  return value
}
`

const NESTED = `class Store {
  items = new Map<string, number>()

  add(name: string) {
    if (name) {
${Array.from({ length: 40 }, (_, index) => `      this.items.set(name, ${index}) // ${"a long line that goes on ".repeat(4)}`).join("\n")}
    }
  }
}
`

function Marked() {
  const [state, setState] = React.useState({ line: 3, isOn: true })
  page.setProps = (next) => setState({ ...state, ...next })
  return (
    <CodeEditor
      actionsRef={setActions}
      defaultValue={CODE}
      onValueChange={(next) => {
        page.value = next
      }}
      filename="invoices.ts"
      className="h-96 w-full max-w-3xl"
    >
      <CodeEditorContent aria-label="invoices.ts">
        {state.isOn ? (
          <>
            <CodeEditorMark lines={[5, 7]} tone="warning" />
            <CodeEditorMark
              from={{ line: 8, column: 10 }}
              to={{ line: 8, column: 15 }}
              tone="destructive"
            />
            <CodeEditorWidget line={state.line}>
              <button type="button">Explain</button>
              <input aria-label="Reply" />
            </CodeEditorWidget>
            <CodeEditorWidget line={1} place="end">
              by Ada
            </CodeEditorWidget>
          </>
        ) : null}
      </CodeEditorContent>
      <CodeEditorStatus items={STATUS} />
    </CodeEditor>
  )
}

function Conflicted() {
  const [value, setValue] = React.useState(CONFLICT)
  const [count, setCount] = React.useState(-1)
  page.value = value
  page.changes = count
  return (
    <CodeEditor
      actionsRef={setActions}
      value={value}
      onValueChange={setValue}
      filename="values.ts"
      className="h-150 w-full max-w-3xl"
    >
      <CodeEditorContent aria-label="values.ts">
        <CodeEditorConflicts incoming="feature/b" onCountChange={setCount} />
      </CodeEditorContent>
      <CodeEditorStatus items={STATUS} />
    </CodeEditor>
  )
}

function Diff({
  view,
  loading,
}: {
  view: "split" | "unified"
  loading?: "eager"
}) {
  const [value, setValue] = React.useState(AFTER)
  const [{ width, ...props }, setProps] = React.useState<
    Record<string, unknown>
  >({ width: 960 })
  page.value = value
  page.setProps = setProps
  return (
    <div style={{ width: width as number }}>
      <CodeEditor
        actionsRef={setActions}
        original={BEFORE}
        value={value}
        onValueChange={setValue}
        filename="values.ts"
        className="h-120 w-full"
        loading={loading}
        {...props}
      >
        <CodeEditorDiff view={view} aria-label="values.ts">
          <CodeEditorFind />
        </CodeEditorDiff>
        <CodeEditorStatus items={STATUS} />
      </CodeEditor>
    </div>
  )
}

function Controlled({ text = CODE }: { text?: string }) {
  const [value, setValue] = React.useState(text)
  const [props, setProps] = React.useState<Record<string, unknown>>({})
  page.value = value
  page.setValue = setValue
  page.setProps = setProps
  return (
    <>
      <button type="button">Before</button>
      <CodeEditor
        actionsRef={setActions}
        value={value}
        onValueChange={(next) => {
          page.changes += 1
          if (!page.isRefusing) setValue(next)
        }}
        onSave={(next) => {
          page.saved = next
        }}
        filename="invoices.ts"
        className="h-96 w-full max-w-3xl"
        {...props}
      >
        <Parts />
      </CodeEditor>
      <button type="button">After</button>
    </>
  )
}

const FILES = [
  createCodeDocument({ text: CODE, filename: "invoices.ts" }),
  createCodeDocument({ text: LONG, filename: "values.ts" }),
]

/** The same code with its function renamed, a check put in and a line gone. */
const PROPOSED = CODE.replace(
  "exportInvoices(account: string) {",
  "exportCsv(account: string) {\n  if (!account) return null"
)
  .replace("    rows.push(row)\n", "    rows.push(row.id)\n")
  .replace("  return toCsv(rows)", "  const file = toCsv(rows)\n  return file")

function Proposed() {
  const [props, setProps] = React.useState<{
    text?: string | null
    isStreaming?: boolean
  }>({})
  page.setProps = setProps
  const { text = PROPOSED, isStreaming } = props
  return (
    <CodeEditor
      actionsRef={setActions}
      defaultValue={CODE}
      onValueChange={(next) => {
        page.value = next
      }}
      filename="invoices.ts"
      className="h-120 w-full max-w-3xl"
    >
      <CodeEditorContent aria-label="invoices.ts">
        {text === null ? null : (
          <CodeEditorProposal
            text={text}
            author="Claude"
            isStreaming={isStreaming}
            onSettle={(result) => page.heard.push(result)}
          />
        )}
      </CodeEditorContent>
      <CodeEditorStatus items={STATUS} />
    </CodeEditor>
  )
}
Object.assign(page, { proposed: PROPOSED })

function Assisted() {
  return (
    <CodeEditor
      actionsRef={setActions}
      defaultValue={CODE}
      onValueChange={(next) => {
        page.value = next
      }}
      filename="invoices.ts"
      className="h-96 w-full max-w-3xl"
    >
      <CodeEditorContent aria-label="invoices.ts">
        <CodeEditorSuggestions
          delay={50}
          suggest={async ({ before, after, position, language }) => {
            page.heard.push([before.length, after.length, position, language])
            return page.suggestion
          }}
        />
        <CodeEditorAsk onAsk={(question) => page.heard.push(question)} />
      </CodeEditorContent>
      <CodeEditorStatus items={STATUS} />
    </CodeEditor>
  )
}

function Checked() {
  const [isOn, setIsOn] = React.useState(true)
  page.setProps = (next) => setIsOn(next.isOn === true)
  return (
    <CodeEditor
      actionsRef={setActions}
      defaultValue={CODE}
      onValueChange={(next) => {
        page.value = next
      }}
      filename="invoices.ts"
      className="h-120 w-full max-w-3xl"
      diagnostics={
        isOn
          ? [
              {
                from: { line: 8, column: 10 },
                message: "Expected 2 arguments, but got 1.",
                source: "ts",
                code: 2554,
                actions: [
                  { label: "Add one", run: () => page.heard.push("added") },
                ],
              },
              {
                from: { line: 4, column: 9 },
                to: { line: 4, column: 13 },
                severity: "warning",
                message: "Variable 'rows' implicitly has type 'any[]'.",
                source: "ts",
                code: 7034,
              },
            ]
          : []
      }
    >
      <CodeEditorContent aria-label="invoices.ts" />
      <CodeEditorProblems />
      <CodeEditorStatus items={STATUS} />
    </CodeEditor>
  )
}

type Message = { id?: number; method: string; params: never }

/** A language server that knows one function, in this page. */
function createFakeServer() {
  let tell = (_message: string) => {}
  const answers: Record<string, (params: never) => unknown> = {
    initialize: () => ({
      capabilities: {
        textDocumentSync: 1,
        hoverProvider: true,
        definitionProvider: true,
        referencesProvider: true,
        renameProvider: true,
        completionProvider: { triggerCharacters: ["."] },
        signatureHelpProvider: { triggerCharacters: ["("] },
      },
    }),
    "textDocument/hover": () => ({
      contents: {
        kind: "markdown",
        value:
          "```typescript\nfunction toCsv(rows: Row[]): string\n```\nWrites **rows** as a file. <img src=x onerror=\"page.saved = 'run'\"><script>page.saved = 'run'</script>[Docs](https://example.com) [Bad](javascript:alert(1))",
      },
    }),
    "textDocument/completion": () => ({
      isIncomplete: false,
      items: [{ label: "toCsvFile", kind: 3, detail: "(rows: Row[]) => File" }],
    }),
    "textDocument/signatureHelp": () => ({
      signatures: [
        {
          label: "toCsv(rows: Row[], separator?: string): string",
          parameters: [
            { label: "rows: Row[]" },
            { label: "separator?: string" },
          ],
          documentation: "Writes rows as a file.",
        },
      ],
      activeSignature: 0,
      activeParameter: 0,
    }),
    "textDocument/definition": () => [
      { uri: "file:///shop/csv.ts", range: at(1, 16, 21) },
    ],
    "textDocument/references": () => [
      { uri: "file:///shop/invoices.ts", range: at(0, 9, 14) },
      { uri: "file:///shop/invoices.ts", range: at(7, 9, 14) },
    ],
    "textDocument/rename": ({ newName }: { newName: string }) => ({
      changes: {
        "file:///shop/invoices.ts": [
          { range: at(0, 9, 14), newText: newName },
          { range: at(7, 9, 14), newText: newName },
        ],
        "file:///shop/csv.ts": [{ range: at(1, 16, 21), newText: newName }],
      },
    }),
  }
  const at = (line: number, from: number, to: number) => ({
    start: { line, character: from },
    end: { line, character: to },
  })
  const check = (uri: string, version: number, text: string) => {
    const line = text.split("\n").findIndex((one) => one.includes("const rows"))
    tell(
      JSON.stringify({
        jsonrpc: "2.0",
        method: "textDocument/publishDiagnostics",
        params: {
          uri,
          version,
          diagnostics:
            line === -1
              ? []
              : [
                  {
                    range: at(line, 8, 12),
                    severity: 2,
                    message: "Implicitly has type 'any[]'.",
                    source: "ts",
                    code: 7034,
                  },
                ],
        },
      })
    )
  }
  return {
    subscribe: (handler: (message: string) => void) => {
      tell = handler
    },
    unsubscribe: () => {},
    send: (text: string) => {
      const { id, method, params } = JSON.parse(text) as Message
      page.heard.push(method)
      const given = params as unknown as {
        textDocument: { uri: string; version: number; text?: string }
        contentChanges?: { text: string }[]
      }
      if (
        method === "textDocument/didOpen" ||
        method === "textDocument/didChange"
      ) {
        const { uri, version, text: whole } = given.textDocument
        const next = whole ?? given.contentChanges?.at(-1)?.text ?? ""
        setTimeout(() => check(uri, version, next))
      }
      if (id === undefined) return
      const result = answers[method]?.(params) ?? null
      setTimeout(() => tell(JSON.stringify({ jsonrpc: "2.0", id, result })))
    },
  }
}

const SERVED = {
  "invoices.ts": createCodeDocument({ text: CODE, filename: "invoices.ts" }),
  "csv.ts": createCodeDocument({
    text: "type Row = unknown\nexport function toCsv(rows: Row[]) {}\n",
    filename: "csv.ts",
  }),
}
type Served = keyof typeof SERVED

function Connected() {
  const [name, setName] = React.useState<Served>("invoices.ts")
  const [server] = React.useState(() =>
    connectLanguageServer({
      transport: createFakeServer(),
      rootUri: "file:///shop",
      onOpenFile: (uri) => setName(uri.split("/").at(-1) as Served),
      onEditFiles: (files) => page.heard.push(files),
    })
  )
  page.setProps = ({ name: next }) => setName(next as Served)
  page.value = SERVED[name].text
  React.useEffect(
    () =>
      SERVED[name].subscribe(() => {
        page.value = SERVED[name].text
      }),
    [name]
  )
  return (
    <CodeEditor
      document={SERVED[name]}
      actionsRef={setActions}
      extensions={server.open(`file:///shop/${name}`)}
      className="h-96 w-full max-w-3xl"
    >
      <CodeEditorContent aria-label={name} />
      <CodeEditorProblems />
      <CodeEditorStatus items={STATUS} />
    </CodeEditor>
  )
}

/** Two views of the first file over one that switches between files. */
function Documents() {
  const [index, setIndex] = React.useState(0)
  page.setProps = ({ index: next }) => setIndex(Number(next))
  return (
    <>
      <CodeEditor
        document={FILES[index]}
        actionsRef={setActions}
        className="one h-72 w-full max-w-3xl"
      >
        <Parts />
      </CodeEditor>
      <CodeEditor document={FILES[0]} className="two h-72 w-full max-w-3xl" />
    </>
  )
}
Object.assign(page, { files: FILES })

/** Its language never arrives until released, so the first paint stays. */
const createSlowHighlighter = (): CodeHighlighter => ({
  reads: () => true,
  load: () =>
    new Promise((resolve) => {
      page.release = () =>
        resolve({
          start: null,
          read: () => ({ tokens: [], next: null }),
          isSame: () => true,
        })
    }),
})

function FirstPaint({ settings }: { settings?: CodeEditorSettings }) {
  const [highlighter] = React.useState(createSlowHighlighter)
  return (
    <CodeEditor
      defaultValue={`${CODE}\n${LONG}`}
      original={CODE.replace("rows = []", "rows = [1]")}
      highlighter={highlighter}
      settings={settings}
      filename="invoices.ts"
      className="h-96 w-full max-w-3xl"
    >
      <Parts />
    </CodeEditor>
  )
}

/** A page of ten: some near the screen, the last ones far below it. */
function Many({ loading }: { loading?: "eager" }) {
  const actions = React.useRef<(CodeEditorActions | null)[]>([])
  Object.assign(page, { many: actions.current })
  return Array.from({ length: 10 }, (_, index) => (
    <CodeEditor
      key={index}
      id={`editor-${index}`}
      actionsRef={(value) => {
        actions.current[index] = value
      }}
      defaultValue={`// File ${index}\n${CODE}`}
      filename="invoices.ts"
      loading={loading}
      className="mb-5 h-80 w-xl"
    />
  ))
}

const SCHEMA = `type Invoice {
  # What the customer owes
  total: Float!
  paid: Boolean
}
`

const SCENES: Record<string, () => React.ReactNode> = {
  many: () => <Many />,
  "many-eager": () => <Many loading="eager" />,
  // A grammar the engine has none of its own for.
  schema: () => (
    <CodeEditor
      defaultValue={SCHEMA}
      filename="schema.graphql"
      className="h-60 w-xl"
    />
  ),
  controlled: () => <Controlled />,
  windows: () => <Controlled text={CODE.replaceAll("\n", "\r\n")} />,
  long: () => <Controlled text={LONG} />,
  documents: () => <Documents />,
  tabs: () => <Controlled text={"function a() {\n\treturn [1,  2] \n}\n"} />,
  nested: () => <Controlled text={NESTED} />,
  marks: () => <Marked />,
  conflicts: () => <Conflicted />,
  proposal: () => <Proposed />,
  assisted: () => <Assisted />,
  problems: () => <Checked />,
  server: () => <Connected />,
  "diff-split": () => <Diff view="split" />,
  "diff-split-eager": () => <Diff view="split" loading="eager" />,
  "diff-unified": () => <Diff view="unified" />,
  first: () => <FirstPaint />,
  "first-plain": () => (
    <FirstPaint
      settings={{ folding: false, fontSize: 18, lineNumbers: "off" }}
    />
  ),
  "first-wrapped": () => <FirstPaint settings={{ wordWrap: "on" }} />,
  auto: () => (
    <CodeEditor defaultValue={CODE} filename="invoices.ts" className="w-xl" />
  ),
  mapped: () => (
    <CodeEditor
      defaultValue={CODE}
      filename="invoices.ts"
      settings={{ minimap: true }}
      className="h-60 w-xl"
    />
  ),
}

const root = createRoot(document.getElementById("root") as HTMLElement)
let turn = 0
Object.assign(window, {
  show: (name: string) => {
    turn += 1
    Object.assign(page, {
      isRefusing: false,
      saved: null,
      changes: 0,
      heard: [],
      suggestion: null,
    })
    root.render(
      <div key={turn} style={{ padding: 24 }}>
        {SCENES[name]?.()}
      </div>
    )
  },
})
