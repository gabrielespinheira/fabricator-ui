"use client"

import * as React from "react"

import {
  ContextWindow,
  type ContextCategory,
} from "@/styles/radix-fabricator/ui/context-window"

const INITIAL: ContextCategory[] = [
  { id: "system", label: "System prompt", tokens: 3_100 },
  { id: "tools", label: "Tools", tokens: 9_600 },
  {
    id: "files",
    label: "Files",
    tokens: 31_500,
    items: [
      { id: "agent", label: "src/agent.ts", tokens: 6_200 },
      { id: "trace", label: "logs/trace.jsonl", tokens: 25_300 },
    ],
  },
  {
    id: "conversation",
    label: "Conversation",
    tokens: 65_500,
    estimated: true,
  },
  { id: "memory", label: "Memory", tokens: 2_700 },
]

export function ContextWindowDemo() {
  const [categories, setCategories] = React.useState(INITIAL)
  const [isCompacting, setCompacting] = React.useState(false)

  React.useEffect(() => {
    if (!isCompacting) return
    // A stand-in for the request: the conversation comes back summarised.
    const timeout = window.setTimeout(() => {
      setCategories((current) =>
        current.map((category) =>
          category.id === "conversation"
            ? { ...category, tokens: 8_400, estimated: false }
            : category
        )
      )
      setCompacting(false)
    }, 2000)
    return () => window.clearTimeout(timeout)
  }, [isCompacting])

  return (
    <div className="w-full max-w-80 rounded-xl bg-card p-4 shadow-surface-2">
      <ContextWindow
        model="claude-opus-5-5"
        limit={200_000}
        categories={categories}
        compacting={isCompacting}
        onRemoveItem={(categoryId, item) =>
          setCategories((current) =>
            current.map((category) =>
              category.id === categoryId
                ? {
                    ...category,
                    tokens: category.tokens - item.tokens,
                    items: category.items?.filter(
                      (entry) => entry.id !== item.id
                    ),
                  }
                : category
            )
          )
        }
        onClear={() => setCategories(INITIAL.slice(0, 2))}
        onCompact={() => setCompacting(true)}
        onCancelCompact={() => setCompacting(false)}
      />
    </div>
  )
}
