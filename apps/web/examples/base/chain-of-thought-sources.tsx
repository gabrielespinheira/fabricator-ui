"use client"

import {
  type ChainRun,
  createChainRun,
  splitChainTurn,
} from "@/styles/base-fabricator/lib/chain-of-thought-model"
import {
  ChainOfThought,
  ChainOfThoughtSource,
  ChainOfThoughtSources,
} from "@/styles/base-fabricator/ui/chain-of-thought"
import { MessageResponse } from "@/styles/base-fabricator/ui/message-response"

const RUN: ChainRun = createChainRun({
  status: "success",
  startedAt: 0,
  endedAt: 12_000,
  steps: [
    {
      id: "think",
      type: "reasoning",
      status: "success",
      visibility: "summary",
      text: "**Checking current guidance**\n\nThe answer depends on the browser's support for anchor positioning, so look it up rather than recall it.",
      startedAt: 0,
      endedAt: 3_000,
    },
    {
      id: "sources",
      type: "sources",
      status: "success",
      query: "css anchor positioning support",
      sources: [
        {
          id: "mdn",
          title: "CSS anchor positioning - MDN",
          url: "https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_anchor_positioning",
        },
        {
          id: "caniuse",
          title: "CSS Anchor Positioning | Can I use",
          url: "https://caniuse.com/css-anchor-positioning",
        },
        {
          id: "webdev",
          title: "Introducing the CSS anchor positioning API",
          url: "https://web.dev/blog/anchor-positioning-api",
        },
      ],
      startedAt: 3_000,
      endedAt: 9_000,
    },
    {
      id: "answer",
      type: "message",
      status: "success",
      text: "Anchor positioning works in every current engine, so a popover can tie itself to its trigger with `position-anchor` and no script.",
    },
  ],
})

export function ChainOfThoughtSourcesExample() {
  const { answer } = splitChainTurn(RUN)
  return (
    <div className="flex w-full max-w-lg flex-col gap-(--density-gap-12)">
      <ChainOfThought run={RUN} defaultOpen />
      <MessageResponse>{answer}</MessageResponse>
      <p className="type-xs text-muted-foreground">Composed by hand:</p>
      <ChainOfThoughtSources query="bun workspaces">
        <ChainOfThoughtSource
          source={{
            id: "bun",
            title: "Workspaces - Bun",
            url: "https://bun.sh/docs/install/workspaces",
          }}
        />
        <ChainOfThoughtSource source={{ id: "notes", title: "notes.md" }} />
      </ChainOfThoughtSources>
    </div>
  )
}
