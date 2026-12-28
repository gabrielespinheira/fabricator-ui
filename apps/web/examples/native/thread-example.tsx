import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { Pressable, ScrollView, View } from "react-native"

import { useLocalThread } from "@/registry/fabricator/shared/hooks/use-local-thread"
import {
  applyChainEvent,
  type ChainEvent,
  type ChainRun,
} from "@/registry/fabricator/shared/lib/chain-of-thought-model"
import {
  askUser,
  defineChatComponent,
} from "@/registry/fabricator/shared/lib/chat-component-model"
import {
  Artifact,
  ArtifactActions,
  ArtifactContent,
  ArtifactFooter,
  ArtifactHeader,
  ArtifactNotice,
  ArtifactTitle,
  ArtifactVersions,
} from "@/registry/native/ui/artifact"
import { Button } from "@/registry/native/ui/button"
import type { ChatComponentPropsOf } from "@/registry/native/ui/chat-component"
import { Text } from "@/registry/native/ui/text"
import {
  Thread,
  ThreadComposer,
  ThreadEmpty,
  ThreadMessages,
  ThreadPanel,
  ThreadSuggestions,
  ThreadViewport,
} from "@/registry/native/ui/thread"

type Update = (change: (run: ChainRun, now: number) => ChainRun) => void

function wait(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms)
    signal.addEventListener("abort", () => {
      clearTimeout(timer)
      reject(new Error("Stopped"))
    })
  })
}

const emit = (update: Update, event: ChainEvent) =>
  update((run, now) => applyChainEvent(run, event, now))

async function stream(
  id: string,
  text: string,
  update: Update,
  signal: AbortSignal
) {
  for (const word of text.match(/\S+\s*/g) ?? []) {
    await wait(35, signal)
    emit(update, { type: "step-delta", id, text: word })
  }
  emit(update, { type: "step-end", id })
}

const STARTERS = [
  "Why do drafts vanish after a failed upload?",
  "How should I name feature flags?",
]

const THOUGHT =
  "The composer clears its draft before the upload settles. When the upload throws, nothing puts the text back."

const ANSWER =
  "The composer clears the draft as soon as you press send, before the upload finishes. When the upload fails, nothing restores it.\n\nKeep the draft until the send succeeds: hold it, clear it on success, and put it back on failure."

/** A reasoning chat: it thinks, then answers, a few words at a time. */
function ReasoningChat() {
  const thread = useLocalThread({
    async run({ update, signal }) {
      await wait(600, signal)
      emit(update, {
        type: "step-start",
        step: { id: "think", type: "reasoning", visibility: "full", text: "" },
      })
      await stream("think", THOUGHT, update, signal)
      emit(update, {
        type: "step-start",
        step: { id: "answer", type: "message", text: "" },
      })
      await stream("answer", ANSWER, update, signal)
    },
  })
  return (
    <Thread controller={thread}>
      <ThreadViewport>
        <ThreadEmpty>
          <Text className="font-heading text-xl font-semibold text-foreground">
            What are you working on?
          </Text>
          <ThreadSuggestions suggestions={STARTERS} />
        </ThreadEmpty>
        <ThreadMessages />
      </ThreadViewport>
      <ThreadComposer />
    </Thread>
  )
}

const PLAN = [
  "Find where the draft is cleared",
  "Keep it until the upload settles",
  "Run the composer tests",
]

/** The plan, with this many of its tasks done and the next one under way. */
const toPlan = (done: number) =>
  PLAN.map((content, index) => ({
    content,
    status:
      index < done
        ? ("completed" as const)
        : index === done
          ? ("in_progress" as const)
          : ("pending" as const),
  }))

/** A coding agent: it plans, reads, edits, asks to run the tests, then answers. */
function AgentChat() {
  const thread = useLocalThread({
    async run({ update, signal, waitForResponse }) {
      const plan = (done: number) =>
        emit(update, {
          type: "step-update",
          id: "plan",
          patch: { entries: toPlan(done) },
        })
      await wait(500, signal)
      emit(update, {
        type: "step-start",
        step: {
          id: "say",
          type: "message",
          text: "I'll find where the draft is cleared.",
        },
      })
      emit(update, { type: "step-end", id: "say" })
      emit(update, {
        type: "step-start",
        step: { id: "plan", type: "plan", entries: toPlan(0) },
      })
      await wait(600, signal)
      emit(update, {
        type: "step-start",
        step: {
          id: "read",
          type: "tool",
          name: "Read",
          kind: "read",
          input: { file_path: "registry/ui/chat-input.tsx" },
        },
      })
      await wait(700, signal)
      emit(update, { type: "step-end", id: "read" })
      plan(1)
      emit(update, {
        type: "step-start",
        step: {
          id: "edit",
          type: "tool",
          name: "Edit",
          kind: "edit",
          input: { file_path: "registry/ui/chat-input.tsx" },
          diffs: [
            {
              path: "registry/ui/chat-input.tsx",
              oldText: 'setDraft("")\nawait onUpload(files)',
              newText:
                "const kept = draft\ntry {\n  await onUpload(files)\n} catch {\n  setDraft(kept)\n}",
            },
          ],
        },
      })
      await wait(900, signal)
      emit(update, { type: "step-end", id: "edit" })
      plan(2)
      emit(update, {
        type: "step-start",
        step: {
          id: "test",
          type: "tool",
          name: "Bash",
          kind: "terminal",
          input: { command: "bun test chat-input" },
          approval: "requested",
          status: "pending",
        },
      })
      const response = await waitForResponse("test")
      if (response.type === "approval" && !response.approved) {
        emit(update, {
          type: "step-start",
          step: {
            id: "answer",
            type: "message",
            text: "I left the tests for you to run. The fix is in chat-input.tsx.",
          },
        })
        return
      }
      for (const line of ["✓ keeps the draft while uploading", " 12 pass"]) {
        await wait(400, signal)
        emit(update, { type: "step-delta", id: "test", output: `${line}\n` })
      }
      emit(update, { type: "step-end", id: "test" })
      plan(3)
      emit(update, {
        type: "step-start",
        step: { id: "answer", type: "message", text: "" },
      })
      await stream(
        "answer",
        "Fixed. The draft now stays in the composer when an upload fails, and all 12 input tests pass.",
        update,
        signal
      )
    },
  })
  return (
    <Thread controller={thread} chain={{ expectWork: true }}>
      <ThreadViewport>
        <ThreadEmpty>
          <Text className="font-heading text-xl font-semibold text-foreground">
            What should we fix?
          </Text>
          <ThreadSuggestions
            suggestions={["Keep my draft when an upload fails"]}
          />
        </ThreadEmpty>
        <ThreadMessages />
      </ThreadViewport>
      <ThreadComposer />
    </Thread>
  )
}

const TAKES = [
  "`new-billing-page`. Plain, and it reads well in a dashboard of flags.",
  "`billing.redesign`. A namespace keeps billing flags together as they grow.",
]

/** Saved messages: Retry and Edit make versions, and the pager steps between them. */
function BranchesChat() {
  const take = React.useRef(0)
  const thread = useLocalThread({
    initial: {
      messages: [
        {
          id: "q1",
          role: "user",
          status: "sent",
          text: "Suggest a name for a feature flag that hides the new billing page.",
        },
        {
          id: "a1",
          role: "assistant",
          run: {
            status: "success",
            steps: [
              {
                id: "answer",
                type: "message",
                status: "success",
                text: "`billing-page-v2`. It names the surface, and the version says it replaces one.",
              },
            ],
          },
        },
      ],
    },
    async run({ update, signal }) {
      const text = TAKES[take.current++ % TAKES.length]!
      await wait(400, signal)
      emit(update, {
        type: "step-start",
        step: { id: "answer", type: "message", text: "" },
      })
      await stream("answer", text, update, signal)
    },
  })
  return <Thread controller={thread} />
}

// ── Chat components: the app's own UI in the chat ──────────────────────────

type Take = { id: string; color: string }

const poster = defineChatComponent({
  name: "generate_poster",
  title: "Poster",
  description:
    "Make poster takes. The person chooses one; their choice comes back as a reference.",
  input: {
    type: "object",
    properties: {
      prompt: { type: "string" },
      count: { type: "number" },
      aspect: { type: "string" },
    },
    required: ["prompt"],
  },
  displays: ["inline", "panel", "fullscreen"],
  artifact: ({ input }) =>
    typeof input.prompt === "string" && input.prompt
      ? `poster:${input.prompt}`
      : undefined,
  // The takes side by side, so the box is their size before they're made.
  size: ({ input }) => {
    const [width = 3, height = 4] = String(input.aspect ?? "3:4")
      .split(":")
      .map(Number)
    return { aspectRatio: `${width * Number(input.count ?? 4)} / ${height}` }
  },
  text: ({ input, output }) =>
    output ? "Made 4 posters" : `Making posters: ${String(input.prompt ?? "")}`,
})

const palette = defineChatComponent({
  name: "brand_colors",
  title: "Brand colours",
  placement: "step",
  text: ({ output }) =>
    output ? "Looked up 3 brand colours" : "Looking up brand colours",
})

function PosterCard(props: ChatComponentPropsOf<typeof poster>) {
  const { artifact, draft, send } = props
  const output = props.output as { takes: Take[] } | undefined
  const reference = (take: number) =>
    artifact
      ? [
          {
            kind: "artifact" as const,
            id: `${artifact.key}#${take}`,
            label: "Poster",
            key: artifact.key,
            version: artifact.version,
            take: String(take),
          },
        ]
      : []
  const [chosen, setChosen] = React.useState(1)
  return (
    <Artifact {...props}>
      <ArtifactHeader>
        <ArtifactTitle />
        <ArtifactVersions />
        <ArtifactActions />
      </ArtifactHeader>
      <ArtifactContent>
        {output ? (
          <View
            role="radiogroup"
            aria-label="Takes"
            className="size-full flex-row gap-2"
          >
            {output.takes.map((take, index) => {
              const isChosen = chosen === index + 1
              return (
                <Pressable
                  key={take.id}
                  role="radio"
                  aria-checked={isChosen}
                  accessibilityLabel={`Take ${index + 1}`}
                  data-chosen={isChosen}
                  // The box's corners, so its clip never cuts the ring.
                  className="flex-1 rounded-(--radius-card) border-2 border-transparent p-0.5 data-[chosen=true]:border-foreground"
                  onPress={() => setChosen(index + 1)}
                >
                  <View
                    className="flex-1 rounded-2xl"
                    style={{ backgroundColor: take.color }}
                  />
                </Pressable>
              )
            })}
          </View>
        ) : null}
      </ArtifactContent>
      {output && send ? (
        <ArtifactFooter>
          <Button
            size="sm"
            onPress={() =>
              send("Use this one", { references: reference(chosen) })
            }
          >
            Use take {chosen}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onPress={() =>
              draft?.("More like this, ", { references: reference(chosen) })
            }
          >
            More like this
          </Button>
        </ArtifactFooter>
      ) : null}
      <ArtifactNotice />
    </Artifact>
  )
}

function PaletteRow(props: ChatComponentPropsOf<typeof palette>) {
  const output = props.output as
    { colors: { name: string; color: string }[] } | undefined
  if (!output) return null
  return (
    <View className="flex-row flex-wrap gap-3 py-1">
      {output.colors.map((color) => (
        <View key={color.name} className="flex-row items-center gap-1.5">
          <View
            className="size-3 rounded-full"
            style={{ backgroundColor: color.color }}
          />
          <Text className="text-sm">{color.name}</Text>
        </View>
      ))}
    </View>
  )
}

const COMPONENTS = [
  poster.render(PosterCard),
  palette.render(PaletteRow),
  askUser.render(null),
]

const ASPECTS: Record<string, string> = {
  Portrait: "3:4",
  Square: "1:1",
  Wide: "16:9",
}

/** An agent that asks a question, then makes posters to choose from. */
function ComponentsChat() {
  const thread = useLocalThread({
    async run({ messages, reply, update, signal, waitForResponse }) {
      const last = messages.at(-1)
      const text = last?.role === "user" ? last.text : ""
      const id = (name: string) => `${reply.id}-${name}`
      await wait(400, signal)

      if (/use this|like this|poster:/i.test(text)) {
        emit(update, {
          type: "step-start",
          step: { id: id("answer"), type: "message", text: "" },
        })
        await stream(
          id("answer"),
          "Good choice. I'll build the launch page around it: its colours lead, and the headline sits in its empty corner.",
          update,
          signal
        )
        return
      }

      const question = id("ask")
      emit(update, {
        type: "step-start",
        step: {
          id: question,
          type: "tool",
          name: "askUser",
          kind: "custom",
          status: "pending",
          awaiting: true,
          input: {
            question: "Which shape should the posters be?",
            options: [
              { label: "Portrait" },
              { label: "Square" },
              { label: "Wide" },
            ],
          },
        },
      })
      const answer = await waitForResponse(question)
      const aspect =
        answer.type === "answer"
          ? (ASPECTS[String(answer.value)] ?? "3:4")
          : "3:4"

      const colors = id("colors")
      emit(update, {
        type: "step-start",
        step: {
          id: colors,
          type: "tool",
          name: "brand_colors",
          kind: "custom",
        },
      })
      await wait(700, signal)
      emit(update, {
        type: "step-update",
        id: colors,
        patch: {
          output: {
            colors: [
              { name: "Ember", color: "#e8875a" },
              { name: "Tide", color: "#5a8be8" },
              { name: "Moss", color: "#5fb07f" },
            ],
          },
        },
      })
      emit(update, { type: "step-end", id: colors })

      const call = id("poster")
      const prompt = "A launch poster in the brand colours"
      emit(update, {
        type: "step-start",
        step: {
          id: call,
          type: "tool",
          name: "generate_poster",
          kind: "custom",
          status: "running",
          input: { prompt, count: 4, aspect },
          progress: { position: 2 },
        },
      })
      await wait(900, signal)
      emit(update, {
        type: "step-update",
        id: call,
        patch: { progress: { position: 1 } },
      })
      for (const value of [0.2, 0.5, 0.8]) {
        await wait(600, signal)
        emit(update, {
          type: "step-update",
          id: call,
          patch: { progress: { label: "Generating", value } },
        })
      }
      await wait(500, signal)
      emit(update, {
        type: "step-update",
        id: call,
        patch: {
          progress: undefined,
          output: {
            takes: ["#f0a36b", "#6b8ff0", "#6bc28f", "#c26bd9"].map(
              (color, index) => ({ id: `take-${index + 1}`, color })
            ),
          },
        },
      })
      emit(update, { type: "step-end", id: call })
      emit(update, {
        type: "step-start",
        step: { id: id("answer"), type: "message", text: "" },
      })
      await stream(
        id("answer"),
        "Four takes. Pick one to use, or tell me what to change.",
        update,
        signal
      )
    },
  })
  return (
    <Thread controller={thread} components={COMPONENTS}>
      <ThreadViewport>
        <ThreadEmpty>
          <Text className="font-heading text-xl font-semibold text-foreground">
            What are we making?
          </Text>
          <ThreadSuggestions suggestions={["A launch poster, 4 options"]} />
        </ThreadEmpty>
        <ThreadMessages />
      </ThreadViewport>
      <ThreadComposer />
      <ThreadPanel />
    </Thread>
  )
}

/**
 * A chat normally fills a screen. This demo's page scrolls too, and a list
 * warns when it finds a scrolling parent in its context.
 */
function Frame({
  height,
  children,
}: {
  height: number
  children: React.ReactNode
}) {
  return (
    <ScrollView.Context value={null}>
      <View
        style={{ height }}
        className="self-stretch overflow-hidden rounded-xl border border-border"
      >
        {children}
      </View>
    </ScrollView.Context>
  )
}

function ThreadExample() {
  return (
    <ExampleWrapper fit>
      <Example title="Reasoning chat" className="items-stretch">
        <Frame height={560}>
          <ReasoningChat />
        </Frame>
      </Example>
      <Example title="Agent with an approval" className="items-stretch">
        <Frame height={560}>
          <AgentChat />
        </Frame>
      </Example>
      <Example title="Chat components" className="items-stretch">
        <Frame height={640}>
          <ComponentsChat />
        </Frame>
      </Example>
      <Example title="Versions" className="items-stretch">
        <Frame height={480}>
          <BranchesChat />
        </Frame>
      </Example>
    </ExampleWrapper>
  )
}

export { ThreadExample }
