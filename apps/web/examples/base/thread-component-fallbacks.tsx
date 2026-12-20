"use client"

import { ImageIcon } from "lucide-react"
import { z } from "zod"

import { useLocalThread } from "@/styles/base-fabricator/hooks/use-local-thread"
import {
  createChainRun,
  type ChainStep,
} from "@/styles/base-fabricator/lib/chain-of-thought-model"
import { defineChatComponent } from "@/styles/base-fabricator/lib/chat-component-model"
import {
  Artifact,
  ArtifactContent,
  ArtifactHeader,
  ArtifactIcon,
  ArtifactNotice,
  ArtifactTitle,
} from "@/styles/base-fabricator/ui/artifact"
import type { ChatComponentPropsOf } from "@/styles/base-fabricator/ui/chat-component"
import { Thread } from "@/styles/base-fabricator/ui/thread"

// A stored thread where nothing renders as planned, and nothing breaks.

const poster = defineChatComponent({
  name: "generate_poster",
  title: "Poster",
  input: z.object({ prompt: z.string(), aspect: z.enum(["1:1", "3:4"]) }),
  size: () => ({ aspectRatio: "3 / 4" }),
  text: ({ input }) => `Poster: ${input.prompt ?? ""}`,
})

// The web app has no renderer for this one: a mobile-only component, say.
const report = defineChatComponent({
  name: "export_report",
  title: "Report",
  text: ({ output }) =>
    output ? "Exported the Q3 report" : "Exporting the Q3 report",
})

const chart = defineChatComponent({
  name: "draw_chart",
  title: "Chart",
  text: () => "Revenue by month",
})

function PosterCard(props: ChatComponentPropsOf<typeof poster>) {
  return (
    <Artifact {...props} className="max-w-72">
      <ArtifactHeader>
        <ArtifactIcon>
          <ImageIcon />
        </ArtifactIcon>
        <ArtifactTitle />
      </ArtifactHeader>
      <ArtifactContent />
      <ArtifactNotice />
    </Artifact>
  )
}

function BrokenChart(): never {
  throw new Error("The chart library failed to load")
}

const COMPONENTS = [
  poster.render(PosterCard),
  report.render(null),
  chart.render(BrokenChart),
]

const done = { status: "success" as const, startedAt: 0, endedAt: 4000 }

const STEPS: ChainStep[] = [
  {
    id: "invalid",
    type: "tool",
    name: "generate_poster",
    kind: "custom",
    input: { aspect: "3:4" },
    ...done,
  },
  {
    id: "no-renderer",
    type: "tool",
    name: "export_report",
    kind: "custom",
    output: { url: "https://example.com/q3-report.pdf" },
    ...done,
  },
  {
    id: "throws",
    type: "tool",
    name: "draw_chart",
    kind: "custom",
    output: {},
    ...done,
  },
  {
    id: "failed",
    type: "tool",
    name: "generate_poster",
    kind: "custom",
    input: { prompt: "A night market", aspect: "3:4" },
    error: "The image service timed out",
    ...done,
    status: "error",
  },
  {
    id: "denied",
    type: "tool",
    name: "generate_poster",
    kind: "custom",
    input: { prompt: "A launch poster", aspect: "3:4" },
    approval: "denied",
    ...done,
    status: "skipped",
  },
  {
    id: "unknown",
    type: "tool",
    name: "lookup_inventory",
    kind: "custom",
    input: { sku: "FAB-204" },
    output: { inStock: 18 },
    ...done,
  },
  {
    id: "answer",
    type: "message",
    text: "Some of that didn't go to plan: the poster I asked for first was missing its prompt, the image service timed out on the second, and you declined the third.",
    status: "success",
  },
]

export function ThreadComponentFallbacks() {
  const thread = useLocalThread({
    run: () => {},
    initial: {
      messages: [
        {
          id: "u1",
          role: "user",
          text: "Make the posters and the Q3 report",
          status: "sent",
        },
        {
          id: "a1",
          role: "assistant",
          run: createChainRun({
            status: "success",
            startedAt: 0,
            endedAt: 4000,
            steps: STEPS,
          }),
        },
      ],
    },
  })
  return (
    <div className="h-[44rem] w-full max-w-2xl overflow-hidden rounded-(--radius-surface) border border-border">
      <Thread controller={thread} components={COMPONENTS} />
    </div>
  )
}
