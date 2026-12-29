import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { GitForkIcon } from "@fabricator-ui/icons-react-native"
import { Pressable, ScrollView, View } from "react-native"

import { useLocalThread } from "@/registry/fabricator/shared/hooks/use-local-thread"
import { getBotFaceActivity } from "@/registry/fabricator/shared/lib/bot-face-session"
import {
  applyChainEvent,
  type ChainEvent,
  type ChainRun,
  type ChainToolStep,
  getChainAnswerOutput,
  isChainRunLive,
} from "@/registry/fabricator/shared/lib/chain-of-thought-model"
import {
  askUser,
  defineChatComponent,
} from "@/registry/fabricator/shared/lib/chat-component-model"
import type {
  ThreadController,
  ThreadMessage,
  ThreadResponse,
} from "@/registry/fabricator/shared/lib/thread-model"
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
import { Badge } from "@/registry/native/ui/badge"
import { BotFace } from "@/registry/native/ui/bot-face"
import { Button } from "@/registry/native/ui/button"
import type { ChainToolViews } from "@/registry/native/ui/chain-of-thought"
import type { ChatComponentPropsOf } from "@/registry/native/ui/chat-component"
import { MessageAction } from "@/registry/native/ui/message-actions"
import { Text } from "@/registry/native/ui/text"
import {
  Thread,
  ThreadActivityRow,
  type ThreadActivitySection,
  ThreadComposer,
  ThreadEmpty,
  ThreadMessages,
  type ThreadNotices,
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

// ── What a coding agent asks ────────────────────────────────────────────────

const LIGHT_PICTURE =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAASCAIAAAC1qksFAAAALUlEQVR42mN48eINTRHD8LLgP5XASLCAYMgOegtGQBzgD7TRfDCILRgtrrEhANiTZpSHpd+2AAAAAElFTkSuQmCC"
const BOLD_PICTURE =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAASCAIAAAC1qksFAAAAL0lEQVR42mNQU9OmKWIYXhZER1+jChoJFhAM2UFvwQiIA/yBNpoPBrEFo8U1NgQAItMZTK/8Wj8AAAAASUVORK5CYII="

type Request = Omit<ChainToolStep, "type" | "status"> &
  Partial<Pick<ChainToolStep, "status">>

const REQUESTS: readonly Request[] = [
  {
    id: "ask",
    name: "AskUserQuestion",
    kind: "custom",
    canSkip: true,
    questions: [
      {
        header: "Storage",
        prompt: "Where should the drafts live?",
        options: [
          {
            id: "local",
            label: "On the device",
            description: "Works offline, stays on one device",
          },
          {
            id: "server",
            label: "On the server",
            description: "Follows the person across devices",
          },
        ],
      },
      {
        header: "Scope",
        prompt: "Which fields does a draft keep?",
        multiple: true,
        options: [
          { id: "text", label: "The text" },
          { id: "files", label: "Attached files" },
          { id: "model", label: "The model picked" },
        ],
      },
      {
        header: "Look",
        prompt: "How should a saved draft look?",
        options: [
          {
            id: "quiet",
            label: "Quiet",
            preview: { src: LIGHT_PICTURE, alt: "A light card" },
          },
          {
            id: "bold",
            label: "Bold",
            preview: {
              src: BOLD_PICTURE,
              alt: "A violet card",
            },
          },
        ],
      },
    ],
  },
  {
    id: "plan",
    name: "ExitPlanMode",
    kind: "custom",
    approval: "requested",
    request: {
      title: "Go ahead with this plan?",
      plan: "1. Add a `drafts` table with the text and its files\n2. Save half a second after the last key\n3. Put the draft back when the page opens\n\nNothing changes for a person who never leaves a draft.",
      scopes: [{ id: "edits", label: "Yes, and accept edits" }],
    },
  },
  {
    id: "push",
    name: "Bash",
    kind: "terminal",
    input: { command: "bunx drizzle-kit push" },
    approval: "requested",
    request: {
      title: "Run outside the sandbox?",
      reason:
        "The migration needs the network, which the sandbox blocks. First time in this project.",
      risk: "medium",
      scopes: [
        { id: "session", label: "In this session" },
        { id: "project", label: "In this project" },
      ],
    },
  },
]

function describe(response: ThreadResponse) {
  if (response.type !== "approval") return "Answered"
  if (!response.approved) return "Denied"
  return response.scope ? `Allowed (${response.scope})` : "Allowed"
}

/** Three questions at once, a plan to go ahead with, and a risky command. */
function RequestsChat() {
  const thread = useLocalThread({
    async run({ update, waitForResponse }) {
      const said: string[] = []
      for (const request of REQUESTS) {
        const step: ChainToolStep = {
          ...request,
          type: "tool",
          status: "pending",
        }
        emit(update, { type: "step-start", step })
        const response = await waitForResponse(request.id)
        said.push(describe(response))
        emit(update, {
          type: "step-end",
          id: request.id,
          ...(response.type === "answers"
            ? {
                output: getChainAnswerOutput(
                  step,
                  response.answers,
                  response.skipped
                ),
              }
            : {}),
        })
      }
      emit(update, {
        type: "step-start",
        step: {
          id: "answer",
          type: "message",
          text: `Drafts are saved. What you told me: ${said.join(", ").toLowerCase()}.`,
          status: "success",
        },
      })
    },
  })

  return (
    <Thread controller={thread}>
      <ThreadViewport>
        <ThreadEmpty>
          <ThreadSuggestions suggestions={["Keep drafts in the composer"]} />
        </ThreadEmpty>
        <ThreadMessages />
      </ThreadViewport>
      <ThreadComposer />
    </Thread>
  )
}

// ── One line of history ─────────────────────────────────────────────────────

const answered = (text: string): ChainRun => ({
  status: "success",
  steps: [{ id: "answer", type: "message", text, status: "success" }],
})

const canRetry = (message: ThreadMessage) =>
  message.role !== "assistant" || message.run.status === "error"

/** Edit rewinds, only a failed reply runs again, and Fork is the app's own. */
function RewindChat() {
  const [forked, setForked] = React.useState(false)
  const thread = useLocalThread({
    editMode: "rewind",
    canRetry,
    initial: {
      messages: [
        {
          id: "q1",
          role: "user",
          status: "sent",
          text: "Which jobs still run on the old queue?",
        },
        {
          id: "a1",
          role: "assistant",
          run: answered("Two: `send-receipts` and `sync-inventory`."),
          meta: { model: "Claude Opus 5.6", effort: "high" },
        },
        {
          id: "q2",
          role: "user",
          status: "sent",
          text: "Move the receipts one.",
        },
        {
          id: "a2",
          role: "assistant",
          run: {
            status: "error",
            error: { message: "The agent lost its connection" },
            steps: [],
          },
          meta: { model: "Claude Opus 5.6", effort: "high" },
        },
      ],
    },
    async run({ update, setMeta }) {
      setMeta({ model: "Claude Opus 5.6", effort: "high" })
      await new Promise((resolve) => setTimeout(resolve, 900))
      update((run, now) =>
        applyChainEvent(
          run,
          {
            type: "step-start",
            step: {
              id: "answer",
              type: "message",
              text: "Moved. `send-receipts` now runs on the new queue, and its retries kept their schedule.",
              status: "success",
            },
          },
          now
        )
      )
    },
  })

  const renderActions = React.useCallback(
    (message: ThreadMessage) =>
      message.role === "assistant" && message.run.status !== "error" ? (
        <MessageAction label="Fork" onClick={() => setForked(true)}>
          <GitForkIcon />
        </MessageAction>
      ) : null,
    []
  )
  return (
    <>
      <Thread
        controller={thread}
        renderActions={renderActions}
        className="h-auto flex-1"
      />
      {forked ? (
        <Text role="status" className="p-2 text-center text-sm">
          Forked into a new session
        </Text>
      ) : null}
    </>
  )
}

// ── The app's own tools and notices ─────────────────────────────────────────

function CheckReport({ step }: { step: ChainToolStep }) {
  const { checks } = step.output as {
    checks: { name: string; passed: boolean }[]
  }
  return (
    <View className="gap-1.5 rounded-xl bg-muted p-3">
      {checks.map((check) => (
        <View
          key={check.name}
          className="flex-row items-center justify-between"
        >
          <Text className="text-sm text-foreground">{check.name}</Text>
          <Badge variant={check.passed ? "secondary" : "destructive"}>
            <Text>{check.passed ? "Passed" : "Failed"}</Text>
          </Badge>
        </View>
      ))}
    </View>
  )
}

function Release({ step }: { step: ChainToolStep }) {
  const { version, notes } = step.output as { version: string; notes: string }
  return (
    <View className="gap-1 rounded-xl border border-border p-4">
      <Text className="font-medium text-foreground">
        Version {version} is live
      </Text>
      <Text className="text-sm text-muted-foreground">{notes}</Text>
    </View>
  )
}

const TOOLS: ChainToolViews = {
  run_checks: {
    view: CheckReport,
    phrase: () => [
      "Checked ",
      { text: "checkout.tsx", href: "https://fabricator.sharphaw.com" },
      " in three browsers",
    ],
  },
  mcp__releases__publish: { view: Release, isPinned: true },
}

function ModelSwitch({ message }: { message: ThreadMessage }) {
  const { from, to } = (message.role === "system" ? message.data : {}) as {
    from: string
    to: string
  }
  return (
    <View className="flex-row items-center gap-3">
      <View className="h-px flex-1 bg-border" />
      <Text className="text-sm text-muted-foreground">
        Switched from {from} to {to}
      </Text>
      <View className="h-px flex-1 bg-border" />
    </View>
  )
}

const NOTICES: ThreadNotices = { "model-switch": ModelSwitch }

const TOOLS_RUN: ChainRun = {
  status: "success",
  startedAt: 0,
  endedAt: 96_000,
  steps: [
    {
      id: "checks",
      type: "tool",
      name: "run_checks",
      kind: "custom",
      status: "success",
      output: {
        checks: [
          { name: "Chrome", passed: true },
          { name: "Safari", passed: true },
          { name: "Firefox", passed: true },
        ],
      },
    },
    {
      id: "publish",
      type: "tool",
      name: "mcp__releases__publish",
      kind: "mcp",
      server: "releases",
      status: "success",
      output: {
        version: "2.4.1",
        notes: "Fixes the total that lagged behind the cart.",
      },
    },
    {
      id: "answer",
      type: "message",
      text: "The fix is out. All three browsers pass.",
      status: "success",
    },
  ],
}

function ToolsChat() {
  const thread = useLocalThread({
    initial: {
      messages: [
        {
          id: "s1",
          role: "system",
          kind: "model-switch",
          text: "Switched to Codex",
          data: { from: "Claude Code", to: "Codex" },
        },
        {
          id: "q1",
          role: "user",
          status: "sent",
          text: "Check the cart fix and ship it.",
        },
        { id: "a1", role: "assistant", run: TOOLS_RUN },
      ],
    },
    run() {
      throw new Error("This example only shows a saved conversation.")
    },
  })
  return <Thread controller={thread} tools={TOOLS} notices={NOTICES} />
}

// ── Two sessions in one Thread ──────────────────────────────────────────────

const DAY = 86_400_000
const TOPICS = {
  uploads: [
    "Why do large uploads stall?",
    "Raise the limit to 200 MB.",
    "Add a progress bar.",
    "What happens offline?",
    "Ship it to staff first.",
  ],
  billing: [
    "Which invoices failed last night?",
    "Send those two again.",
    "Add the tax id to the receipt.",
    "Who still pays by transfer?",
    "Draft a note to them.",
  ],
} as const
type Session = keyof typeof TOPICS

function getMessages(session: Session) {
  const now = new Date().setHours(9, 0, 0, 0)
  return TOPICS[session].flatMap((text, index) => {
    const createdAt = now - (TOPICS[session].length - 1 - index) * DAY * 0.5
    return [
      {
        id: `${session}-q${index}`,
        role: "user" as const,
        status: "sent" as const,
        text,
        createdAt,
      },
      {
        id: `${session}-a${index}`,
        role: "assistant" as const,
        run: answered(
          "Done. I kept the change small, so it's easy to take back, and the tests that cover it pass. The part to watch is the first hour after it ships: errors there would show in the dashboard under the same name as before."
        ),
        createdAt: createdAt + 60_000,
      },
    ]
  })
}

function SessionThread({ session }: { session: Session }) {
  const uploads = useSession("uploads")
  const billing = useSession("billing")
  return (
    <Thread
      controller={session === "uploads" ? uploads : billing}
      scrollKey={session}
    >
      <ThreadViewport>
        <ThreadMessages groupBy="day" />
      </ThreadViewport>
      <ThreadComposer />
    </Thread>
  )
}

function useSession(session: Session) {
  const [initial] = React.useState(() => ({ messages: getMessages(session) }))
  return useLocalThread({
    initial,
    run({ update }) {
      update(() => answered("Noted."))
    },
  })
}

/** Each session opens again where it was left, under its days. */
function SessionsChat() {
  const [session, setSession] = React.useState<Session>("uploads")
  return (
    <>
      <View className="flex-row gap-2 p-2">
        {(["uploads", "billing"] as const).map((id) => (
          <Button
            key={id}
            size="sm"
            variant={id === session ? "secondary" : "ghost"}
            aria-pressed={id === session}
            onPress={() => setSession(id)}
          >
            {id === "uploads" ? "Uploads" : "Billing"}
          </Button>
        ))}
      </View>
      <View className="min-h-0 flex-1">
        <SessionThread session={session} />
      </View>
    </>
  )
}

// ── The line over the composer, for hours of work ───────────────────────────

const TEST_PLAN = [
  { id: "1", content: "Read the checkout tests" },
  { id: "2", content: "Fix the flaky timeout" },
  { id: "3", content: "Run the suite twice" },
]

const fixedLater = (text: string): ChainRun => ({
  status: "success",
  startedAt: 0,
  endedAt: 42_000,
  steps: [
    {
      id: "read",
      type: "tool",
      name: "Read",
      kind: "read",
      input: { file_path: "tests/checkout.test.ts" },
      status: "success",
    },
    { id: "answer", type: "message", text, status: "success" },
  ],
})

const SECTIONS: readonly ThreadActivitySection[] = [
  {
    id: "goal",
    title: "Goal",
    placement: "before",
    content: (
      <ThreadActivityRow
        actions={
          <Button variant="ghost" size="sm">
            Edit
          </Button>
        }
      >
        No flaky checkout tests by Friday
      </ThreadActivityRow>
    ),
  },
  {
    id: "limit",
    title: "Usage",
    summary: "81% of limit",
    content: (
      <ThreadActivityRow
        actions={
          <Text className="text-sm text-muted-foreground">Resets at 18:00</Text>
        }
      >
        81% of this week's limit
      </ThreadActivityRow>
    ),
  },
]

/** What the face acts out: the step that runs, or rest. */
function getActivity(thread: ThreadController) {
  const head = thread.messages.at(-1)
  if (head?.role !== "assistant" || !isChainRunLive(head.run.status)) {
    return undefined
  }
  const step = head.run.steps.findLast((entry) => entry.type !== "plan")
  return step ? getBotFaceActivity(step) : "thinking"
}

/** A face acts out the step, and a queued message can steer the reply. */
function ActivityChat() {
  const thread = useLocalThread({
    initial: {
      messages: [
        {
          id: "q1",
          role: "user",
          status: "sent",
          text: "Why does the checkout suite fail on CI?",
        },
        {
          id: "a1",
          role: "assistant",
          run: fixedLater(
            "One test waits for a fixed second, and CI is slower than that. Send me any message and I'll fix it."
          ),
        },
      ],
    },
    onSteer: () => {},
    async run({ update, signal }) {
      const plan = (done: number) =>
        emit(update, {
          type: "step-start",
          step: {
            id: "plan",
            type: "plan",
            status: done === TEST_PLAN.length ? "success" : "running",
            entries: TEST_PLAN.map((entry, index) => ({
              ...entry,
              status:
                index < done
                  ? "completed"
                  : index === done
                    ? "in_progress"
                    : "pending",
            })),
          },
        })
      const steps = [
        {
          name: "Read",
          kind: "read",
          input: { file_path: "checkout.test.ts" },
        },
        {
          name: "Edit",
          kind: "edit",
          input: { file_path: "checkout.test.ts" },
        },
        { name: "Bash", kind: "terminal", input: { command: "bun test" } },
      ] as const
      for (const [index, step] of steps.entries()) {
        plan(index)
        const id = `step-${index}`
        emit(update, {
          type: "step-start",
          step: { id, type: "tool", ...step },
        })
        await wait(4000, signal)
        emit(update, { type: "step-end", id })
      }
      plan(TEST_PLAN.length)
      emit(update, {
        type: "step-start",
        step: {
          id: "answer",
          type: "message",
          text: "Fixed: the test now waits for the order itself. Two clean runs in a row.",
          status: "success",
        },
      })
    },
  })
  return (
    <Thread controller={thread} chain={{ expectWork: true }}>
      <ThreadViewport>
        <ThreadMessages />
      </ThreadViewport>
      <ThreadComposer
        activity={SECTIONS}
        activityProps={{
          restingLabel: "Ready to fix it",
          mark: (
            <BotFace
              color="violet"
              state={getActivity(thread) ?? "idle"}
              frameRate={20}
              followPointer={false}
              style={{ width: "100%", height: "100%" }}
            />
          ),
        }}
      />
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
      <Example title="Questions, a plan and a risk" className="items-stretch">
        <Frame height={640}>
          <RequestsChat />
        </Frame>
      </Example>
      <Example title="Rewind and your own actions" className="items-stretch">
        <Frame height={560}>
          <RewindChat />
        </Frame>
      </Example>
      <Example title="Your own tools and notices" className="items-stretch">
        <Frame height={560}>
          <ToolsChat />
        </Frame>
      </Example>
      <Example title="Sessions by day" className="items-stretch">
        <Frame height={560}>
          <SessionsChat />
        </Frame>
      </Example>
      <Example title="Long work" className="items-stretch">
        <Frame height={560}>
          <ActivityChat />
        </Frame>
      </Example>
    </ExampleWrapper>
  )
}

export { ThreadExample }
