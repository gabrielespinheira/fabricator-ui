import { readFileSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

import { createStyleMap, transformStyle } from "@/registry/compiler"

// The build swaps a `cn-*` placeholder for its Tailwind classes only inside
// `className` and `cva(…)`. Kept in a constant or a condition it reaches an
// installed app as a class with no rule, and only the site's block pages,
// which load the style map itself, still look right. So this runs the build's
// own transform and reads what is left.

const WEB = path.resolve(import.meta.dirname, "../../..")
const read = (file: string) => readFileSync(path.join(WEB, file), "utf8")

const COMPONENTS = [
  "agent-chat",
  "agent-status",
  "artifact",
  "chain-of-thought",
  "chat-component",
  "chat-input",
  "file-diff",
  "mcp-app",
  "message",
  "message-actions",
  "message-scroller",
  "questionnaire",
  "reasoning",
  "test-results",
  "thread",
  "todo-list",
  "tool-approval",
  "tool-approval-menu",
  "tool-call",
]

const styleMap = createStyleMap(read("registry/styles/style-fabricator.css"))

describe("agent component placeholders", () => {
  it.each(COMPONENTS)("%s compiles every placeholder", async (name) => {
    const compiled = await transformStyle(
      read(`registry/fabricator/shared/ui/${name}.tsx`),
      { styleMap }
    )
    const left = compiled.match(/(?<=["'` ])cn-[a-z][a-z0-9-]*/g) ?? []
    expect(left.filter((entry) => entry in styleMap)).toEqual([])
  })
})
