import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import {
  SparklesIcon,
  WandSparklesIcon,
} from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import { Button } from "@/registry/native/ui/button"
import {
  type CodeDiagnostic,
  CodeEditor,
  type CodeEditorActions,
  CodeEditorAsk,
  CodeEditorCommands,
  CodeEditorConflicts,
  CodeEditorContent,
  CodeEditorDiff,
  CodeEditorFind,
  CodeEditorKeyboardBar,
  CodeEditorMark,
  CodeEditorProblems,
  CodeEditorProposal,
  CodeEditorStatus,
} from "@/registry/native/ui/code-editor"
import { Tabs, TabsList, TabsTrigger } from "@/registry/native/ui/tabs"
import { Text } from "@/registry/native/ui/text"

const saved = `import { toCsv } from "./csv"
import type { Invoice } from "./types"

const PAGE_SIZE = 500

/** Streams an account's invoices as CSV, a page at a time. */
export async function exportInvoices(account: string) {
  const rows: Invoice[] = []
  let cursor: string | null = null

  do {
    const page = await fetchInvoices(account, { cursor, limit: PAGE_SIZE })
    rows.push(...page.items)
    cursor = page.next
  } while (cursor)

  return toCsv(rows)
}

async function fetchInvoices(
  account: string,
  options: { cursor: string | null; limit: number }
) {
  const params = new URLSearchParams({ limit: String(options.limit) })
  if (options.cursor) params.set("cursor", options.cursor)
  const response = await fetch(\`/api/accounts/\${account}/invoices?\${params}\`)
  if (!response.ok) throw new Error("Couldn't load the invoices.")
  return response.json()
}
`

const edited = saved
  .replace("const PAGE_SIZE = 500", "const PAGE_SIZE = 200")
  .replace(
    "    cursor = page.next\n",
    "    cursor = page.next\n    onProgress?.(rows.length)\n"
  )
  .replace(
    "exportInvoices(account: string) {",
    "exportInvoices(\n  account: string,\n  onProgress?: (count: number) => void\n) {"
  )

const conflicted = `export const limits = {
<<<<<<< main
  requests: 60,
  window: "1m",
=======
  requests: 600,
  window: "10m",
>>>>>>> longer-windows
  burst: 10,
}
`

const plain = `export async function charge(invoice: Invoice) {
  const response = await stripe.charge(invoice)
  return response.id
}
`

const proposed = `export async function charge(invoice: Invoice) {
  const key = \`charge-\${invoice.id}\`
  const response = await retry(() =>
    stripe.charge(invoice, { idempotencyKey: key })
  )
  return response.id
}
`

const checked = `type Plan = "free" | "team"

export function getSeats(plan: Plan, seats?: string) {
  if (plan === "fre") return 1
  return parseInt(seats)
}
`

const problems: CodeDiagnostic[] = [
  {
    from: { line: 4, column: 7 },
    to: { line: 4, column: 21 },
    severity: "error",
    message: 'This comparison is never true: Plan has no "fre".',
    source: "ts",
  },
  {
    from: { line: 5, column: 19 },
    to: { line: 5, column: 24 },
    severity: "warning",
    message: "seats can be undefined here.",
    source: "ts",
  },
  {
    from: { line: 5, column: 10 },
    to: { line: 5, column: 18 },
    severity: "hint",
    message: "Give parseInt a radix.",
    source: "lint",
  },
]

const REVIEWS = [
  { value: "changes", label: "Changes" },
  { value: "conflict", label: "Conflict" },
  { value: "proposal", label: "Proposal" },
]

function CodeEditorExample() {
  return (
    <ExampleWrapper>
      <Example title="A file" framed={false}>
        <FileEditor />
      </Example>
      <Example title="Review" framed={false}>
        <Review />
      </Example>
      <Example title="Problems" framed={false}>
        <CodeEditor
          defaultValue={checked}
          diagnostics={problems}
          filename="seats.ts"
          className="w-full"
        >
          <CodeEditorContent aria-label="seats.ts">
            <CodeEditorMark lines={3} tone="info" />
          </CodeEditorContent>
          <CodeEditorKeyboardBar />
          <CodeEditorProblems />
          <CodeEditorStatus items={["problems", "language"]} />
        </CodeEditor>
      </Example>
      <Example title="Controlled, with its save" framed={false}>
        <SettingsFile />
      </Example>
    </ExampleWrapper>
  )
}

function FileEditor() {
  const actionsRef = React.useRef<CodeEditorActions>(null)
  const [question, setQuestion] = React.useState<string | null>(null)
  return (
    <View className="w-full gap-3">
      <CodeEditor
        defaultValue={edited}
        original={saved}
        filename="export-invoices.ts"
        actionsRef={actionsRef}
        className="h-112 w-full"
      >
        <CodeEditorContent aria-label="export-invoices.ts">
          <CodeEditorFind />
          <CodeEditorAsk
            onAsk={({ from, to }) =>
              setQuestion(
                `export-invoices.ts, lines ${from.line} to ${to.line}`
              )
            }
          />
        </CodeEditorContent>
        <CodeEditorCommands />
        <CodeEditorKeyboardBar />
        <CodeEditorStatus />
      </CodeEditor>
      <View className="flex-row items-center gap-2">
        <Button
          variant="secondary"
          onPress={() => actionsRef.current?.run("commands")}
        >
          <WandSparklesIcon />
          Commands
        </Button>
        <Button
          variant="secondary"
          onPress={() =>
            actionsRef.current?.reveal(
              { line: 15, endLine: 16 },
              { flash: true }
            )
          }
        >
          Show the change
        </Button>
      </View>
      {question ? (
        <View className="flex-row items-center gap-2">
          <SparklesIcon size={16} />
          <Text className="min-w-0 flex-1 text-muted-foreground">
            {question}
          </Text>
        </View>
      ) : null}
    </View>
  )
}

function Review() {
  const [review, setReview] = React.useState("changes")
  return (
    <View className="w-full gap-3">
      <Tabs value={review} onValueChange={setReview}>
        <TabsList className="w-full">
          {REVIEWS.map(({ value, label }) => (
            <TabsTrigger key={value} value={value} className="flex-1">
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      {review === "changes" ? (
        <CodeEditor
          key={review}
          defaultValue={edited}
          original={saved}
          filename="export-invoices.ts"
          readOnly
          className="w-full"
        >
          <CodeEditorDiff />
        </CodeEditor>
      ) : review === "conflict" ? (
        <CodeEditor
          key={review}
          defaultValue={conflicted}
          filename="limits.ts"
          className="w-full"
        >
          <CodeEditorContent aria-label="limits.ts">
            <CodeEditorConflicts />
          </CodeEditorContent>
          <CodeEditorKeyboardBar />
        </CodeEditor>
      ) : (
        <CodeEditor
          key={review}
          defaultValue={plain}
          filename="charge.ts"
          className="w-full"
        >
          <CodeEditorContent aria-label="charge.ts">
            <CodeEditorProposal author="Claude" text={proposed} />
          </CodeEditorContent>
          <CodeEditorKeyboardBar />
        </CodeEditor>
      )}
    </View>
  )
}

function SettingsFile() {
  const [file, setFile] = React.useState(
    `{\n  "region": "eu-west",\n  "retries": 3\n}\n`
  )
  const [draft, setDraft] = React.useState(file)
  const isSaved = draft === file
  return (
    <View className="w-full gap-3">
      <CodeEditor
        value={draft}
        onValueChange={setDraft}
        original={file}
        onSave={setFile}
        filename="export.json"
        className="w-full"
      >
        <CodeEditorContent aria-label="export.json" />
        <CodeEditorKeyboardBar />
        <CodeEditorStatus>
          <Text>{isSaved ? "Saved" : "Edited"}</Text>
        </CodeEditorStatus>
      </CodeEditor>
      <Button
        className="self-start"
        disabled={isSaved}
        onPress={() => setFile(draft)}
      >
        Save
      </Button>
    </View>
  )
}

export { CodeEditorExample }
