"use client"

import * as React from "react"
import { ImageIcon, PauseIcon, PlayIcon, VideoIcon } from "lucide-react"
import { z } from "zod"

import { useLocalThread } from "@/styles/base-fabricator/hooks/use-local-thread"
import {
  applyChainEvent,
  type ChainEvent,
  type ChainRun,
} from "@/styles/base-fabricator/lib/chain-of-thought-model"
import {
  askUser,
  defineChatComponent,
} from "@/styles/base-fabricator/lib/chat-component-model"
import {
  Artifact,
  ArtifactActions,
  ArtifactContent,
  ArtifactDescription,
  ArtifactFooter,
  ArtifactHeader,
  ArtifactIcon,
  ArtifactNotice,
  ArtifactTitle,
  ArtifactVersions,
} from "@/styles/base-fabricator/ui/artifact"
import { Button } from "@/styles/base-fabricator/ui/button"
import type { ChatComponentPropsOf } from "@/styles/base-fabricator/ui/chat-component"
import {
  Thread,
  ThreadComposer,
  ThreadEmpty,
  ThreadMessages,
  ThreadPanel,
  ThreadSuggestions,
  ThreadViewport,
} from "@/styles/base-fabricator/ui/thread"

// ── Definitions: shared with the server, which turns them into tools ────────

const poster = defineChatComponent({
  name: "generate_poster",
  title: "Poster",
  description:
    "Make poster takes. The person chooses one; their choice comes back as a reference.",
  input: z.object({
    prompt: z.string(),
    count: z.number().min(1).max(4).default(4),
    aspect: z.enum(["1:1", "3:4", "16:9"]).default("3:4"),
  }),
  output: z.object({
    takes: z.array(z.object({ id: z.string(), hue: z.number() })),
  }),
  displays: ["inline", "panel", "fullscreen"],
  artifact: ({ input }) => input.prompt && `poster:${input.prompt}`,
  size: ({ input }) => ({
    aspectRatio: (input.aspect ?? "3:4").replace(":", " / "),
  }),
  text: ({ input, output }) =>
    output
      ? `Made ${output.takes.length} posters`
      : `Making posters: ${input.prompt ?? ""}`,
  modelOutput: ({ output }) =>
    `Made takes ${output.takes.map((take) => take.id).join(", ")}. Wait for the person to choose.`,
})

const film = defineChatComponent({
  name: "make_film",
  title: "Launch film",
  description:
    "Render a short launch film. Notes come back as references with a time.",
  input: z.object({ title: z.string(), seconds: z.number().default(10) }),
  output: z.object({ seconds: z.number() }),
  displays: ["inline", "panel", "pip", "fullscreen"],
  artifact: () => "film:launch",
  size: () => ({ aspectRatio: "16 / 9" }),
  text: ({ output }) =>
    output ? `Rendered a ${output.seconds}s film` : "Rendering a film",
})

const palette = defineChatComponent({
  name: "brand_colors",
  title: "Brand colours",
  placement: "step",
  output: z.object({
    colors: z.array(z.object({ name: z.string(), hue: z.number() })),
  }),
  text: ({ output }) =>
    output
      ? `Looked up ${output.colors.length} brand colours`
      : "Looking up brand colours",
})

// ── Renderers: the app's own UI ─────────────────────────────────────────────

function PosterCard(props: ChatComponentPropsOf<typeof poster>) {
  const { input, output, artifact, draft, send, display } = props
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
  const count = input.count ?? 4
  return (
    <Artifact {...props}>
      <ArtifactHeader>
        <ArtifactIcon>
          <ImageIcon />
        </ArtifactIcon>
        <ArtifactTitle />
        <ArtifactDescription>
          {output ? input.prompt : undefined}
        </ArtifactDescription>
        <ArtifactVersions />
        <ArtifactActions />
      </ArtifactHeader>
      <div
        className={
          display === "inline"
            ? "grid grid-cols-2 gap-(--density-gap-8) sm:grid-cols-4"
            : "grid grid-cols-2 gap-(--density-gap-12)"
        }
      >
        {Array.from({ length: count }, (_, index) => {
          const take = output?.takes[index]
          return (
            <ArtifactContent key={index} className="group/take">
              {take ? (
                <div
                  className="flex size-full items-end p-3"
                  style={{
                    background: `linear-gradient(160deg, oklch(0.78 0.12 ${take.hue}), oklch(0.42 0.16 ${take.hue + 40}))`,
                  }}
                >
                  <span className="rounded-full bg-black/40 px-2 py-0.5 type-xs font-medium text-white">
                    Take {index + 1}
                  </span>
                  {draft ? (
                    <Button
                      size="xs"
                      variant="secondary"
                      className="ml-auto opacity-0 group-hover/take:opacity-100 focus-visible:opacity-100"
                      onClick={() =>
                        draft("", { references: reference(index + 1) })
                      }
                    >
                      Choose
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </ArtifactContent>
          )
        })}
      </div>
      {output && send ? (
        <ArtifactFooter>
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              send("Continue with this one", { references: reference(2) })
            }
          >
            Continue with take 2
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => draft?.("Make them ")}
          >
            Ask for changes
          </Button>
        </ArtifactFooter>
      ) : null}
      <ArtifactNotice />
    </Artifact>
  )
}

const formatTime = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`

function FilmCard(props: ChatComponentPropsOf<typeof film>) {
  const { input, output, artifact, draft, setPlaying, display } = props
  const seconds = output?.seconds ?? input.seconds ?? 10
  const [time, setTime] = React.useState(0)
  const [playing, setPlayingState] = React.useState(false)
  const play = (next: boolean) => {
    setPlayingState(next)
    setPlaying?.(next)
  }
  // The stand-in "video": a clock the playhead follows.
  React.useEffect(() => {
    if (!playing) return
    let last = performance.now()
    let frame = requestAnimationFrame(function tick(now) {
      setTime((current) => {
        const next = current + (now - last) / 1000
        if (next >= seconds) {
          setPlayingState(false)
          setPlaying?.(false)
          return seconds
        }
        return next
      })
      last = now
      frame = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(frame)
  }, [playing, seconds, setPlaying])
  const progress = time / seconds
  return (
    <Artifact {...props}>
      <ArtifactHeader>
        <ArtifactIcon>
          <VideoIcon />
        </ArtifactIcon>
        <ArtifactTitle>
          {artifact ? `Launch film v${artifact.version}` : "Launch film"}
        </ArtifactTitle>
        <ArtifactDescription>
          {output ? `${seconds}s` : undefined}
        </ArtifactDescription>
        <ArtifactVersions />
        <ArtifactActions />
      </ArtifactHeader>
      <ArtifactContent>
        {output ? (
          <div className="relative flex size-full items-center justify-center overflow-hidden bg-[oklch(0.2_0.04_270)]">
            <span
              className={
                display === "pip"
                  ? "type-sm font-semibold text-white"
                  : "text-2xl font-semibold tracking-tight text-white"
              }
              style={{
                transform: `translateX(${(1 - Math.min(1, progress * 2.5)) * -120}%)`,
                opacity: Math.min(1, progress * 3),
              }}
            >
              {input.title ?? "Fabricator"}
            </span>
            <div className="absolute inset-x-3 bottom-3 flex items-center gap-(--density-gap-8) type-xs text-white">
              <Button
                size="icon-xs"
                variant="secondary"
                className="bg-white text-black hover:bg-white/90"
                aria-label={playing ? "Pause" : "Play"}
                onClick={() => {
                  if (!playing && time >= seconds) setTime(0)
                  play(!playing)
                }}
              >
                {playing ? <PauseIcon /> : <PlayIcon />}
              </Button>
              <input
                type="range"
                aria-label="Seek"
                min={0}
                max={seconds}
                step={0.1}
                value={time}
                onChange={(event) => setTime(Number(event.target.value))}
                className="min-w-0 flex-1 accent-white"
              />
              <span className="tabular-nums">{formatTime(time)}</span>
            </div>
          </div>
        ) : null}
      </ArtifactContent>
      {output && draft && artifact && display !== "pip" ? (
        <ArtifactFooter>
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              draft("", {
                references: [
                  {
                    kind: "artifact",
                    id: `${artifact.key}@${artifact.version}~${Math.floor(time)}`,
                    label: `Launch film v${artifact.version}`,
                    key: artifact.key,
                    version: artifact.version,
                    at: Math.floor(time),
                  },
                ],
              })
            }
          >
            Note at {formatTime(time)}
          </Button>
        </ArtifactFooter>
      ) : null}
      <ArtifactNotice />
    </Artifact>
  )
}

function PaletteTable({ output }: ChatComponentPropsOf<typeof palette>) {
  if (!output) return null
  return (
    <ul className="flex flex-wrap gap-(--density-gap-8) py-1 type-sm">
      {output.colors.map((color) => (
        <li key={color.name} className="flex items-center gap-1.5">
          <span
            className="size-3 rounded-full"
            style={{ background: `oklch(0.65 0.15 ${color.hue})` }}
          />
          {color.name}
        </li>
      ))}
    </ul>
  )
}

const COMPONENTS = [
  poster.render(PosterCard),
  film.render(FilmCard),
  palette.render(PaletteTable),
  askUser.render(null),
]

// ── A stand-in agent on a clock ─────────────────────────────────────────────

type Update = (change: (run: ChainRun, now: number) => ChainRun) => void

function wait(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(resolve, ms)
    signal.addEventListener("abort", () => {
      window.clearTimeout(timer)
      reject(new DOMException("Stopped", "AbortError"))
    })
  })
}

const emit = (update: Update, event: ChainEvent) =>
  update((run, now) => applyChainEvent(run, event, now))

async function say(
  update: Update,
  signal: AbortSignal,
  id: string,
  text: string
) {
  emit(update, { type: "step-start", step: { id, type: "message", text: "" } })
  for (const word of text.match(/\S+\s*/g) ?? []) {
    await wait(30, signal)
    emit(update, { type: "step-delta", id, text: word })
  }
  emit(update, { type: "step-end", id })
}

const ASPECTS: Record<string, "3:4" | "1:1" | "16:9"> = {
  Portrait: "3:4",
  Square: "1:1",
  Wide: "16:9",
}

export function ThreadChatComponents() {
  const filmCount = React.useRef(0)
  const thread = useLocalThread({
    async run({ messages, reply, update, signal, waitForResponse }) {
      const last = messages.at(-1)
      const text = last?.role === "user" ? last.text : ""
      const id = (name: string) => `${reply.id}-${name}`
      await wait(400, signal)

      if (/film/i.test(text)) {
        filmCount.current += 1
        const call = id("film")
        emit(update, {
          type: "step-start",
          step: {
            id: call,
            type: "tool",
            name: "make_film",
            kind: "custom",
            input: { title: "Fabricator", seconds: 10 },
          },
        })
        for (const value of [0.1, 0.35, 0.6, 0.85]) {
          await wait(600, signal)
          emit(update, {
            type: "step-update",
            id: call,
            patch: { progress: { label: "Rendering", value } },
          })
        }
        await wait(500, signal)
        emit(update, {
          type: "step-update",
          id: call,
          patch: { output: { seconds: 10 }, progress: undefined },
        })
        emit(update, { type: "step-end", id: call })
        await say(
          update,
          signal,
          id("answer"),
          "Here's the film. Pause anywhere and press Note to tell me what to change."
        )
        return
      }

      if (/continue|take/i.test(text)) {
        await say(
          update,
          signal,
          id("answer"),
          "Good choice. I'll build the launch page around take 2: its colours lead, and the headline sits in its empty corner."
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
              { name: "Ember", hue: 30 },
              { name: "Tide", hue: 220 },
              { name: "Moss", hue: 140 },
            ],
          },
        },
      })
      emit(update, { type: "step-end", id: colors })

      const call = id("poster")
      emit(update, {
        type: "step-start",
        step: {
          id: call,
          type: "tool",
          name: "generate_poster",
          kind: "custom",
          status: "pending",
          input: {},
        },
      })
      // The input arrives as the agent writes it.
      for (const prompt of [
        "A launch",
        "A launch poster in",
        "A launch poster in the brand colours",
      ]) {
        await wait(250, signal)
        emit(update, {
          type: "step-update",
          id: call,
          patch: { input: { prompt } },
        })
      }
      emit(update, {
        type: "step-update",
        id: call,
        patch: {
          status: "running",
          input: {
            prompt: "A launch poster in the brand colours",
            count: 4,
            aspect,
          },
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
            takes: [30, 220, 140, 300].map((hue, index) => ({
              id: `take-${index + 1}`,
              hue,
            })),
          },
        },
      })
      emit(update, { type: "step-end", id: call })
      await say(
        update,
        signal,
        id("answer"),
        "Four takes. Choose one, or tell me what to change."
      )
    },
  })

  return (
    <div className="h-[44rem] w-full max-w-5xl overflow-hidden rounded-(--radius-surface) border border-border">
      <Thread controller={thread} components={COMPONENTS}>
        <ThreadViewport>
          <ThreadEmpty>
            <p className="font-heading text-(length:--type-h4-size) font-semibold">
              What are we making?
            </p>
            <ThreadSuggestions
              suggestions={[
                "A launch poster, 4 options",
                "Now a 10 s launch film",
              ]}
            />
          </ThreadEmpty>
          <ThreadMessages />
        </ThreadViewport>
        <ThreadComposer />
        <ThreadPanel />
      </Thread>
    </div>
  )
}
