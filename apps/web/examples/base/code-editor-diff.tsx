"use client"

import * as React from "react"

import {
  CodeEditor,
  CodeEditorDiff,
  CodeEditorFind,
  CodeEditorStatus,
} from "@/styles/base-fabricator/ui/code-editor"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/styles/base-fabricator/ui/toggle-group"

const saved = `import { getPlan } from "./plans"

const LIMIT = 60

export async function rateLimit(key: string) {
  const count = await redis.incr(key)
  if (count === 1) {
    await redis.expire(key, 60)
  }
  return count <= LIMIT
}

export function getKey(request: Request) {
  const address = request.headers.get("x-forwarded-for")
  return \`limit:\${address ?? "unknown"}\`
}
`

const edited = `import { getPlan } from "./plans"

const WINDOW = 60

export async function rateLimit(key: string, account: string) {
  const { limit } = await getPlan(account)
  const count = await redis.incr(key)
  if (count === 1) {
    await redis.expire(key, WINDOW)
  }
  return { isAllowed: count <= limit, left: Math.max(0, limit - count) }
}

export function getKey(request: Request) {
  const address = request.headers.get("x-forwarded-for")
  return \`limit:\${address ?? "unknown"}\`
}
`

export function CodeEditorDiffExample() {
  const [view, setView] = React.useState<"split" | "unified">("split")

  return (
    <div className="grid w-full max-w-4xl gap-(--density-gap-12)">
      <ToggleGroup
        aria-label="View"
        size="sm"
        value={[view]}
        onValueChange={([next]) => {
          if (next) setView(next === "split" ? "split" : "unified")
        }}
        className="max-md:hidden"
      >
        <ToggleGroupItem value="split">Side by side</ToggleGroupItem>
        <ToggleGroupItem value="unified">In one column</ToggleGroupItem>
      </ToggleGroup>
      <CodeEditor
        defaultValue={edited}
        original={saved}
        filename="rate-limit.ts"
        className="h-96"
      >
        <CodeEditorDiff view={view} aria-label="rate-limit.ts">
          <CodeEditorFind />
        </CodeEditorDiff>
        <CodeEditorStatus />
      </CodeEditor>
    </div>
  )
}
