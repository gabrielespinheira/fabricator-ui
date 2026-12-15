"use client"

import * as React from "react"
import {
  ClaudeIcon,
  GoogleGeminiIcon,
  OpenaiIcon,
} from "@fabricator-ui/icons/brands"
import {
  AtSignIcon,
  MicIcon,
  PaperclipIcon,
  PlusIcon,
  SlashIcon,
  Volume2Icon,
  WandSparklesIcon,
} from "lucide-react"
import { useMicrophone } from "voice-glow"

import { Card, CardContent } from "@/styles/base-fabricator/ui/card"
import {
  ChatInput,
  ChatInputActions,
  ChatInputAttachment,
  ChatInputAttachments,
  ChatInputButton,
  ChatInputCommands,
  ChatInputContextMeter,
  ChatInputFooter,
  ChatInputMic,
  ChatInputSubmit,
  ChatInputTextarea,
  ChatInputTools,
  useChatInputAttachments,
  type ChatInputApi,
  type ChatInputCommand,
  type ChatInputLayout,
  type ChatInputMicActivity,
  type ChatInputStatus,
} from "@/styles/base-fabricator/ui/chat-input"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/styles/base-fabricator/ui/dropdown-menu"
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldSeparator,
  FieldTitle,
} from "@/styles/base-fabricator/ui/field"
import {
  ModelPicker,
  ModelPickerEffort,
  ModelPickerEffortMeter,
  ModelPickerFooter,
  ModelPickerGroup,
  ModelPickerGroupLabel,
  ModelPickerItem,
  ModelPickerItemName,
  modelPickerContentVariants,
} from "@/styles/base-fabricator/ui/model-picker"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/styles/base-fabricator/ui/popover"
import { Switch } from "@/styles/base-fabricator/ui/switch"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/styles/base-fabricator/ui/toggle-group"

const OPTIONS = [
  {
    id: "voice",
    label: "Voice chat",
  },
  {
    id: "dictation",
    label: "Dictation",
  },
  {
    id: "readAloud",
    label: "Read aloud",
  },
  {
    id: "attachments",
    label: "Attachments",
  },
  {
    id: "modelPicker",
    label: "Model picker",
  },
  {
    id: "contextMeter",
    label: "Context meter",
  },
  {
    id: "commands",
    label: "Commands and mentions",
  },
  {
    id: "queue",
    label: "Queue while replying",
  },
  {
    id: "modEnter",
    label: "Send with ⌘↵",
  },
  {
    id: "disabled",
    label: "Disabled",
  },
] as const

type OptionId = (typeof OPTIONS)[number]["id"]
type Options = Record<OptionId, boolean>

const DEFAULT_OPTIONS: Options = {
  voice: true,
  dictation: true,
  readAloud: false,
  attachments: true,
  modelPicker: true,
  contextMeter: false,
  commands: true,
  queue: true,
  modEnter: false,
  disabled: false,
}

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
    models: [{ id: "gpt-6.1-sol", label: "GPT-6.1 Sol", short: "GPT-6.1 Sol" }],
  },
  {
    provider: "Gemini",
    icon: GoogleGeminiIcon,
    models: [
      { id: "gemini-4-argon", label: "Gemini 4 Argon", short: "Gemini 4" },
    ],
  },
]

const EFFORTS = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "xhigh", label: "Extra high" },
  { value: "max", label: "Max" },
]

const COMMANDS: ChatInputCommand[] = [
  {
    value: "summarize",
    kind: "skill",
    icon: <WandSparklesIcon />,
  },
  {
    value: "release-notes",
    kind: "skill",
    icon: <WandSparklesIcon />,
  },
]

const COMMAND_NAMES = new Set(COMMANDS.map((command) => `/${command.value}`))
const MENTIONS = ["@", "/"]
const HINTS = ["Ask for anything…", "/ for skills", "@ for files"]

function isKnownMention(mention: string) {
  return !mention.startsWith("/") || COMMAND_NAMES.has(mention)
}

// Without a microphone, a stand-in level drives the glow.
function standInLevel() {
  return 0.4 + Math.sin(performance.now() / 180) * 0.3
}

function silence() {
  return 0
}

const REPLY =
  "Here's a plan for the launch: a short teaser on Monday, the docs and changelog on Wednesday, and the announcement once the release is live."

// A stand-in for dictation where the browser can't recognize speech (none,
// no microphone or no permission): the words arrive one at a time, as a
// recognizer's interim results do.
const SPOKEN = "Draft a short note to the team about Friday's launch"

function findModel(id: string) {
  for (const group of MODELS) {
    const model = group.models.find((entry) => entry.id === id)
    if (model) return { group, model }
  }
  return null
}

// The model and its effort keep their own state, apart from the draft, so
// typing never renders the picker and a new effort never renders the list.
const PlaygroundModelPicker = React.memo(function PlaygroundModelPicker() {
  const [modelId, setModelId] = React.useState("claude-opus-5-5")
  const [effort, setEffort] = React.useState<string | null>("high")
  const [isOpen, setOpen] = React.useState(false)
  const current = findModel(modelId)
  const select = React.useCallback((id: string) => {
    setModelId(id)
    setOpen(false)
  }, [])
  if (!current) return null

  return (
    <Popover open={isOpen} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          // The name starts with what the button shows.
          <ChatInputButton
            aria-label={`${current.model.short}, ${EFFORTS.find((level) => level.value === effort)?.label ?? "Default"} effort, change model`}
          />
        }
      >
        <current.group.icon color="brand" />
        <span className="text-foreground @max-md/chat-input:hidden">
          {current.model.short}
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
          <PlaygroundModelList selectedId={modelId} onSelect={select} />
          <ModelPickerFooter>
            <ModelPickerEffort
              levels={EFFORTS}
              value={effort}
              onValueChange={setEffort}
            >
              <span className="text-sm font-medium text-foreground">
                Effort
              </span>
            </ModelPickerEffort>
          </ModelPickerFooter>
        </ModelPicker>
      </PopoverContent>
    </Popover>
  )
})

// Memoised on the selected model, with a stable onSelect: the effort's
// updates skip it, and hover and focus are CSS, so they render nothing.
const PlaygroundModelList = React.memo(function PlaygroundModelList({
  selectedId,
  onSelect,
}: {
  selectedId: string
  onSelect: (id: string) => void
}) {
  return MODELS.map((group) => (
    <ModelPickerGroup key={group.provider}>
      <ModelPickerGroupLabel>
        <group.icon color="brand" />
        {group.provider}
      </ModelPickerGroupLabel>
      {group.models.map((model) => (
        <ModelPickerItem
          key={model.id}
          selected={model.id === selectedId}
          onClick={() => onSelect(model.id)}
        >
          <ModelPickerItemName>{model.label}</ModelPickerItemName>
        </ModelPickerItem>
      ))}
    </ModelPickerGroup>
  ))
})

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

function isRecognitionConstructor(
  value: unknown
): value is new () => Recognition {
  return typeof value === "function"
}

/** The browser's speech recognition, prefixed in Chrome and Safari. */
function getRecognition() {
  if (typeof window === "undefined") return null
  const constructor =
    Reflect.get(window, "SpeechRecognition") ??
    Reflect.get(window, "webkitSpeechRecognition")
  return isRecognitionConstructor(constructor) ? constructor : null
}

/**
 * Dictation types what you say into the draft, after what's already there.
 * It uses the browser's speech recognition, or the stand-in above without it.
 */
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
      if (count >= words.length) {
        window.clearInterval(timer)
        stopRef.current = null
        setDictating(false)
      }
    }, 220)
    stopRef.current = () => window.clearInterval(timer)
  }, [])

  const start = React.useCallback(() => {
    const Recognizer = getRecognition()
    setDictating(true)
    if (Recognizer) {
      const recognition = new Recognizer()
      recognition.continuous = true
      recognition.interimResults = true
      recognition.lang = navigator.language
      recognition.onresult = (event) => {
        const text = Array.from(event.results)
          .map((result) => result[0]?.transcript ?? "")
          .join("")
        onTextRef.current(text)
      }
      // No microphone, no permission or no service: the stand-in takes over.
      let hasFailed = false
      recognition.onerror = () => {
        hasFailed = true
      }
      recognition.onend = () => {
        if (hasFailed) {
          standIn()
          return
        }
        stopRef.current = null
        setDictating(false)
      }
      recognition.start()
      stopRef.current = () => {
        recognition.onend = null
        recognition.stop()
      }
      return
    }
    standIn()
  }, [standIn])

  React.useEffect(() => () => stopRef.current?.(), [])

  return { isDictating, start, stop }
}

/** Reads a reply aloud with the browser's speech synthesis, where there is one. */
function speak(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return
  window.speechSynthesis.cancel()
  window.speechSynthesis.speak(new SpeechSynthesisUtterance(text))
}

function stopSpeaking() {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return
  window.speechSynthesis.cancel()
}

// The stand-in reply keeps its words to itself: a streaming reply renders
// this line, never the input.
const PlaygroundReply = React.memo(function PlaygroundReply({
  status,
  writeRef,
}: {
  status: ChatInputStatus
  writeRef: React.RefObject<((text: string) => void) | null>
}) {
  const [reply, setReply] = React.useState("")
  React.useImperativeHandle(writeRef, () => setReply, [])
  return (
    <p
      role="status"
      className="min-h-12 px-(--density-4) text-sm text-pretty text-muted-foreground"
    >
      {status === "submitted"
        ? "Thinking…"
        : reply || "Send a message to see a reply stream in."}
    </p>
  )
})

// The options apart from the input, memoised with stable callbacks: a
// change to the input renders none of them.
const PlaygroundOptions = React.memo(function PlaygroundOptions({
  options,
  layout,
  onOptionChange,
  onLayoutChange,
}: {
  options: Options
  layout: ChatInputLayout
  onOptionChange: (id: OptionId, checked: boolean) => void
  onLayoutChange: (layout: ChatInputLayout) => void
}) {
  return (
    <Card size="sm" className="self-start">
      <CardContent>
        <FieldGroup className="gap-(--density-12)">
          <Field orientation="horizontal">
            <FieldTitle id="chat-input-playground-layout">Layout</FieldTitle>
            <ToggleGroup
              variant="outline"
              size="sm"
              value={[layout]}
              onValueChange={([next]) => {
                if (next === "default" || next === "large") onLayoutChange(next)
              }}
              aria-labelledby="chat-input-playground-layout"
            >
              <ToggleGroupItem value="default">Pill</ToggleGroupItem>
              <ToggleGroupItem value="large">Large</ToggleGroupItem>
            </ToggleGroup>
          </Field>
          <FieldSeparator />
          {OPTIONS.map((option) => {
            const id = `chat-input-playground-${option.id}`
            return (
              <Field key={option.id} orientation="horizontal">
                <FieldLabel htmlFor={id} className="flex-1">
                  {option.label}
                </FieldLabel>
                <Switch
                  id={id}
                  checked={options[option.id]}
                  onCheckedChange={(checked) =>
                    onOptionChange(option.id, checked)
                  }
                />
              </Field>
            )
          })}
        </FieldGroup>
      </CardContent>
    </Card>
  )
})

/**
 * The + menu: attach files, or start a mention. It's optional: without it,
 * files still attach when they're pasted into the field or dropped on it.
 */
const PlaygroundAddMenu = React.memo(function PlaygroundAddMenu({
  hasMentions,
  onAttachFiles,
  onInsert,
  fieldRef,
}: {
  hasMentions: boolean
  onAttachFiles: () => void
  onInsert: (sigil: string) => void
  fieldRef: React.RefObject<HTMLTextAreaElement | null>
}) {
  const isInserting = React.useRef(false)
  const insert = (sigil: string) => {
    isInserting.current = true
    onInsert(sigil)
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<ChatInputButton aria-label="Add to message" />}
      >
        <PlusIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side="top"
        align="start"
        className="w-56 bg-surface-5 shadow-surface-5"
        finalFocus={() => {
          if (!isInserting.current) return true
          isInserting.current = false
          return fieldRef.current
        }}
      >
        <DropdownMenuGroup>
          <DropdownMenuItem onClick={onAttachFiles}>
            <PaperclipIcon />
            Attach files
          </DropdownMenuItem>
          {hasMentions && (
            <>
              <DropdownMenuItem onClick={() => insert("@")}>
                <AtSignIcon />
                Mention a file
                <DropdownMenuShortcut>@</DropdownMenuShortcut>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => insert("/")}>
                <SlashIcon />
                Run a skill
                <DropdownMenuShortcut>/</DropdownMenuShortcut>
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
})

export function ChatInputPlayground() {
  const [options, setOptions] = React.useState(DEFAULT_OPTIONS)
  const [layout, setLayout] = React.useState<ChatInputLayout>("default")
  const [status, setStatus] = React.useState<ChatInputStatus>("ready")
  const [isVoiceActive, setVoiceActive] = React.useState(false)
  const [activity, setActivity] =
    React.useState<ChatInputMicActivity>("listening")
  const [isReadingAloud, setReadingAloud] = React.useState(true)
  const mic = useMicrophone()
  const files = useChatInputAttachments()
  // The draft stays inside Chat Input, so typing renders only the field and
  // what reads the draft; the + menu and dictation reach it through apiRef.
  const api = React.useRef<ChatInputApi>(null)
  const pickerRef = React.useRef<HTMLInputElement>(null)
  const fieldRef = React.useRef<HTMLTextAreaElement>(null)
  const writeReply = React.useRef<((text: string) => void) | null>(null)
  const timers = React.useRef<number[]>([])
  // What was in the draft when dictation started, so what you say follows it.
  const draftBefore = React.useRef("")
  const dictation = useDictation((text) => {
    const before = draftBefore.current
    api.current?.setValue(before && text ? `${before} ${text}` : before || text)
  })

  const clearTimers = React.useCallback(() => {
    for (const timer of timers.current) window.clearInterval(timer)
    timers.current = []
  }, [])

  React.useEffect(
    () => () => {
      clearTimers()
      stopSpeaking()
    },
    [clearTimers]
  )

  const { stop: stopMic } = mic
  const { stop: stopDictation } = dictation
  const { clear: clearFiles } = files
  const setOption = React.useCallback(
    (id: OptionId, checked: boolean) => {
      setOptions((previous) => ({ ...previous, [id]: checked }))
      if (id === "voice" && !checked) {
        setVoiceActive(false)
        stopMic()
      }
      if (id === "dictation" && !checked) stopDictation()
      if (id === "readAloud" && !checked) stopSpeaking()
      if (id === "attachments" && !checked) clearFiles()
    },
    [stopMic, stopDictation, clearFiles]
  )

  // A stand-in reply: thinking, then the words stream in, and send turns into
  // stop until it's done. With read aloud on, the reply is read once it lands.
  const respond = () => {
    clearTimers()
    stopSpeaking()
    writeReply.current?.("")
    setStatus("submitted")
    const words = REPLY.split(" ")
    let count = 0
    const start = window.setTimeout(() => {
      setStatus("streaming")
      const timer = window.setInterval(() => {
        count += 1
        writeReply.current?.(words.slice(0, count).join(" "))
        if (count < words.length) return
        window.clearInterval(timer)
        setStatus("ready")
        if (options.readAloud && isReadingAloud) speak(REPLY)
      }, 120)
      timers.current.push(timer)
    }, 700)
    timers.current.push(start)
  }

  // + starts a mention: the sigil goes at the end of the draft and focus
  // returns to the field, so the menu for it opens right away.
  const insert = React.useCallback((sigil: string) => {
    const value = api.current?.getValue() ?? ""
    const next =
      value === "" || /\s$/.test(value)
        ? `${value}${sigil}`
        : `${value} ${sigil}`
    api.current?.setValue(next, next.length)
  }, [])
  const pickFiles = React.useCallback(() => pickerRef.current?.click(), [])

  return (
    <div className="@container/playground w-full">
      <div className="grid w-full gap-(--density-24) @3xl/playground:grid-cols-[minmax(0,1fr)_16rem]">
        <div className="flex min-h-48 min-w-0 flex-col justify-end gap-(--density-16) @3xl/playground:min-h-72">
          <PlaygroundReply status={status} writeRef={writeReply} />
          <ChatInput
            apiRef={api}
            layout={layout}
            status={status}
            queue={options.queue}
            submitOn={options.modEnter ? "mod-enter" : "enter"}
            disabled={options.disabled}
            // Attachments off: no +, and pasted or dropped files don't attach.
            onAttach={options.attachments ? files.attach : undefined}
            hasContent={files.hasContent}
            isUploading={files.isUploading}
            onSubmit={() => {
              dictation.stop()
              files.clear()
              respond()
            }}
            onStop={() => {
              clearTimers()
              setStatus("ready")
            }}
            isVoiceActive={isVoiceActive}
            onVoiceActiveChange={
              options.voice
                ? (active) => {
                    setVoiceActive(active)
                    setActivity("listening")
                    // Asked from the press, so the browser lets audio start.
                    if (active) void mic.start()
                    else mic.stop()
                  }
                : undefined
            }
            voiceStream={activity === "muted" ? null : mic.stream}
            voiceLevel={activity === "muted" ? silence : standInLevel}
          >
            {options.attachments && (
              <ChatInputAttachments>
                {files.attachments.map((entry) => (
                  <ChatInputAttachment
                    key={entry.id}
                    name={entry.name}
                    src={entry.src}
                    type={entry.type}
                    size={entry.size}
                    isUploading={entry.isUploading}
                    onRemove={() => files.remove(entry.id)}
                  />
                ))}
              </ChatInputAttachments>
            )}
            <ChatInputTextarea
              ref={fieldRef}
              placeholder={
                dictation.isDictating
                  ? "Listening…"
                  : isVoiceActive
                    ? "Speak, or type a message…"
                    : options.commands
                      ? HINTS
                      : "Ask for anything…"
              }
              mentions={options.commands ? MENTIONS : undefined}
              isKnownMention={isKnownMention}
            />
            {options.commands && <ChatInputCommands commands={COMMANDS} />}
            <ChatInputFooter>
              {(options.attachments || options.readAloud) && (
                <ChatInputTools>
                  {options.attachments && (
                    <PlaygroundAddMenu
                      hasMentions={options.commands}
                      onAttachFiles={pickFiles}
                      onInsert={insert}
                      fieldRef={fieldRef}
                    />
                  )}
                  {options.readAloud && (
                    <ChatInputButton
                      aria-label="Read replies aloud"
                      aria-pressed={isReadingAloud}
                      title="Read replies aloud"
                      onClick={() => {
                        if (isReadingAloud) stopSpeaking()
                        setReadingAloud(!isReadingAloud)
                      }}
                    >
                      <Volume2Icon />
                    </ChatInputButton>
                  )}
                </ChatInputTools>
              )}
              <ChatInputActions>
                {options.contextMeter && (
                  <ChatInputContextMeter value={0.42} label="84K" />
                )}
                {options.modelPicker && <PlaygroundModelPicker />}
                {options.dictation && !isVoiceActive && (
                  <ChatInputButton
                    aria-label={
                      dictation.isDictating ? "Stop dictation" : "Dictate"
                    }
                    aria-pressed={dictation.isDictating}
                    title={dictation.isDictating ? "Stop dictation" : "Dictate"}
                    onClick={() => {
                      if (dictation.isDictating) {
                        dictation.stop()
                        return
                      }
                      draftBefore.current = (
                        api.current?.getValue() ?? ""
                      ).trimEnd()
                      dictation.start()
                      fieldRef.current?.focus()
                    }}
                  >
                    <MicIcon />
                  </ChatInputButton>
                )}
                <ChatInputMic
                  activity={activity}
                  onClick={() =>
                    setActivity(activity === "muted" ? "listening" : "muted")
                  }
                />
                <ChatInputSubmit />
              </ChatInputActions>
            </ChatInputFooter>
          </ChatInput>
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
        </div>
        <PlaygroundOptions
          options={options}
          layout={layout}
          onOptionChange={setOption}
          onLayoutChange={setLayout}
        />
      </div>
    </div>
  )
}
