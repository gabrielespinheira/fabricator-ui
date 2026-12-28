"use client"

import * as React from "react"

import {
  type ContextCategory,
  ContextWindow,
} from "@/styles/base-fabricator/ui/context-window"

const FRESH: ContextCategory[] = [
  { id: "system", label: "System prompt", tokens: 3_100 },
  { id: "tools", label: "Tools", tokens: 9_600 },
]

const FULL: ContextCategory[] = [
  ...FRESH,
  { id: "files", label: "Files", tokens: 58_000 },
  { id: "conversation", label: "Conversation", tokens: 122_700 },
]

function Panel({ children }: { children: React.ReactNode }) {
  return (
    <div className="w-full rounded-xl bg-card p-4 shadow-surface-2">
      {children}
    </div>
  )
}

export function ContextWindowStates() {
  return (
    <div className="grid w-full max-w-2xl gap-(--density-gap-16) sm:grid-cols-2">
      <Panel>
        <ContextWindow
          model="claude-opus-5-5"
          limit={200_000}
          categories={FRESH}
          onClear={() => {}}
          onCompact={() => {}}
        />
      </Panel>
      <Panel>
        <ContextWindow
          model="claude-opus-5-5"
          limit={200_000}
          categories={FULL}
          onClear={() => {}}
          onCompact={() => {}}
        />
      </Panel>
      <Panel>
        <ContextWindow
          model="claude-opus-5-5"
          limit={200_000}
          categories={FULL}
          compacting
          onClear={() => {}}
          onCompact={() => {}}
          onCancelCompact={() => {}}
        />
      </Panel>
      <Panel>
        <ContextWindow
          model="local-model"
          categories={[
            {
              id: "all",
              label: "Conversation",
              tokens: 48_000,
              estimated: true,
            },
          ]}
        />
      </Panel>
      <Panel>
        <ContextWindow
          model="claude-opus-5-5"
          limit={200_000}
          categories={[]}
          loading
        />
      </Panel>
    </div>
  )
}
