"use client"

import * as React from "react"
import {
  CloudRainIcon,
  CloudSunIcon,
  GlobeIcon,
  HotelIcon,
  MapPinIcon,
  MicIcon,
  PaperclipIcon,
  RouteIcon,
  StarIcon,
  SunIcon,
} from "@fabricator-ui/icons"
import { ClaudeIcon, OpenaiIcon } from "@fabricator-ui/icons/brands"
import { z } from "zod"

import { useLocalThread } from "@/styles/base-fabricator/hooks/use-local-thread"
import {
  askUser,
  defineChatComponent,
} from "@/styles/base-fabricator/lib/chat-component-model"
import type { ThreadController } from "@/styles/base-fabricator/lib/thread-model"
import {
  Artifact,
  ArtifactActions,
  ArtifactDescription,
  ArtifactHeader,
  ArtifactIcon,
  ArtifactTitle,
} from "@/styles/base-fabricator/ui/artifact"
import { Button } from "@/styles/base-fabricator/ui/button"
import type { ChatComponentPropsOf } from "@/styles/base-fabricator/ui/chat-component"
import {
  ChatInput,
  ChatInputActions,
  ChatInputAttachment,
  ChatInputAttachments,
  ChatInputButton,
  ChatInputContextMeter,
  ChatInputFooter,
  ChatInputSubmit,
  ChatInputTextarea,
  ChatInputTools,
  useChatInputAttachments,
} from "@/styles/base-fabricator/ui/chat-input"
import {
  ModelPicker,
  modelPickerContentVariants,
  ModelPickerEffort,
  ModelPickerEffortMeter,
  ModelPickerFooter,
  ModelPickerGroup,
  ModelPickerGroupLabel,
  ModelPickerItem,
  ModelPickerItemName,
} from "@/styles/base-fabricator/ui/model-picker"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/styles/base-fabricator/ui/popover"
import {
  Thread,
  ThreadComposer,
  ThreadEmpty,
  ThreadMessages,
  ThreadPanel,
  ThreadSuggestions,
  ThreadViewport,
  useThreadComposer,
  useThreadPlaceholder,
} from "@/styles/base-fabricator/ui/thread"

import { type ScenarioId, SCENARIOS } from "../_lib/anatomy"
import type { ComposerOptions } from "../_lib/lesson-code"
import type { LessonId, LessonOptionsById } from "../_lib/lessons"
import {
  createFlightRun,
  createReplyRun,
  createRequestRun,
  createWorkRun,
  FORECAST,
  runChat,
  runComponent,
  runGuide,
  runHotels,
  runQuick,
  runReview,
  runTrip,
  runWeather,
  TRIP_HISTORY,
} from "../_lib/runs"

export type AppOptions = { [Id in LessonId]: LessonOptionsById[Id] }

const STARTERS = ["Plan three days in Lisbon", "Explain a stack trace"]

// ── Dictation ───────────────────────────────────────────────────────────────

type Recognition = {
  continuous: boolean
  interimResults: boolean
  lang: string
  onresult: ((event: SpeechRecognitionEvent) => void) | null
  onerror: (() => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}

function getRecognition() {
  if (typeof window === "undefined") return null
  const constructor =
    Reflect.get(window, "SpeechRecognition") ??
    Reflect.get(window, "webkitSpeechRecognition")
  return typeof constructor === "function"
    ? (constructor as new () => Recognition)
    : null
}

// Where the browser can't recognize speech (none, no microphone, no
// permission), the words arrive one at a time, as interim results do.
const SPOKEN = "Find a quiet café near the river for tomorrow morning"

/** Types what you say into the draft, with the browser's speech recognition. */
function useDictation(onText: (text: string) => void) {
  const [isDictating, setDictating] = React.useState(false)
  const stopRef = React.useRef<(() => void) | null>(null)
  const onTextRef = React.useRef(onText)
  React.useEffect(() => {
    onTextRef.current = onText
  })

  const stop = React.useCallback(() => {
    stopRef.current?.()
    stopRef.current = null
    setDictating(false)
  }, [])

  const standIn = React.useCallback(() => {
    const words = SPOKEN.split(" ")
    let count = 0
    const timer = window.setInterval(() => {
      count += 1
      onTextRef.current(words.slice(0, count).join(" "))
      if (count < words.length) return
      window.clearInterval(timer)
      stopRef.current = null
      setDictating(false)
    }, 200)
    stopRef.current = () => window.clearInterval(timer)
  }, [])

  const start = React.useCallback(() => {
    setDictating(true)
    const Recognizer = getRecognition()
    if (!Recognizer) return standIn()
    const recognition = new Recognizer()
    recognition.continuous = true
    recognition.interimResults = true
    recognition.lang = navigator.language
    recognition.onresult = (event) => {
      onTextRef.current(
        Array.from(event.results)
          .map((result) => result[0]?.transcript ?? "")
          .join("")
      )
    }
    let hasFailed = false
    recognition.onerror = () => {
      hasFailed = true
    }
    recognition.onend = () => {
      if (hasFailed) return standIn()
      stopRef.current = null
      setDictating(false)
    }
    recognition.start()
    stopRef.current = () => {
      recognition.onend = null
      recognition.stop()
    }
  }, [standIn])

  React.useEffect(() => () => stopRef.current?.(), [])

  return { isDictating, start, stop }
}

// ── Model Picker ────────────────────────────────────────────────────────────

const MODELS = [
  {
    provider: "Claude",
    icon: ClaudeIcon,
    models: [
      { id: "claude-opus-5-5", label: "Claude Opus 5.5", short: "Opus 5.5" },
      {
        id: "claude-sonnet-5-5",
        label: "Claude Sonnet 5.5",
        short: "Sonnet 5.5",
      },
    ],
  },
  {
    provider: "OpenAI",
    icon: OpenaiIcon,
    models: [{ id: "gpt-6.2-sol", label: "GPT-6.2 Sol", short: "GPT-6.2" }],
  },
]

const EFFORTS = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
]

function ModelMenu() {
  const [modelId, setModelId] = React.useState("claude-sonnet-5-5")
  const [effort, setEffort] = React.useState<string | null>("medium")
  const [isOpen, setOpen] = React.useState(false)
  const group =
    MODELS.find((entry) =>
      entry.models.some((model) => model.id === modelId)
    ) ?? MODELS[0]
  const model =
    group.models.find((entry) => entry.id === modelId) ?? group.models[0]
  const effortLabel =
    EFFORTS.find((level) => level.value === effort)?.label ?? "Default"

  return (
    <Popover open={isOpen} onOpenChange={setOpen}>
      <PopoverTrigger
        // Named for the inspector, which reads parts by their slot.
        data-slot="model-picker-trigger"
        render={
          <ChatInputButton
            aria-label={`${model.short}, ${effortLabel} effort, change model`}
          />
        }
      >
        <group.icon color="brand" />
        <span className="text-foreground @max-md/chat-input:hidden">
          {model.short}
        </span>
        <ModelPickerEffortMeter levels={EFFORTS} value={effort} />
      </PopoverTrigger>
      <PopoverContent
        aria-label="Model and effort"
        side="top"
        align="end"
        sideOffset={10}
        className={modelPickerContentVariants({
          className: "w-72 bg-surface-5 shadow-surface-5",
        })}
      >
        <ModelPicker className="max-h-96">
          {MODELS.map((entry) => (
            <ModelPickerGroup key={entry.provider}>
              <ModelPickerGroupLabel>
                <entry.icon color="brand" />
                {entry.provider}
              </ModelPickerGroupLabel>
              {entry.models.map((option) => (
                <ModelPickerItem
                  key={option.id}
                  selected={option.id === modelId}
                  onClick={() => {
                    setModelId(option.id)
                    setOpen(false)
                  }}
                >
                  <ModelPickerItemName>{option.label}</ModelPickerItemName>
                </ModelPickerItem>
              ))}
            </ModelPickerGroup>
          ))}
          <ModelPickerFooter>
            <ModelPickerEffort
              levels={EFFORTS}
              value={effort}
              onValueChange={setEffort}
            >
              <span className="type-sm font-medium text-foreground">
                Effort
              </span>
            </ModelPickerEffort>
          </ModelPickerFooter>
        </ModelPicker>
      </PopoverContent>
    </Popover>
  )
}

// ── The composer ────────────────────────────────────────────────────────────

/**
 * Your own Chat Input: files, a search tool, dictation, the model. Memoized,
 * with the thread's stable `send`: `useThreadComposer` changes only with the
 * status, so the composer doesn't render with every token of a reply.
 */
const AppComposer = React.memo(function AppComposer({
  options,
  send,
}: {
  options: ComposerOptions
  send: ThreadController["send"]
}) {
  const composer = useThreadComposer()
  const placeholder = useThreadPlaceholder()
  const files = useChatInputAttachments()
  const pickerRef = React.useRef<HTMLInputElement>(null)
  const [isSearchOn, setIsSearchOn] = React.useState(false)
  // What was in the draft when dictation started, so what you say follows it.
  const draftBefore = React.useRef("")
  const dictation = useDictation((text) => {
    const before = draftBefore.current
    composer.apiRef.current?.setValue(
      before && text ? `${before} ${text}` : before || text
    )
  })
  const hasTools = options.attach || options.search

  return (
    <ThreadComposer>
      <ChatInput
        {...composer}
        onSubmit={(text) => {
          if (!text.trim()) return
          dictation.stop()
          // Words alone also answer a request that waits.
          if (files.attachments.length === 0) return composer.onSubmit(text)
          void send({
            text,
            attachments: files.attachments.map(({ id, name }) => ({
              id,
              name,
            })),
          })
          files.clear()
        }}
        onAttach={options.attach ? files.attach : undefined}
        hasContent={files.hasContent}
        isUploading={files.isUploading}
      >
        {options.attach ? (
          <ChatInputAttachments>
            {files.attachments.map((file) => (
              <ChatInputAttachment
                key={file.id}
                name={file.name}
                src={file.src}
                isUploading={file.isUploading}
                onRemove={() => files.remove(file.id)}
              />
            ))}
          </ChatInputAttachments>
        ) : null}
        <ChatInputTextarea
          aria-label="Message"
          placeholder={dictation.isDictating ? "Listening…" : placeholder}
        />
        <ChatInputFooter>
          {hasTools ? (
            <ChatInputTools>
              {options.attach ? (
                <>
                  <ChatInputButton
                    aria-label="Attach files"
                    onClick={() => pickerRef.current?.click()}
                  >
                    <PaperclipIcon />
                  </ChatInputButton>
                  <input
                    ref={pickerRef}
                    type="file"
                    multiple
                    hidden
                    onChange={(event) => {
                      files.attach(Array.from(event.target.files ?? []))
                      event.target.value = ""
                    }}
                  />
                </>
              ) : null}
              {options.search ? (
                <ChatInputButton
                  aria-label="Search the web"
                  aria-pressed={isSearchOn}
                  onClick={() => setIsSearchOn((value) => !value)}
                >
                  <GlobeIcon />
                </ChatInputButton>
              ) : null}
            </ChatInputTools>
          ) : null}
          <ChatInputActions>
            {options.context ? (
              <ChatInputContextMeter
                value={0.42}
                label="84K"
                className="max-sm:hidden"
              />
            ) : null}
            {options.model ? <ModelMenu /> : null}
            {options.dictation ? (
              <ChatInputButton
                aria-label={
                  dictation.isDictating ? "Stop dictation" : "Dictate"
                }
                aria-pressed={dictation.isDictating}
                onClick={() => {
                  if (dictation.isDictating) return dictation.stop()
                  draftBefore.current = (
                    composer.apiRef.current?.getValue() ?? ""
                  ).trimEnd()
                  dictation.start()
                  composer.apiRef.current?.focus()
                }}
              >
                <MicIcon />
              </ChatInputButton>
            ) : null}
            <ChatInputSubmit />
          </ChatInputActions>
        </ChatInputFooter>
      </ChatInput>
    </ThreadComposer>
  )
})

// ── Your UI: a walking route ────────────────────────────────────────────────

const routeInput = z.object({ stops: z.array(z.string()) })
const routeOutput = z.object({ minutes: z.number() })
const routeText = ({
  input,
}: {
  input: { stops?: readonly (string | undefined)[] }
}) => `Mapped ${input.stops?.length ?? 0} stops`

const inlineRoute = defineChatComponent({
  name: "show_route",
  title: "Walking route",
  input: routeInput,
  output: routeOutput,
  displays: ["inline"],
  text: routeText,
})

const panelRoute = defineChatComponent({
  name: "show_route",
  title: "Walking route",
  input: routeInput,
  output: routeOutput,
  displays: ["inline", "panel"],
  text: routeText,
})

function RouteCard(props: ChatComponentPropsOf<typeof inlineRoute>) {
  const stops = props.input.stops ?? []
  return (
    <Artifact {...props}>
      <ArtifactHeader>
        <ArtifactIcon>
          <RouteIcon />
        </ArtifactIcon>
        <ArtifactTitle />
        <ArtifactDescription>
          {props.output ? `${props.output.minutes} min on foot` : undefined}
        </ArtifactDescription>
        <ArtifactActions />
      </ArtifactHeader>
      <ol className="flex flex-col gap-(--density-8)">
        {stops.map((stop, index) => (
          <li
            key={`${stop}-${index}`}
            className="flex items-center gap-(--density-8) text-(length:--type-sm-size)"
          >
            <MapPinIcon
              aria-hidden
              className="size-(--density-icon-16) shrink-0 text-muted-foreground"
            />
            <span className="text-muted-foreground tabular-nums">
              {index + 1}
            </span>
            {stop}
          </li>
        ))}
      </ol>
    </Artifact>
  )
}

// ── Your UI: hotels to choose from ──────────────────────────────────────────

const hotelsDefinition = defineChatComponent({
  name: "show_hotels",
  title: "Hotels",
  input: z.object({
    hotels: z.array(
      z.object({
        name: z.string(),
        area: z.string(),
        price: z.number(),
        rating: z.number(),
      })
    ),
  }),
  displays: ["inline"],
  text: ({ input }) => `Showed ${input.hotels?.length ?? 0} hotels`,
})

/** Each hotel can be chosen; choosing sends a message, as a person would. */
function HotelCards(props: ChatComponentPropsOf<typeof hotelsDefinition>) {
  const hotels = props.input.hotels ?? []
  return (
    <Artifact {...props}>
      <ArtifactHeader>
        <ArtifactIcon>
          <HotelIcon />
        </ArtifactIcon>
        <ArtifactTitle />
        <ArtifactDescription>Three nights from Friday</ArtifactDescription>
      </ArtifactHeader>
      <ul className="grid gap-(--density-8) sm:grid-cols-3">
        {hotels.map((hotel) =>
          hotel ? (
            <li
              key={hotel.name}
              className="flex flex-col gap-(--density-4) rounded-(--radius-control) bg-background p-(--density-12)"
            >
              <span className="text-(length:--type-sm-size) font-semibold">
                {hotel.name}
              </span>
              <span className="flex items-center gap-(--density-4) text-(length:--type-xs-size) text-muted-foreground">
                {hotel.area} ·
                <StarIcon aria-hidden className="size-3" />
                {hotel.rating}
              </span>
              <span className="text-(length:--type-sm-size) tabular-nums">
                €{hotel.price}
                <span className="text-muted-foreground"> a night</span>
              </span>
              <Button
                size="sm"
                variant="secondary"
                className="mt-(--density-4)"
                disabled={!props.send}
                onClick={() => props.send?.(`Book ${hotel.name}`)}
              >
                Choose
              </Button>
            </li>
          ) : null
        )}
      </ul>
    </Artifact>
  )
}

// ── Your UI: a forecast ─────────────────────────────────────────────────────

const forecastDefinition = defineChatComponent({
  name: "show_forecast",
  title: "Forecast",
  input: z.object({
    city: z.string(),
    days: z.array(
      z.object({
        day: z.string(),
        sky: z.string(),
        high: z.number(),
        low: z.number(),
      })
    ),
  }),
  displays: ["inline"],
  text: ({ input }) => `Forecast for ${input.city ?? "the trip"}`,
})

const SKY_ICONS: Record<string, typeof SunIcon> = {
  sun: SunIcon,
  "cloud-sun": CloudSunIcon,
  rain: CloudRainIcon,
}

const SKY_LABELS: Record<string, string> = {
  sun: "Sunny",
  "cloud-sun": "Some cloud",
  rain: "Rain",
}

function ForecastCard(props: ChatComponentPropsOf<typeof forecastDefinition>) {
  const days = props.input.days ?? FORECAST
  return (
    <Artifact {...props}>
      <ArtifactHeader>
        <ArtifactIcon>
          <CloudSunIcon />
        </ArtifactIcon>
        <ArtifactTitle />
        <ArtifactDescription>{props.input.city}</ArtifactDescription>
      </ArtifactHeader>
      <ul className="grid grid-cols-4 gap-(--density-8)">
        {days.map((entry) => {
          if (!entry) return null
          const sky = entry.sky ?? "sun"
          const Icon = SKY_ICONS[sky] ?? SunIcon
          return (
            <li
              key={entry.day}
              className="flex flex-col items-center gap-(--density-4) rounded-(--radius-control) bg-background py-(--density-8)"
            >
              <span className="text-(length:--type-xs-size) text-muted-foreground">
                {entry.day}
              </span>
              <Icon
                role="img"
                aria-label={SKY_LABELS[sky] ?? sky}
                className="size-(--density-icon-20)"
              />
              <span className="text-(length:--type-sm-size) tabular-nums">
                {entry.high}°
                <span className="text-muted-foreground"> {entry.low}°</span>
              </span>
            </li>
          )
        })}
      </ul>
    </Artifact>
  )
}

const SHARED_COMPONENTS = [
  askUser.render(null),
  hotelsDefinition.render(HotelCards),
  forecastDefinition.render(ForecastCard),
]
const INLINE_COMPONENTS = [...SHARED_COMPONENTS, inlineRoute.render(RouteCard)]
const PANEL_COMPONENTS = [...SHARED_COMPONENTS, panelRoute.render(RouteCard)]

// ── The chat ────────────────────────────────────────────────────────────────

function getRun(scenario: ScenarioId, options: AppOptions) {
  switch (scenario) {
    case "stay":
      return createReplyRun(options.reply)
    case "museum":
      return createWorkRun(options.work)
    case "dinner":
      return createRequestRun(options.request)
    case "walk":
      return runComponent
    case "quick":
      return runQuick
    case "guide":
      return runGuide
    case "review":
      return runReview
    case "trip":
      return runTrip
    case "flight":
      return createFlightRun()
    case "hotels":
      return runHotels
    case "weather":
      return runWeather
    default:
      return runChat
  }
}

/**
 * One chat of the app, with every lesson's options applied. It sends its
 * chat's prompt once, so each chat plays as it opens; the app remounts it
 * to play again.
 */
export function AiChat({
  scenario,
  options,
}: {
  scenario: ScenarioId
  options: AppOptions
}) {
  // The run reads the options once, when the chat opens.
  const [run] = React.useState(() => getRun(scenario, options))
  const thread = useLocalThread({
    run,
    initial: scenario === "trip" ? { messages: TRIP_HISTORY } : undefined,
  })
  const prompt = SCENARIOS.find((entry) => entry.id === scenario)?.prompt
  const { send } = thread

  React.useEffect(() => {
    if (!prompt) return
    const timer = window.setTimeout(() => void send({ text: prompt }), 500)
    return () => window.clearTimeout(timer)
  }, [prompt, send])

  return (
    <Thread
      controller={thread}
      size={options.thread.size}
      assistant={
        options.reply.author
          ? { id: "fabricator-ai", name: "Fabricator AI", color: "info" }
          : undefined
      }
      chain={{ narration: options.work.narration }}
      approvals={options.request.approvals}
      components={
        options.component.display === "panel"
          ? PANEL_COMPONENTS
          : INLINE_COMPONENTS
      }
      className="min-h-0 flex-1"
    >
      <ThreadViewport>
        <ThreadEmpty placement={options.thread.greeting}>
          <p className="font-heading text-(length:--type-h4-size) leading-(--type-h4-leading) font-semibold">
            Where to next?
          </p>
          {options.thread.suggestions ? (
            <ThreadSuggestions suggestions={STARTERS} />
          ) : null}
        </ThreadEmpty>
        <ThreadMessages />
      </ThreadViewport>
      {options.composer.composer === "custom" ? (
        <AppComposer options={options.composer} send={thread.send} />
      ) : (
        <ThreadComposer />
      )}
      <ThreadPanel />
    </Thread>
  )
}
