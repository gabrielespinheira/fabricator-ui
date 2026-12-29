import {
  CodeEditor,
  type CodeEditorActions,
  CodeEditorContent,
  CodeEditorMinimap,
  CodeEditorStatus,
} from "@/registry/bases/__base__/ui/code-editor"

import { mountFixture } from "./mount"

const createCode = (count: number) =>
  Array.from(
    { length: count },
    (_, index) =>
      `export const entry${index} = { ready: true, count: ${index} }`
  ).join("\n")

const texts = { code: createCode(5000), long: createCode(50_000) }

const createScene = (code: string) => () => (
  <CodeEditor
    // Where the bench puts the caret; at HEAD before the engine it does nothing.
    actionsRef={(actions: CodeEditorActions | null) => {
      Object.assign(window, { editor: actions })
    }}
    defaultValue={code}
    language="typescript"
    style={{ height: 480 }}
  >
    <CodeEditorContent>
      <CodeEditorMinimap />
    </CodeEditorContent>
    <CodeEditorStatus />
  </CodeEditor>
)

mountFixture({
  code: createScene(texts.code),
  long: createScene(texts.long),
})
