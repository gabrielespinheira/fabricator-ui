"use client"

import * as React from "react"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  SyntaxHighlight,
  SyntaxHighlightContent,
  SyntaxHighlightCopy,
  SyntaxHighlightHeader,
  SyntaxHighlightIcon,
  SyntaxHighlightTitle,
} from "@/styles/base-fabricator/ui/syntax-highlight"

const code = `import { Button } from "@/components/ui/button"

export function Save({ onSave }: { onSave: () => void }) {
  return <Button onClick={onSave}>Save changes</Button>
}`

const CHUNK = 4
const TICK_MS = 40

export function SyntaxHighlightStreaming() {
  const [length, setLength] = React.useState(0)
  const isStreaming = length < code.length

  React.useEffect(() => {
    if (!isStreaming) return
    const timeout = window.setTimeout(
      () => setLength((current) => Math.min(current + CHUNK, code.length)),
      TICK_MS
    )
    return () => window.clearTimeout(timeout)
  }, [isStreaming, length])

  return (
    <div className="flex w-full max-w-md flex-col items-start gap-(--density-gap-12)">
      <SyntaxHighlight
        code={code.slice(0, length)}
        filename="components/save.tsx"
        className="w-full"
      >
        <SyntaxHighlightHeader>
          <SyntaxHighlightIcon />
          <SyntaxHighlightTitle />
          <SyntaxHighlightCopy disabled={isStreaming} />
        </SyntaxHighlightHeader>
        <SyntaxHighlightContent
          streaming={isStreaming}
          aria-busy={isStreaming}
        />
      </SyntaxHighlight>
      <Button
        variant="outline"
        size="sm"
        disabled={isStreaming}
        onClick={() => setLength(0)}
      >
        Stream again
      </Button>
    </div>
  )
}
