import {
  CodeEditor,
  CodeEditorContent,
  CodeEditorMinimap,
  CodeEditorStatus,
} from "@/registry/bases/__base__/ui/code-editor"

import { mountFixture } from "./mount"

const code = Array.from(
  { length: 5000 },
  (_, index) => `export const entry${index} = { ready: true, count: ${index} }`
).join("\n")

mountFixture({
  code: () => (
    <CodeEditor
      defaultValue={code}
      language="typescript"
      style={{ height: 480 }}
    >
      <CodeEditorContent>
        <CodeEditorMinimap />
      </CodeEditorContent>
      <CodeEditorStatus />
    </CodeEditor>
  ),
})
