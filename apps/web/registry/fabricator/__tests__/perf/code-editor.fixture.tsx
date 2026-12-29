import * as React from "react"

import {
  CodeEditor,
  type CodeEditorActions,
  CodeEditorConflicts,
  CodeEditorContent,
  CodeEditorDiff,
  CodeEditorFind,
  CodeEditorMinimap,
  CodeEditorProposal,
  CodeEditorStatus,
} from "@/registry/bases/__base__/ui/code-editor"

import { mountFixture } from "./mount"

const createLines = (count: number) =>
  Array.from({ length: count }, (_, index) =>
    index % 6 === 5
      ? ""
      : `${"  ".repeat(index % 3)}export const entry${index} = { ready: true, count: ${index} }`
  )

const CONFLICT = [
  "<<<<<<< main",
  "export const side = 1",
  "=======",
  "export const side = 2",
  ">>>>>>> branch",
]

const SIZES = { short: 5000, long: 50_000 }

/** Where the bench puts the caret and writes an agent's text. */
const reach = (values: Record<string, unknown>) => Object.assign(window, values)

function Editor({
  text,
  height = 480,
  children = <CodeEditorContent />,
  isControlled = false,
  ...props
}: {
  text: string
  height?: number
  children?: React.ReactNode
  isControlled?: boolean
} & Partial<React.ComponentProps<typeof CodeEditor>>) {
  const [value, setValue] = React.useState(text)
  return (
    <CodeEditor
      actionsRef={(actions: CodeEditorActions | null) => {
        if (actions) reach({ editor: actions })
      }}
      {...(isControlled
        ? { value, onValueChange: setValue }
        : { defaultValue: text })}
      language="typescript"
      style={{ height }}
      {...props}
    >
      {children}
      <CodeEditorStatus />
    </CodeEditor>
  )
}

function Proposal({ lines }: { lines: readonly string[] }) {
  const [text, setText] = React.useState<string | null>(null)
  const file = React.useMemo(() => lines.join("\n"), [lines])
  React.useEffect(() => {
    reach({
      /** The first lines of a version that changes one in fifty. */
      write: (count: number) =>
        setText(
          lines
            .slice(0, count)
            .map((line, index) => (index % 50 === 3 ? `${line} // new` : line))
            .join("\n")
        ),
    })
  }, [lines])
  return (
    <Editor text={file}>
      <CodeEditorContent>
        {text === null ? null : <CodeEditorProposal text={text} isStreaming />}
      </CodeEditorContent>
    </Editor>
  )
}

const scenes: Record<string, () => React.ReactNode> = {
  one: () => <Editor text={createLines(60).join("\n")} height={320} />,
  // Ten in a page: most are out of sight.
  ten: () =>
    Array.from({ length: 10 }, (_, index) => (
      <Editor key={index} text={createLines(60).join("\n")} height={320} />
    )),
}
for (const [size, count] of Object.entries(SIZES)) {
  const lines = createLines(count)
  const text = lines.join("\n")
  const original = lines
    .map((line, index) => (index % 400 === 7 ? `${line} // before` : line))
    .join("\n")
  const conflicted = [
    ...lines.slice(0, 60),
    ...CONFLICT,
    ...lines.slice(60),
  ].join("\n")
  Object.assign(scenes, {
    [`plain ${size}`]: () => <Editor text={text} />,
    [`controlled ${size}`]: () => <Editor text={text} isControlled />,
    [`conflict ${size}`]: () => (
      <Editor text={conflicted}>
        <CodeEditorContent>
          <CodeEditorConflicts />
        </CodeEditorContent>
      </Editor>
    ),
    [`original ${size}`]: () => <Editor text={text} original={original} />,
    [`split ${size}`]: () => (
      <Editor text={text} original={original}>
        <CodeEditorDiff view="split" />
      </Editor>
    ),
    [`unified ${size}`]: () => (
      <Editor text={text} original={original}>
        <CodeEditorDiff view="unified" />
      </Editor>
    ),
    [`find ${size}`]: () => (
      <Editor text={text}>
        <CodeEditorContent>
          <CodeEditorFind />
        </CodeEditorContent>
      </Editor>
    ),
    [`proposal ${size}`]: () => <Proposal lines={lines} />,
    [`minimap ${size}`]: () => (
      <Editor text={text}>
        <CodeEditorContent>
          <CodeEditorMinimap />
        </CodeEditorContent>
      </Editor>
    ),
  })
}

mountFixture(scenes)
