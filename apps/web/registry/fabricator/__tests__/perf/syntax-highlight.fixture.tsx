import { highlightCode } from "@/registry/bases/__base__/lib/syntax-highlight-model"
import {
  SyntaxHighlight,
  SyntaxHighlightContent,
} from "@/registry/bases/__base__/ui/syntax-highlight"

import { mountFixture } from "./mount"

const code = Array.from(
  { length: 5000 },
  (_, index) => `export const entry${index} = { ready: true, count: ${index} }`
).join("\n")
const viewport = { height: 320, lineHeight: 20 }

let prepared: ReturnType<typeof highlightCode> | undefined
window.__perf.prepareTokens = () => {
  prepared = highlightCode(code, "typescript")
}

function CodeViewer({ precomputed = false }: { precomputed?: boolean }) {
  return (
    <SyntaxHighlight
      code={code}
      language="typescript"
      tokenizedLines={precomputed ? prepared : undefined}
    >
      <SyntaxHighlightContent
        showLineNumbers
        viewport={viewport}
        style={{ height: viewport.height }}
      />
    </SyntaxHighlight>
  )
}

mountFixture({
  code: () => <CodeViewer />,
  prepared: () => <CodeViewer precomputed />,
})
