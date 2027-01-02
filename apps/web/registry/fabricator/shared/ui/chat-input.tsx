"use client"

import * as React from "react"
import { cn } from "cn"
import { createPortal } from "react-dom"
import { type VoiceBeamColorVariant } from "voice-glow"

import {
  getAttachmentKind,
  isAttachmentThumbnail,
} from "@/registry/bases/__base__/lib/attachment-model"
import {
  applyChatInputChoice,
  type ChatInputCommandArgument,
  type ChatInputCommandChoice,
  getChatInputArgumentHint,
  getChatInputMissingArgument,
  groupChatInputCommands,
  mergeChatInputCommands,
  parseChatInputCommandDraft,
  splitChatInputMatch,
} from "@/registry/bases/__base__/lib/chat-input-commands-model"
import {
  type ChatInputMention,
  type ChatInputPart,
  findChatInputMentionAt,
  getChatInputFolder,
  getChatInputPartsText,
  parseChatInputParts,
  removeChatInputMentionCut,
  serializeChatInputParts,
  snapChatInputCaret,
  splitChatInputParts,
} from "@/registry/bases/__base__/lib/chat-input-mentions-model"
import {
  applyChatInputPick,
  type ChatInputAttachedEntry,
  type ChatInputLayout,
  type ChatInputMicActivity,
  type ChatInputSendAction,
  type ChatInputStatus,
  type ChatInputSubmitKey,
  type ChatInputTrigger,
  filterChatInputCommands,
  findChatInputTrigger,
  formatChatInputDuration,
  formatTokenCount,
  getChatInputAttachmentsLayout,
  getChatInputContextLevel,
  getChatInputContextMeterLabel,
  getChatInputKeyAction,
  getChatInputMicLabel,
  getChatInputOptionKeyIndex,
  getChatInputSendAction,
  getChatInputSendLabel,
  getChatInputTrayStack,
  getChatInputVoiceLevel,
  getChatInputVoiceTheme,
  isChatInputBusy,
  isChatInputMicLive,
  isChatInputReady,
  isChatInputSendDisabled,
  isChatInputSendLit,
  nextChatInputStacked,
  PLACEHOLDER_FADE_MS,
  PLACEHOLDER_MS,
  reduceChatInputAttachments,
  smoothChatInputVoiceLevel,
  splitChatInputMentions,
} from "@/registry/bases/__base__/lib/chat-input-model"
import {
  defer,
  useDeferred,
  usePreload,
} from "@/registry/bases/__base__/lib/deferred"
import { isImeComposing } from "@/registry/bases/__base__/lib/keyboard-model"
import { isMotionStill } from "@/registry/bases/__base__/lib/motion-policy"
import {
  getPortalNode,
  isInDark,
  usePortalContainer,
} from "@/registry/bases/__base__/lib/portal-scope"
import {
  Attachment,
  AttachmentPreview,
  AttachmentRemove,
} from "@/registry/bases/__base__/ui/attachment"
import {
  type Button,
  buttonVariants,
} from "@/registry/bases/__base__/ui/button"
import { useDensity } from "@/registry/bases/__base__/ui/density"
import { Spinner } from "@/registry/bases/__base__/ui/spinner"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// The message box of a chat: a raised pill whose field stacks above its
// controls once the draft wraps (or a large card with the controls under the
// field), whose height eases to what it holds, and one send slot that offers voice chat while the
// draft is empty, sends once there is something to send, and stops a reply
// while one streams. Enter sends, Shift+Enter adds a line, Escape stops.

/** A file riding along with the next message: `file` is the dropped, pasted or picked `File`. */
type ChatInputAttached = ChatInputAttachedEntry<File>

let lineMeasurer: CanvasRenderingContext2D | null | undefined

/** How wide `text` sets on one line in the field's font. */
function measureLineWidth(field: HTMLElement, text: string) {
  lineMeasurer ??= document.createElement("canvas").getContext("2d")
  if (!lineMeasurer) return 0
  const style = getComputedStyle(field)
  // The computed `font` shorthand is empty when a longhand can't be written
  // in it (font-feature-settings, variations), so it's built from the parts.
  lineMeasurer.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
  lineMeasurer.letterSpacing = style.letterSpacing
  return lineMeasurer.measureText(text).width
}

/**
 * The width a field's text can take (inside its padding and any scrollbar) and
 * its height with one line of text, from one read of its computed style.
 */
function measureField(field: HTMLElement) {
  const style = getComputedStyle(field)
  const lineHeight =
    Number.parseFloat(style.lineHeight) ||
    Number.parseFloat(style.fontSize) * 1.5
  return {
    textRoom:
      field.clientWidth -
      Number.parseFloat(style.paddingLeft) -
      Number.parseFloat(style.paddingRight),
    oneLineHeight:
      lineHeight +
      Number.parseFloat(style.paddingTop) +
      Number.parseFloat(style.paddingBottom),
  }
}

// A caret has no range, so it can never be a chip's: every caret shares this
// one selection, and moving it re-renders nothing.
const CARET_SELECTION = { start: 0, end: 0 }

// The glow is two thirds of a composer's code, and most drafts are typed.
const voiceGlow = defer(() => import("voice-glow"))

/**
 * A getter for the live level of a microphone stream, analysed on the page's
 * shared audio context (voice-glow's): RMS each frame, through the same gate,
 * gain and envelope as the glow.
 */
function useStreamLevel(stream: MediaStream | null | undefined) {
  const [read, setRead] = React.useState<(() => number) | undefined>()
  const glow = useDeferred(voiceGlow, Boolean(stream))

  React.useEffect(() => {
    const context = stream ? glow?.getAudioContext() : null
    if (!stream || !context || stream.getAudioTracks().length === 0) {
      setRead(undefined)
      return
    }
    const source = context.createMediaStreamSource(stream)
    const analyser = context.createAnalyser()
    analyser.fftSize = 1024
    source.connect(analyser)
    const samples = new Float32Array(analyser.fftSize)
    let level = 0
    let last = performance.now()
    setRead(() => () => {
      analyser.getFloatTimeDomainData(samples)
      let sum = 0
      for (const sample of samples) sum += sample * sample
      const now = performance.now()
      level = smoothChatInputVoiceLevel(
        level,
        getChatInputVoiceLevel(Math.sqrt(sum / samples.length)),
        (now - last) / 1000
      )
      last = now
      return level
    })
    return () => {
      source.disconnect()
      analyser.disconnect()
    }
  }, [glow, stream])

  return read
}

/** Whether an element is drawn dark, following changes to <html>. */
function useIsDark(element: HTMLElement | null) {
  const [isDark, setDark] = React.useState(false)

  React.useEffect(() => {
    if (!element) return
    const update = () => setDark(isInDark(element))
    update()
    const observer = new MutationObserver(update)
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    })
    return () => observer.disconnect()
  }, [element])

  return isDark
}

/**
 * The empty field's hint: a list of phrases takes turns, each fading out
 * before the next comes in. One phrase, a draft, or a preference for reduced
 * motion holds it still.
 */
function useRotatingPlaceholder(phrases: readonly string[], isActive: boolean) {
  const [index, setIndex] = React.useState(0)
  const [isFading, setFading] = React.useState(false)
  const isTurning = isActive && phrases.length > 1

  React.useEffect(() => {
    if (!isTurning) return
    if (isMotionStill(document.documentElement)) return
    let swap: ReturnType<typeof setTimeout> | undefined
    const turn = setInterval(() => {
      setFading(true)
      swap = setTimeout(() => {
        setIndex((current) => current + 1)
        setFading(false)
      }, PLACEHOLDER_FADE_MS)
    }, PLACEHOLDER_MS)
    return () => {
      clearInterval(turn)
      clearTimeout(swap)
      setFading(false)
    }
  }, [isTurning])

  return { text: phrases[index % phrases.length] ?? "", isFading }
}

/**
 * `useRotatingPlaceholder` for the field itself: the phrase and the fade are
 * written to the textarea's attributes, so a turn renders nothing.
 */
function useRotatingPlaceholderAttribute(
  fieldRef: React.RefObject<HTMLTextAreaElement | null>,
  phrases: readonly string[],
  isActive: boolean
) {
  const key = phrases.join("\n")
  const phrasesRef = React.useRef(phrases)
  React.useLayoutEffect(() => {
    phrasesRef.current = phrases
  })
  const isTurning = isActive && phrases.length > 1

  React.useEffect(() => {
    const field = fieldRef.current
    if (!isTurning || !field) return
    if (isMotionStill(document.documentElement)) return
    // Back from a draft, the turns go on from the phrase showing.
    let index = Math.max(0, phrasesRef.current.indexOf(field.placeholder))
    let swap: ReturnType<typeof setTimeout> | undefined
    const turn = setInterval(() => {
      field.setAttribute("data-placeholder-fading", "")
      swap = setTimeout(() => {
        index += 1
        const list = phrasesRef.current
        field.placeholder = list[index % list.length] ?? ""
        field.removeAttribute("data-placeholder-fading")
      }, PLACEHOLDER_FADE_MS)
    }, PLACEHOLDER_MS)
    return () => {
      clearInterval(turn)
      clearTimeout(swap)
      field.removeAttribute("data-placeholder-fading")
    }
  }, [isTurning, key, fieldRef])
}

/**
 * Writes the live voice level (0 to 1) to `--chat-input-voice-level` on an
 * element every frame, outside React, while `isLive`.
 */
function useVoiceLevelVariable(
  level: (() => number) | undefined,
  isLive: boolean
) {
  const ref = React.useRef<HTMLElement | null>(null)
  const levelRef = React.useRef(level)
  React.useEffect(() => {
    levelRef.current = level
  }, [level])
  React.useEffect(() => {
    const element = ref.current
    if (!isLive || !element) return
    let frame = requestAnimationFrame(function draw() {
      const value = Math.min(1, Math.max(0, levelRef.current?.() ?? 0))
      element.style.setProperty("--chat-input-voice-level", value.toFixed(3))
      frame = requestAnimationFrame(draw)
    })
    return () => {
      cancelAnimationFrame(frame)
      element.style.removeProperty("--chat-input-voice-level")
    }
  }, [isLive])
  return ref
}

function useControllable<T>(
  controlled: T | undefined,
  defaultValue: T,
  onChange?: (value: T) => void
) {
  const [uncontrolled, setUncontrolled] = React.useState(defaultValue)
  const isControlled = controlled !== undefined
  const value = isControlled ? controlled : uncontrolled
  const setValue = React.useCallback(
    (next: T) => {
      if (!isControlled) setUncontrolled(next)
      onChange?.(next)
    },
    [isControlled, onChange]
  )
  return [value, setValue] as const
}

type ChatInputContextValue = {
  value: string
  setValue: (value: string) => void
  status: ChatInputStatus
  layout: ChatInputLayout
  submitOn: ChatInputSubmitKey
  disabled: boolean
  isBusy: boolean
  isReady: boolean
  /** The message is on its way to being accepted, with `clearOn="accept"`. */
  isSending: boolean
  canStop: boolean
  sendAction: ChatInputSendAction
  isStacked: boolean
  setStacked: (stacked: boolean) => void
  isVoiceActive: boolean
  setVoiceActive: (active: boolean) => void
  voiceLevel: (() => number) | undefined
  attach: ((files: File[]) => void) | undefined
  recall: (() => void) | undefined
  setTextarea: (textarea: HTMLTextAreaElement | null) => void
  card: HTMLFormElement | null
  caret: number
  setCaret: (caret: number) => void
  isFocused: boolean
  setFocused: (focused: boolean) => void
  /** Replaces the draft and puts the caret at `caret`, keeping focus in the field. */
  replaceValue: (value: string, caret: number) => void
  pendingCaret: number | null
  clearPendingCaret: () => void
  combobox: ChatInputCombobox | null
  setCombobox: React.Dispatch<React.SetStateAction<ChatInputCombobox | null>>
  /** A suggestion menu's keys, run before the field's own. */
  registerMenuKeys: (
    id: string,
    handler: (event: React.KeyboardEvent<HTMLTextAreaElement>) => boolean
  ) => () => void
  handleMenuKey: (event: React.KeyboardEvent<HTMLTextAreaElement>) => boolean
  submit: () => void
  stop: () => void
  /** A picked command's arguments still to type, drawn after the draft. */
  commandHint: ChatInputCommandHint | null
  setCommandHint: (hint: ChatInputCommandHint | null) => void
  /** Mentions picked from a menu: their labels in the draft are chips and parts. */
  pickedMentions: readonly ChatInputPickedMention[]
  addMention: (picked: ChatInputPickedMention) => void
}

/** A mention picked from a menu, with the icon its chip shows. */
type ChatInputPickedMention = {
  mention: ChatInputMention
  icon?: React.ReactNode
}

/** What the field shows after a command that takes arguments. */
type ChatInputCommandHint = {
  parts: readonly { label: string; isCurrent: boolean }[]
  /** Why send waits, such as "Type the branch for /deploy". */
  blockedReason: string | null
}

/** The open suggestion menu, for the field's combobox attributes. */
type ChatInputCombobox = { listId: string; activeId: string | undefined }

const ChatInputContext = React.createContext<ChatInputContextValue | null>(null)

// The parts read the root through three narrower contexts, so a keystroke
// renders only what reads the draft: the draft and its caret; the state that
// changes now and then (the status, the layout, what send does); and the
// callbacks, which never change.
type ChatInputDraftValue = Pick<
  ChatInputContextValue,
  | "value"
  | "caret"
  | "isFocused"
  | "pendingCaret"
  | "combobox"
  | "pickedMentions"
>

type ChatInputStateValue = Pick<
  ChatInputContextValue,
  | "status"
  | "layout"
  | "submitOn"
  | "disabled"
  | "isBusy"
  | "isReady"
  | "isSending"
  | "canStop"
  | "sendAction"
  | "isStacked"
  | "isVoiceActive"
  | "card"
  | "commandHint"
> & {
  canAttach: boolean
  canRecall: boolean
}

type ChatInputActionsValue = Pick<
  ChatInputContextValue,
  | "setValue"
  | "setStacked"
  | "setVoiceActive"
  | "setTextarea"
  | "setCaret"
  | "setFocused"
  | "replaceValue"
  | "clearPendingCaret"
  | "setCombobox"
  | "registerMenuKeys"
  | "handleMenuKey"
  | "submit"
  | "stop"
  | "setCommandHint"
  | "addMention"
> & {
  attach: (files: File[]) => void
  recall: () => void
  /** The live voice level, 0 to 1, or 0 without one. */
  readVoiceLevel: () => number
}

const ChatInputDraftContext = React.createContext<ChatInputDraftValue | null>(
  null
)
const ChatInputStateContext = React.createContext<ChatInputStateValue | null>(
  null
)
const ChatInputActionsContext =
  React.createContext<ChatInputActionsValue | null>(null)

/** Reaches a ChatInput's draft from outside it, without rendering on each keystroke. */
type ChatInputApi = {
  /** The draft as it is now. */
  getValue: () => string
  /** Replaces the draft; with `caret`, puts the caret there and focuses the field. */
  setValue: (value: string, caret?: number) => void
  /** Puts the caret in the field. */
  focus: () => void
  /**
   * Makes a label in the draft a chip, as picking it from a menu does. Put
   * the label in the draft with `setValue`.
   */
  addMention: (mention: ChatInputMention, icon?: React.ReactNode) => void
  /** The draft as text and mentions. `serializeChatInputParts` stores it. */
  getParts: () => ChatInputPart[]
  /** Replaces the draft and its mentions, such as a stored one. */
  setParts: (parts: readonly ChatInputPart[], caret?: number) => void
}

class ChatInputContextError extends Error {
  constructor(part: string) {
    super(`<${part}> must be inside <ChatInput>.`)
    this.name = "ChatInputContextError"
  }
}

function useChatInput(part = "useChatInput") {
  const context = React.useContext(ChatInputContext)
  if (!context) throw new ChatInputContextError(part)
  return context
}

/**
 * The status, layout and send state without the draft, for parts of your own
 * that shouldn't render on every keystroke (`useChatInput()` returns it all).
 */
function useChatInputState() {
  return usePart(ChatInputStateContext, "useChatInputState")
}

function usePart<T>(context: React.Context<T | null>, part: string) {
  const value = React.useContext(context)
  if (!value) throw new ChatInputContextError(part)
  return value
}

/** A callback whose identity never changes and that always runs the latest `callback`. */
function useStableCallback<Args extends unknown[], Result>(
  callback: (...args: Args) => Result
) {
  const ref = React.useRef(callback)
  React.useLayoutEffect(() => {
    ref.current = callback
  })
  return React.useCallback((...args: Args) => ref.current(...args), [])
}

/** The height of what the card holds, for the card to ease to. */
function useContentHeight(content: React.RefObject<HTMLElement | null>) {
  const [height, setHeight] = React.useState<number>()
  React.useLayoutEffect(() => {
    const element = content.current
    if (!element || typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(() => setHeight(element.offsetHeight))
    observer.observe(element)
    return () => observer.disconnect()
  }, [content])
  return height
}

function hasFiles(dataTransfer: DataTransfer) {
  return Array.from(dataTransfer.types).includes("Files")
}

type ChatInputProps = Omit<
  React.ComponentProps<"form">,
  "onSubmit" | "defaultValue"
> & {
  /** The draft. Controlled. */
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  /**
   * Sends the draft, given as text and as parts with its mentions. The input
   * clears through `onValueChange("")`.
   */
  onSubmit?: (value: string, parts: ChatInputPart[]) => unknown
  /**
   * With `accept`, the draft stays and send spins until the promise
   * `onSubmit` returns settles; if it rejects, nothing typed is lost. The
   * promise means the message was accepted, not answered.
   */
  clearOn?: "submit" | "accept"
  /** Stops the reply. Without it, send only spins while a reply is on its way. */
  onStop?: () => void
  /** The reply's progress. Pass `useChat`'s `status` as it is. */
  status?: ChatInputStatus
  /** The default is a one-line pill that stacks above its controls once the draft wraps; `large` is a card with the controls under the field. */
  layout?: ChatInputLayout
  /** `mod-enter` sends with Cmd or Ctrl+Enter only, for long-form drafts. */
  submitOn?: ChatInputSubmitKey
  /** Something besides the text to send, such as attachments: an empty draft can be sent. */
  hasContent?: boolean
  /** While a reply is on its way, typed text still sends, as a message queued after it. */
  queue?: boolean
  /** An attachment is still uploading: send waits. */
  isUploading?: boolean
  /** Takes dropped and pasted files. With it, the card shows "Drop to attach" while files are dragged over it. */
  onAttach?: (files: File[]) => void
  /** ↑ in an empty field: take the last queued message back to edit. */
  onRecall?: () => void
  /** Voice chat is on. Controlled. */
  isVoiceActive?: boolean
  defaultVoiceActive?: boolean
  /** With it, an empty input offers voice chat in send's place. */
  onVoiceActiveChange?: (active: boolean) => void
  /** The live voice level, 0 to 1, read every frame: the glow and the microphone follow it. */
  voiceLevel?: () => number
  /** The microphone's stream: the glow analyses it itself (and wins over `voiceLevel`). */
  voiceStream?: MediaStream | null
  /** The glow's palette. Default `colorful`. */
  voiceColor?: VoiceBeamColorVariant
  /** The glow's light or dark tuning. Default: dark inside `.dark`, else light. */
  voiceTheme?: "dark" | "light"
  disabled?: boolean
  /** Reads and replaces the draft from outside, so a page can leave the draft uncontrolled and still insert into it. */
  apiRef?: React.Ref<ChatInputApi>
}

function ChatInput({
  className,
  children,
  value: valueProp,
  defaultValue = "",
  onValueChange,
  onSubmit,
  clearOn = "submit",
  onStop,
  status = "ready",
  layout = "default",
  submitOn = "enter",
  hasContent = false,
  queue = false,
  isUploading = false,
  onAttach,
  onRecall,
  isVoiceActive: isVoiceActiveProp,
  defaultVoiceActive = false,
  onVoiceActiveChange,
  voiceLevel,
  voiceStream,
  voiceColor = "colorful",
  voiceTheme,
  disabled = false,
  apiRef,
  style,
  onPointerDown,
  ref,
  ...props
}: ChatInputProps) {
  const [value, setLatestValue] = useControllable(
    valueProp,
    defaultValue,
    onValueChange
  )
  const [isVoiceActive, setLatestVoiceActive] = useControllable(
    isVoiceActiveProp,
    defaultVoiceActive,
    onVoiceActiveChange
  )
  // Stable, so an inline onValueChange or onVoiceActiveChange never renders
  // the parts.
  const setValue = useStableCallback(setLatestValue)
  const setVoiceActive = useStableCallback(setLatestVoiceActive)
  const valueRef = React.useRef(value)
  React.useLayoutEffect(() => {
    valueRef.current = value
  })
  const [isStacked, setStacked] = React.useState(false)
  const [isDropping, setDropping] = React.useState(false)
  const [textarea, setTextarea] = React.useState<HTMLTextAreaElement | null>(
    null
  )
  const [card, setCard] = React.useState<HTMLFormElement | null>(null)
  const [caret, setCaretState] = React.useState(0)
  // The field reports its caret from several places (change, select, focus,
  // a draft set from outside): one already known schedules no render.
  const knownCaret = React.useRef(0)
  const setCaret = React.useCallback((next: number) => {
    if (knownCaret.current === next) return
    knownCaret.current = next
    setCaretState(next)
  }, [])
  const [isFocused, setFocused] = React.useState(false)
  const [pendingCaret, setPendingCaret] = React.useState<number | null>(null)
  const [combobox, setCombobox] = React.useState<ChatInputCombobox | null>(null)
  const [commandHint, setCommandHint] =
    React.useState<ChatInputCommandHint | null>(null)
  const [pickedMentions, setPickedMentions] = React.useState<
    readonly ChatInputPickedMention[]
  >([])
  const addMention = React.useCallback((picked: ChatInputPickedMention) => {
    setPickedMentions((current) => [
      ...current.filter(
        (entry) => entry.mention.label !== picked.mention.label
      ),
      picked,
    ])
  }, [])
  const menuHandlers = React.useRef(
    new Map<
      string,
      (event: React.KeyboardEvent<HTMLTextAreaElement>) => boolean
    >()
  )
  const contentRef = React.useRef<HTMLDivElement>(null)
  const height = useContentHeight(contentRef)
  const isDark = useIsDark(card)
  const glow = useDeferred(voiceGlow, isVoiceActive)
  const streamLevel = useStreamLevel(isVoiceActive ? voiceStream : null)
  // With a stream, the mic icon follows its real level; else the one passed.
  const level = voiceStream ? streamLevel : voiceLevel

  const registerMenuKeys = React.useCallback(
    (
      id: string,
      handler: (event: React.KeyboardEvent<HTMLTextAreaElement>) => boolean
    ) => {
      const handlers = menuHandlers.current
      handlers.set(id, handler)
      return () => {
        handlers.delete(id)
      }
    },
    []
  )
  const handleMenuKey = React.useCallback(
    (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
      for (const handler of menuHandlers.current.values())
        if (handler(event)) return true
      return false
    },
    []
  )
  const replaceValue = React.useCallback(
    (next: string, nextCaret: number) => {
      setValue(next)
      setCaret(nextCaret)
      setPendingCaret(nextCaret)
    },
    [setValue, setCaret]
  )
  const clearPendingCaret = React.useCallback(() => setPendingCaret(null), [])
  const setRefs = React.useCallback(
    (node: HTMLFormElement | null) => {
      setCard(node)
      if (typeof ref === "function") ref(node)
      else if (ref) ref.current = node
    },
    [ref]
  )

  const [isSending, setSending] = React.useState(false)
  const isBusy = isChatInputBusy(status)
  // A command missing a required argument holds send until it's typed.
  const isReady =
    !isSending &&
    !commandHint?.blockedReason &&
    isChatInputReady({
      value,
      status,
      disabled,
      hasContent,
      queue,
      isUploading,
    })
  const canStop = isBusy && onStop !== undefined && !disabled
  const sendAction = isSending
    ? "busy"
    : getChatInputSendAction({
        hasMessage: hasContent || value.trim() !== "",
        isUploading,
        isBusy,
        canStop,
        queue,
        hasVoice: onVoiceActiveChange !== undefined,
        isVoiceActive,
      })

  // Stable: they read the draft when they run, not when they were made.
  const getParts = useStableCallback(() =>
    splitChatInputParts(
      valueRef.current,
      pickedMentions.map((picked) => picked.mention)
    )
  )
  const clearDraft = useStableCallback(() => {
    setValue("")
    setPickedMentions([])
  })
  const submit = useStableCallback(() => {
    if (!isReady) return
    const accepted = onSubmit?.(value, getParts())
    if (clearOn === "submit" || !(accepted instanceof Promise)) {
      clearDraft()
      return
    }
    setSending(true)
    accepted
      // A rejection keeps the draft; saying why is the app's.
      .then(clearDraft, () => {})
      .finally(() => setSending(false))
  })
  const stop = useStableCallback(() => {
    if (canStop) onStop?.()
  })
  const attach = useStableCallback((files: File[]) => onAttach?.(files))
  const recall = useStableCallback(() => onRecall?.())
  const readVoiceLevel = useStableCallback(() => level?.() ?? 0)

  React.useImperativeHandle(
    apiRef,
    () => ({
      getValue: () => valueRef.current,
      setValue: (next, nextCaret) => {
        valueRef.current = next
        if (nextCaret === undefined) setValue(next)
        else replaceValue(next, nextCaret)
      },
      focus: () => textarea?.focus(),
      addMention: (mention, icon) => addMention({ mention, icon }),
      getParts,
      setParts: (parts, nextCaret) => {
        const text = getChatInputPartsText(parts)
        valueRef.current = text
        setPickedMentions(
          parts.flatMap((part) =>
            part.type === "mention"
              ? [
                  {
                    mention: {
                      label: part.label,
                      kind: part.kind,
                      id: part.id,
                    },
                  },
                ]
              : []
          )
        )
        if (nextCaret === undefined) setValue(text)
        else replaceValue(text, nextCaret)
      },
    }),
    [addMention, getParts, setValue, replaceValue, textarea]
  )

  const isStackedNow = layout === "default" && isStacked
  const draft = React.useMemo<ChatInputDraftValue>(
    () => ({
      value,
      caret,
      isFocused,
      pendingCaret,
      combobox,
      pickedMentions,
    }),
    [value, caret, isFocused, pendingCaret, combobox, pickedMentions]
  )
  const canAttach = onAttach !== undefined
  const canRecall = onRecall !== undefined
  const state = React.useMemo<ChatInputStateValue>(
    () => ({
      status,
      layout,
      submitOn,
      disabled,
      isBusy,
      isReady,
      isSending,
      canStop,
      sendAction,
      isStacked: isStackedNow,
      isVoiceActive,
      card,
      commandHint,
      canAttach,
      canRecall,
    }),
    [
      status,
      layout,
      submitOn,
      disabled,
      isBusy,
      isReady,
      isSending,
      canStop,
      sendAction,
      isStackedNow,
      isVoiceActive,
      card,
      commandHint,
      canAttach,
      canRecall,
    ]
  )
  const actions = React.useMemo<ChatInputActionsValue>(
    () => ({
      setValue,
      setStacked,
      setVoiceActive,
      setTextarea,
      setCaret,
      setFocused,
      replaceValue,
      clearPendingCaret,
      setCombobox,
      registerMenuKeys,
      handleMenuKey,
      submit,
      stop,
      setCommandHint,
      addMention,
      attach,
      recall,
      readVoiceLevel,
    }),
    [
      setValue,
      setVoiceActive,
      setCaret,
      replaceValue,
      clearPendingCaret,
      registerMenuKeys,
      handleMenuKey,
      submit,
      stop,
      addMention,
      attach,
      recall,
      readVoiceLevel,
    ]
  )
  // Everything at once, for `useChatInput()` in parts of your own.
  const context = React.useMemo<ChatInputContextValue>(
    () => ({
      ...draft,
      ...state,
      ...actions,
      voiceLevel: level,
      attach: canAttach ? actions.attach : undefined,
      recall: canRecall ? actions.recall : undefined,
    }),
    [draft, state, actions, level, canAttach, canRecall]
  )

  return (
    <ChatInputContext.Provider value={context}>
      <ChatInputActionsContext.Provider value={actions}>
        <ChatInputStateContext.Provider value={state}>
          <ChatInputDraftContext.Provider value={draft}>
            <form
              ref={setRefs}
              data-slot="chat-input"
              data-layout={layout}
              data-status={status}
              data-stacked={layout === "default" && isStacked ? "" : undefined}
              data-voice={isVoiceActive ? "" : undefined}
              data-dropping={isDropping ? "" : undefined}
              data-disabled={disabled ? "" : undefined}
              aria-busy={isSending || undefined}
              style={height === undefined ? style : { height, ...style }}
              className={cn(
                "cn-chat-input group/chat-input @container/chat-input relative isolate flex cursor-text flex-col justify-end overflow-clip",
                className
              )}
              onSubmit={(event) => {
                event.preventDefault()
                submit()
              }}
              // A press on the card's bare surface puts the caret in the field.
              onPointerDown={(event) => {
                onPointerDown?.(event)
                const target = event.target
                if (
                  event.defaultPrevented ||
                  !(target instanceof HTMLElement) ||
                  target.closest(
                    "button, a, input, textarea, select, img, [role], [tabindex]"
                  )
                )
                  return
                event.preventDefault()
                textarea?.focus()
              }}
              onDragOver={(event) => {
                if (!onAttach || disabled || !hasFiles(event.dataTransfer))
                  return
                event.preventDefault()
                setDropping(true)
              }}
              onDragLeave={(event) => {
                if (event.currentTarget.contains(event.relatedTarget as Node))
                  return
                setDropping(false)
              }}
              onDrop={(event) => {
                if (!onAttach || disabled || !hasFiles(event.dataTransfer))
                  return
                event.preventDefault()
                setDropping(false)
                onAttach(Array.from(event.dataTransfer.files))
                textarea?.focus()
              }}
              {...props}
            >
              {isVoiceActive && (
                // voice-glow's VoiceBeam draws a sound-reactive glow along the
                // bottom edge of what it wraps; here it wraps an empty layer the
                // size of the card, behind the content.
                <div
                  aria-hidden
                  data-slot="chat-input-voice-glow"
                  className="cn-chat-input-voice-glow pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
                >
                  {glow && (
                    <glow.VoiceBeam
                      stream={voiceStream}
                      level={voiceLevel ?? 0}
                      colorVariant={voiceColor}
                      theme={getChatInputVoiceTheme({
                        isDark,
                        theme: voiceTheme,
                      })}
                      className="size-full rounded-[inherit]"
                    >
                      <div className="size-full rounded-[inherit]" />
                    </glow.VoiceBeam>
                  )}
                </div>
              )}
              {isDropping && (
                <div
                  aria-hidden
                  data-slot="chat-input-drop"
                  className="cn-chat-input-drop pointer-events-none absolute inset-0 z-20 flex items-center justify-center"
                >
                  <IconPlaceholder
                    lucide="PaperclipIcon"
                    tabler="IconPaperclip"
                    hugeicons="Attachment01Icon"
                    phosphor="PaperclipIcon"
                    remixicon="RiAttachment2"
                  />
                  Drop to attach
                </div>
              )}
              <div
                ref={contentRef}
                data-slot="chat-input-content"
                className="cn-chat-input-content relative z-10 flex shrink-0 flex-col group-data-[layout=default]/chat-input:grid group-data-[layout=default]/chat-input:grid-cols-[auto_minmax(0,1fr)_auto_auto] group-data-[layout=default]/chat-input:items-center group-data-[layout=default]/chat-input:group-data-stacked/chat-input:items-end"
              >
                {children}
              </div>
            </form>
          </ChatInputDraftContext.Provider>
        </ChatInputStateContext.Provider>
      </ChatInputActionsContext.Provider>
    </ChatInputContext.Provider>
  )
}

/** Across the card over the field: quoted context, a mode, a reply-to. */
function ChatInputHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="chat-input-header"
      className={cn(
        "cn-chat-input-header flex min-w-0 flex-wrap items-center group-data-[layout=default]/chat-input:col-span-full group-data-[layout=default]/chat-input:row-start-1",
        className
      )}
      {...props}
    />
  )
}

type ChatInputAttachmentElement = React.ReactElement<{
  name?: string
  src?: string
  type?: string
}>

/**
 * The files riding along with the next message, as `ChatInputAttachment`
 * tiles. Place it before the field: across the large card; in the pill a
 * few images ride beside send. Each tile opens the files in an
 * `AttachmentPreview`.
 */
function ChatInputAttachments({
  className,
  children,
  "aria-label": ariaLabel = "Attachments",
  ...props
}: React.ComponentProps<"ul">) {
  const { layout, isStacked } = usePart(
    ChatInputStateContext,
    "ChatInputAttachments"
  )
  const items = React.Children.toArray(children).filter(
    (child): child is ChatInputAttachmentElement =>
      React.isValidElement<{ src?: string }>(child)
  )
  if (items.length === 0) return null
  const placement = getChatInputAttachmentsLayout({
    layout,
    isStacked,
    items: items.map((item) => ({
      isImage: isAttachmentThumbnail(getChatInputFile(item.props)),
    })),
  })

  return (
    <AttachmentPreview>
      <ul
        data-slot="chat-input-attachments"
        data-layout={placement}
        aria-label={ariaLabel}
        className={cn(
          "cn-chat-input-attachments group/chat-input-attachments flex min-w-0 data-[layout=default]:col-span-full data-[layout=default]:row-start-1 data-[layout=default]:flex-wrap data-[layout=inline]:col-start-3 data-[layout=inline]:row-start-2 data-[layout=large]:flex-wrap",
          className
        )}
        {...props}
      >
        {children}
      </ul>
    </AttachmentPreview>
  )
}

// A tile with `src` and no type is an image, as it always was.
function getChatInputFile({
  name = "",
  src,
  type,
  size,
}: {
  name?: string
  src?: string
  type?: string
  size?: number
}) {
  return { name, src, type: type ?? (src ? "image/*" : undefined), size }
}

type ChatInputAttachmentProps = Omit<React.ComponentProps<"li">, "children"> & {
  /** The file's name: the tile's tooltip, and the chip's text for a file. */
  name: string
  /** Where the file is: an image's preview, or what the preview plays or offers. Without a `type`, a tile with `src` is an image. */
  src?: string
  /** The MIME type, which picks the tile and the preview. */
  type?: string
  /** The size in bytes, shown in the preview. */
  size?: number
  /** Dims the preview and spins over it. */
  isUploading?: boolean
  /** Shows a remove button on hover and focus. */
  onRemove?: () => void
  /** Content for a tile of your own, such as a lightbox trigger around the image. */
  children?: React.ReactNode
}

/**
 * The files riding along with a draft: what to render as
 * `ChatInputAttachment`s, and `attach` for the root's `onAttach` (dropped and
 * pasted files) and your own file picker. Every file a browser can show
 * (images, video, audio, PDFs) gets an object URL for its tile and preview,
 * released when they're removed, cleared or unmounted, so take what you send
 * from `file` before `clear`. With `upload`, each file waits for it; a
 * rejected upload drops the file and reports the error.
 */
function useChatInputAttachments({
  initial = [],
  upload,
}: {
  initial?: ChatInputAttached[]
  /** Resolving to an address keeps it as the entry's `url`. */
  upload?: (file: File) => Promise<unknown>
} = {}) {
  const [attachments, dispatch] = React.useReducer(
    reduceChatInputAttachments,
    initial
  )
  const [previews] = React.useState(() => new Set<string>())

  React.useEffect(
    () => () => {
      for (const url of previews) URL.revokeObjectURL(url)
      previews.clear()
    },
    [previews]
  )

  const release = (entry: ChatInputAttached | undefined) => {
    if (!entry?.src || !previews.delete(entry.src)) return
    URL.revokeObjectURL(entry.src)
  }

  // Stable, so passing them on (`onAttach={files.attach}`) never renders
  // a memoised part.
  const remove = useStableCallback((id: string) => {
    release(attachments.find((entry) => entry.id === id))
    dispatch({ type: "remove", id })
  })

  const attach = useStableCallback((files: File[]) => {
    const added = files.map((file) => {
      const kind = getAttachmentKind(file)
      const src = kind === "file" ? undefined : URL.createObjectURL(file)
      if (src) previews.add(src)
      return {
        id: crypto.randomUUID(),
        name: file.name,
        src,
        type: file.type || undefined,
        size: file.size,
        file,
        isUploading: upload !== undefined,
      }
    })
    dispatch({ type: "add", entries: added })
    if (!upload) return
    for (const entry of added)
      upload(entry.file).then(
        (landed) =>
          dispatch({
            type: "land",
            id: entry.id,
            url: typeof landed === "string" ? landed : undefined,
          }),
        (error: unknown) => {
          release(entry)
          dispatch({ type: "remove", id: entry.id })
          reportError(error)
        }
      )
  })

  const clear = useStableCallback(() => {
    for (const entry of attachments) release(entry)
    dispatch({ type: "clear" })
  })

  const take = useStableCallback(() => {
    for (const { src } of attachments) if (src) previews.delete(src)
    dispatch({ type: "clear" })
    return attachments
  })

  const restore = useStableCallback((entries: readonly ChatInputAttached[]) =>
    dispatch({ type: "add", entries: [...entries] })
  )

  return {
    attachments,
    attach,
    remove,
    clear,
    /** Empties the draft's files into a message: their previews stay valid. */
    take,
    /** Puts files back, such as a queued message's. */
    restore,
    /** For the root's `hasContent`: files send without text. */
    hasContent: attachments.length > 0,
    /** For the root's `isUploading`: send waits while one uploads. */
    isUploading: attachments.some((entry) => entry.isUploading),
  }
}

function ChatInputAttachment({
  className,
  name,
  src,
  type,
  size,
  isUploading = false,
  onRemove,
  children,
  ...props
}: ChatInputAttachmentProps) {
  const file = getChatInputFile({ name, src, type, size })
  const label = name || "Pasted file"
  return (
    <li
      data-slot="chat-input-attachment"
      data-kind={isAttachmentThumbnail(file) ? "image" : "file"}
      data-uploading={isUploading ? "" : undefined}
      aria-busy={isUploading || undefined}
      className={cn(
        "cn-chat-input-attachment group/chat-input-attachment relative shrink-0",
        className
      )}
      {...props}
    >
      <Attachment
        data-slot="chat-input-attachment-tile"
        file={file}
        state={isUploading ? "uploading" : "done"}
        className="cn-chat-input-attachment-tile"
      >
        {children}
      </Attachment>
      {onRemove && !isUploading && (
        <AttachmentRemove
          data-slot="chat-input-attachment-remove"
          aria-label={`Remove ${label}`}
          onClick={onRemove}
          className="cn-chat-input-attachment-remove"
        />
      )}
    </li>
  )
}

type ChatInputTextareaProps = Omit<
  React.ComponentProps<"textarea">,
  "value" | "defaultValue" | "placeholder"
> & {
  /** The empty field's hint. A list takes turns, one phrase every few seconds. */
  placeholder?: string | readonly string[]
  /** Sigils, such as `["@", "/"]`, whose mentions are drawn tinted as you type. */
  mentions?: readonly string[]
  /** Which mentions to tint, such as the names of real skills. Default: all of them. */
  isKnownMention?: (mention: string) => boolean
  /** Mentions picked from a menu show as chips with their icon, and delete whole: Backspace beside one selects it, a second deletes it. */
  mentionChips?: boolean
}

/**
 * React writes a controlled field's `defaultValue` on every key. In a textarea
 * that swaps its text node, and the browser then checks every `:has()` rule
 * against the page. `value` is what the field shows, so the write is dropped.
 */
function holdDefaultValue(field: HTMLTextAreaElement) {
  Object.defineProperty(field, "defaultValue", {
    configurable: true,
    get: () => field.textContent,
    set: () => {},
  })
}

/** A tinted run of the draft, or the draft as it is, for the overlay. */
function renderMentionSegments(
  text: string,
  mentions: readonly string[] | undefined,
  isKnownMention: ((mention: string) => boolean) | undefined
) {
  if (!mentions) return text
  return splitChatInputMentions(text, mentions, isKnownMention).map(
    (segment, index) =>
      segment.sigil ? (
        <span
          key={index}
          data-slot="chat-input-mention"
          data-sigil={segment.sigil}
          className="cn-chat-input-mention"
        >
          {segment.text}
        </span>
      ) : (
        <React.Fragment key={index}>{segment.text}</React.Fragment>
      )
  )
}

function ChatInputTextarea({
  className,
  ref,
  onChange,
  onKeyDown,
  onPaste,
  onScroll,
  placeholder = "",
  mentions,
  isKnownMention,
  mentionChips = false,
  onSelect,
  onFocus,
  onBlur,
  rows = 1,
  "aria-label": ariaLabel = "Message",
  ...props
}: ChatInputTextareaProps) {
  const { value, pendingCaret, combobox, pickedMentions } = usePart(
    ChatInputDraftContext,
    "ChatInputTextarea"
  )
  const {
    layout,
    submitOn,
    disabled,
    isBusy,
    isStacked,
    isSending,
    canAttach,
    canRecall,
    commandHint,
  } = usePart(ChatInputStateContext, "ChatInputTextarea")
  const {
    setValue,
    setStacked,
    attach,
    recall,
    setTextarea,
    setCaret,
    setFocused,
    clearPendingCaret,
    handleMenuKey,
    submit,
    stop,
    replaceValue,
  } = usePart(ChatInputActionsContext, "ChatInputTextarea")
  const fieldRef = React.useRef<HTMLTextAreaElement>(null)
  const mirrorRef = React.useRef<HTMLDivElement>(null)
  const inlineWidth = React.useRef(0)
  const lastFlip = React.useRef<string | null>(null)
  const [width, setWidth] = React.useState(0)
  const phrases = typeof placeholder === "string" ? [placeholder] : placeholder
  useRotatingPlaceholderAttribute(fieldRef, phrases, value === "")
  const segments = React.useMemo(
    () =>
      mentions ? splitChatInputMentions(value, mentions, isKnownMention) : null,
    [mentions, value, isKnownMention]
  )
  // Picked mentions as chips: the field keeps the text, the overlay draws
  // each label as one piece with its icon laid over the sigil.
  const chipMentions = React.useMemo(
    () => (mentionChips ? pickedMentions.map((picked) => picked.mention) : []),
    [mentionChips, pickedMentions]
  )
  const chipParts = React.useMemo(
    () =>
      chipMentions.length > 0 ? splitChatInputParts(value, chipMentions) : null,
    [chipMentions, value]
  )
  const hasChips =
    chipParts !== null && chipParts.some((part) => part.type === "mention")
  const [selection, setSelection] = React.useState(CARET_SELECTION)
  const previousCaret = React.useRef(0)

  const setRefs = React.useCallback(
    (node: HTMLTextAreaElement | null) => {
      if (node) holdDefaultValue(node)
      fieldRef.current = node
      setTextarea(node)
      if (typeof ref === "function") ref(node)
      else if (ref) ref.current = node
    },
    [ref, setTextarea]
  )

  // A narrower or wider card rewraps the draft.
  React.useLayoutEffect(() => {
    const field = fieldRef.current
    if (!field || typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.round(entry.contentRect.width))
    })
    observer.observe(field)
    return () => observer.disconnect()
  }, [])

  // A draft your app sets (a + menu inserting a /) moves the caret without
  // a select event; the menus read it here once the text is in, whichever
  // comes first, the focus or the draft.
  React.useLayoutEffect(() => {
    const field = fieldRef.current
    if (!field || field.ownerDocument.activeElement !== field) return
    setCaret(field.selectionStart)
  }, [value, setCaret])

  // A pick from a suggestion menu places the caret once its text is in.
  React.useLayoutEffect(() => {
    const field = fieldRef.current
    if (pendingCaret === null || !field) return
    field.focus()
    field.setSelectionRange(pendingCaret, pendingCaret)
    clearPendingCaret()
  }, [pendingCaret, value, clearPendingCaret])

  // The field grows with the draft up to its max height, then scrolls; the
  // pill's field stacks once the draft wraps beside its controls.
  React.useLayoutEffect(() => {
    const field = fieldRef.current
    if (!field) return
    field.style.height = "auto"
    const contentHeight = field.scrollHeight
    // Beside the controls, the field's room and one-line height are read
    // while the layout that measured the draft is still clean: after the
    // height is written they would cost a second layout on every keystroke.
    const inline =
      layout === "default" && !isStacked && value ? measureField(field) : null
    field.style.height = `${contentHeight}px`
    if (layout !== "default") return
    if (inline) inlineWidth.current = inline.textRoom
    // Each side of the flip reads one measure: beside the controls, whether
    // the draft wraps; stacked, whether it would fit on one line again.
    const next = nextChatInputStacked({
      stacked: isStacked,
      value,
      wraps: inline !== null && contentHeight > inline.oneLineHeight + 1,
      lineWidth:
        isStacked && value && !value.includes("\n")
          ? measureLineWidth(field, value)
          : 0,
      inlineWidth: inlineWidth.current,
    })
    if (next === isStacked) return
    // One flip per draft and width: a measurement that disagrees with itself
    // after the flip can never bounce the layout back and forth.
    const flip = `${width}:${value}`
    if (lastFlip.current === flip) return
    lastFlip.current = flip
    setStacked(next)
  }, [value, layout, isStacked, setStacked, width])

  return (
    <div
      data-slot="chat-input-field"
      className="cn-chat-input-field grid min-w-0 group-data-[layout=default]/chat-input:col-start-2 group-data-[layout=default]/chat-input:row-start-2 group-data-[layout=default]/chat-input:group-data-stacked/chat-input:col-span-full group-data-[layout=default]/chat-input:group-data-stacked/chat-input:col-start-1"
    >
      {(segments || commandHint || hasChips) && (
        <div
          ref={mirrorRef}
          aria-hidden
          data-slot="chat-input-mirror"
          className="cn-chat-input-textarea pointer-events-none col-start-1 row-start-1 overflow-hidden break-words whitespace-pre-wrap"
        >
          {hasChips && chipParts ? (
            chipParts.map((part, index) => {
              if (part.type === "text")
                return (
                  <React.Fragment key={index}>
                    {renderMentionSegments(part.text, mentions, isKnownMention)}
                  </React.Fragment>
                )
              const icon = pickedMentions.find(
                (picked) => picked.mention.label === part.label
              )?.icon
              const isSelected =
                selection.start === part.start && selection.end === part.end
              return (
                <span
                  key={index}
                  data-slot="chat-input-mention-chip"
                  data-sigil={part.label[0]}
                  data-selected={isSelected || undefined}
                  className="cn-chat-input-mention cn-chat-input-chip"
                >
                  {icon ? (
                    <span className="relative">
                      {/* The sigil holds its width; the icon sits over it. */}
                      <span className="invisible">{part.label[0]}</span>
                      <span className="cn-chat-input-chip-icon absolute inset-0 flex items-center justify-center">
                        {icon}
                      </span>
                    </span>
                  ) : (
                    part.label[0]
                  )}
                  {part.label.slice(1)}
                </span>
              )
            })
          ) : segments ? (
            renderMentionSegments(value, mentions, isKnownMention)
          ) : (
            // The field draws its own text; this only holds its place.
            <span className="invisible">{value}</span>
          )}
          {commandHint && commandHint.parts.length > 0 && (
            <span
              data-slot="chat-input-argument-hint"
              className="cn-chat-input-argument-hint"
            >
              {/\s$/.test(value) ? "" : " "}
              {commandHint.parts.map((part, index) => (
                <React.Fragment key={part.label}>
                  {index > 0 && " "}
                  <span
                    data-current={part.isCurrent || undefined}
                    className="cn-chat-input-argument"
                  >
                    {part.label}
                  </span>
                </React.Fragment>
              ))}
            </span>
          )}
          {"​"}
        </div>
      )}
      <textarea
        ref={setRefs}
        data-slot="chat-input-textarea"
        data-mentions={segments || hasChips ? "" : undefined}
        rows={rows}
        aria-label={ariaLabel}
        aria-autocomplete={combobox ? "list" : undefined}
        aria-controls={combobox?.listId}
        aria-activedescendant={combobox?.activeId}
        placeholder={phrases[0] ?? ""}
        enterKeyHint={submitOn === "enter" ? "send" : "enter"}
        disabled={disabled}
        // It keeps focus and the draft until the message is accepted.
        readOnly={isSending}
        value={value}
        onChange={(event) => {
          onChange?.(event)
          // A deletion that cut into a chip (a word delete, a cut through its
          // middle) takes the whole chip instead.
          const whole = hasChips
            ? removeChatInputMentionCut(value, event.target.value, chipMentions)
            : null
          if (whole) {
            replaceValue(whole.text, whole.caret)
            return
          }
          setValue(event.target.value)
          setCaret(event.target.selectionStart)
        }}
        onSelect={(event) => {
          onSelect?.(event)
          const field = event.currentTarget
          let start = field.selectionStart
          // A caret can't rest inside a chip: it moves on to the edge it was
          // heading for.
          if (hasChips && start === field.selectionEnd) {
            const snapped = snapChatInputCaret(
              value,
              start,
              previousCaret.current,
              chipMentions
            )
            if (snapped !== start) {
              field.setSelectionRange(snapped, snapped)
              start = snapped
            }
          }
          previousCaret.current = start
          setSelection(
            start === field.selectionEnd
              ? CARET_SELECTION
              : { start, end: field.selectionEnd }
          )
          setCaret(start)
        }}
        onFocus={(event) => {
          onFocus?.(event)
          setFocused(true)
          // A draft your app changed (+ inserting a /) moved the caret
          // without a select event, so the menus read it here.
          setCaret(event.currentTarget.selectionStart)
        }}
        onBlur={(event) => {
          onBlur?.(event)
          setFocused(false)
        }}
        onPaste={(event) => {
          onPaste?.(event)
          const files = Array.from(event.clipboardData.files)
          if (event.defaultPrevented || !canAttach || files.length === 0) return
          event.preventDefault()
          attach(files)
        }}
        onScroll={(event) => {
          onScroll?.(event)
          if (mirrorRef.current)
            mirrorRef.current.scrollTop = event.currentTarget.scrollTop
        }}
        onKeyDown={(event) => {
          onKeyDown?.(event)
          if (event.defaultPrevented || handleMenuKey(event)) return
          const field = event.currentTarget
          if (
            hasChips &&
            (event.key === "Backspace" || event.key === "Delete") &&
            field.selectionStart === field.selectionEnd &&
            !isImeComposing(event.nativeEvent)
          ) {
            // Beside a chip, the first press selects it whole; the next
            // deletes the selection as any text, so undo brings it back.
            const chip = findChatInputMentionAt(
              value,
              field.selectionStart,
              chipMentions,
              event.key === "Backspace" ? "backward" : "forward"
            )
            if (chip) {
              event.preventDefault()
              field.setSelectionRange(chip.start, chip.end)
              setSelection({ start: chip.start, end: chip.end })
              return
            }
          }
          const action = getChatInputKeyAction(
            {
              key: event.key,
              shiftKey: event.shiftKey,
              metaKey: event.metaKey,
              ctrlKey: event.ctrlKey,
              altKey: event.altKey,
              isComposing: isImeComposing(event.nativeEvent),
            },
            { submitOn, isEmpty: value === "" }
          )
          if (action === "submit") {
            event.preventDefault()
            submit()
          } else if (action === "stop" && isBusy) {
            event.preventDefault()
            stop()
          } else if (action === "recall" && canRecall) {
            event.preventDefault()
            recall()
          }
        }}
        className={cn(
          "cn-chat-input-textarea col-start-1 row-start-1 block w-full min-w-0 resize-none bg-transparent outline-none disabled:cursor-not-allowed",
          className
        )}
        {...props}
      />
    </div>
  )
}

/** The row under the field in the large card. In the pill its two groups sit beside the field. */
function ChatInputFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="chat-input-footer"
      className={cn(
        "cn-chat-input-footer flex min-w-0 items-center group-data-[layout=default]/chat-input:contents",
        className
      )}
      {...props}
    />
  )
}

/** Controls at the start: add, attach, permissions, modes. */
function ChatInputTools({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="chat-input-tools"
      className={cn(
        "cn-chat-input-tools me-auto flex min-w-0 items-center group-data-[layout=default]/chat-input:col-start-1 group-data-[layout=default]/chat-input:row-start-2 group-data-[layout=default]/chat-input:me-0 group-data-[layout=default]/chat-input:group-data-stacked/chat-input:row-start-3",
        className
      )}
      {...props}
    />
  )
}

/** Controls at the end: the context meter, the model, the microphone, send. */
function ChatInputActions({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="chat-input-actions"
      className={cn(
        "cn-chat-input-actions ms-auto flex min-w-0 items-center group-data-[layout=default]/chat-input:col-start-4 group-data-[layout=default]/chat-input:row-start-2 group-data-[layout=default]/chat-input:group-data-stacked/chat-input:row-start-3",
        className
      )}
      {...props}
    />
  )
}

type ChatInputButtonProps = React.ComponentProps<"button"> &
  Pick<React.ComponentProps<typeof Button>, "variant" | "size">

/**
 * A ghost button for the footer; it never submits the form. Just an icon, it
 * is square; with a label (in a `<span>`) it is a pill.
 */
function ChatInputButton({
  className,
  variant = "ghost",
  size = "icon",
  type = "button",
  ...props
}: ChatInputButtonProps) {
  return (
    <button
      data-slot="chat-input-button"
      data-variant={variant}
      data-size={size}
      type={type}
      className={cn(
        buttonVariants({ variant, size }),
        "cn-chat-input-button",
        className
      )}
      {...props}
    />
  )
}

/**
 * The send slot. Empty with voice chat available, it starts voice chat (and
 * ends it while it's on); with a draft it sends, or queues while a reply
 * runs; while a reply streams into an empty input it spins and turns into a
 * stop square on hover or focus.
 */
function ChatInputSubmit({
  className,
  children,
  variant,
  size = "icon",
  onClick,
  "aria-label": ariaLabel,
  ...props
}: ChatInputButtonProps) {
  const { sendAction, disabled, isVoiceActive, commandHint } = usePart(
    ChatInputStateContext,
    "ChatInputSubmit"
  )
  const { setVoiceActive, stop } = usePart(
    ChatInputActionsContext,
    "ChatInputSubmit"
  )
  const blockedReason = commandHint?.blockedReason ?? null
  const isVoiceEnd = sendAction === "voice" && isVoiceActive
  // It offers voice chat, so the glow is ready by the time someone presses it.
  usePreload(voiceGlow, sendAction === "voice")
  const label = ariaLabel ?? getChatInputSendLabel(sendAction, isVoiceActive)
  const resolvedVariant =
    variant ??
    (isChatInputSendLit(sendAction) && blockedReason === null
      ? "default"
      : "secondary")
  const isSubmit = sendAction === "send" || sendAction === "queue"
  const isDisabled =
    disabled ||
    isChatInputSendDisabled(sendAction) ||
    (isSubmit && blockedReason !== null)

  return (
    <button
      data-slot="chat-input-submit"
      data-state={sendAction}
      data-voice={isVoiceEnd ? "" : undefined}
      data-variant={resolvedVariant}
      data-size={size}
      type={isSubmit ? "submit" : "button"}
      disabled={isDisabled}
      aria-label={label}
      aria-pressed={sendAction === "voice" ? isVoiceActive : undefined}
      title={
        sendAction === "stop"
          ? "Stop (Esc)"
          : sendAction === "voice"
            ? label
            : isSubmit && blockedReason !== null
              ? blockedReason
              : undefined
      }
      onClick={(event) => {
        onClick?.(event)
        if (event.defaultPrevented) return
        if (sendAction === "stop") stop()
        if (sendAction === "voice") setVoiceActive(!isVoiceActive)
      }}
      className={cn(
        buttonVariants({ variant: resolvedVariant, size }),
        "cn-chat-input-submit group/chat-input-submit",
        className
      )}
      {...props}
    >
      {children ?? (
        <span className="grid place-items-center *:[grid-area:1/1]">
          <IconPlaceholder
            lucide="ArrowUpIcon"
            tabler="IconArrowUp"
            hugeicons="ArrowUp01Icon"
            phosphor="ArrowUpIcon"
            remixicon="RiArrowUpLine"
            aria-hidden
            data-slot="chat-input-submit-send"
            className="cn-chat-input-submit-send"
          />
          <IconPlaceholder
            lucide="AudioLinesIcon"
            tabler="IconWaveSine"
            hugeicons="AudioWave01Icon"
            phosphor="WaveformIcon"
            remixicon="RiVoiceprintLine"
            aria-hidden
            data-slot="chat-input-submit-voice"
            className="cn-chat-input-submit-voice"
          />
          <IconPlaceholder
            lucide="XIcon"
            tabler="IconX"
            hugeicons="Cancel01Icon"
            phosphor="XIcon"
            remixicon="RiCloseLine"
            aria-hidden
            data-slot="chat-input-submit-end"
            className="cn-chat-input-submit-end"
          />
          {/* Only for a send still on its way. A reply that runs shows the
              square: pressing it stops, and a spinner says wait. */}
          <Spinner
            aria-hidden
            role="presentation"
            // Every glyph stays mounted, and a loop nobody sees still repaints.
            animated={sendAction === "busy"}
            data-slot="chat-input-submit-spinner"
            className="cn-chat-input-submit-spinner"
          />
          <IconPlaceholder
            lucide="SquareIcon"
            tabler="IconPlayerStopFilled"
            hugeicons="StopIcon"
            phosphor="StopIcon"
            remixicon="RiStopFill"
            aria-hidden
            data-slot="chat-input-submit-stop"
            className="cn-chat-input-submit-stop"
          />
        </span>
      )}
    </button>
  )
}

type ChatInputMicProps = Omit<ChatInputButtonProps, "children"> & {
  /** What the microphone is doing. */
  activity: ChatInputMicActivity
}

/**
 * Voice chat's microphone, beside send while voice chat is on. It listens on
 * its own, so a press mutes and unmutes, or stops the reply while one is
 * speaking. Its icon swells with the voice level.
 */
function ChatInputMic({
  className,
  activity,
  variant = "ghost",
  size = "icon",
  "aria-label": ariaLabel,
  ...props
}: ChatInputMicProps) {
  const { isVoiceActive } = usePart(ChatInputStateContext, "ChatInputMic")
  const { readVoiceLevel } = usePart(ChatInputActionsContext, "ChatInputMic")
  const iconRef = useVoiceLevelVariable(
    readVoiceLevel,
    isVoiceActive && isChatInputMicLive(activity)
  )
  if (!isVoiceActive) return null
  const label = ariaLabel ?? getChatInputMicLabel(activity)

  return (
    <button
      type="button"
      data-slot="chat-input-mic"
      data-activity={activity}
      data-variant={variant}
      data-size={size}
      aria-label={label}
      aria-pressed={activity === "muted"}
      title={activity === "speaking" ? `${label} (Esc)` : label}
      className={cn(
        buttonVariants({ variant, size }),
        "cn-chat-input-button cn-chat-input-mic",
        className
      )}
      {...props}
    >
      <span
        ref={(node) => {
          iconRef.current = node
        }}
        aria-hidden
        className="cn-chat-input-mic-icon grid place-items-center"
      >
        {activity === "transcribing" ? (
          <Spinner role="presentation" />
        ) : activity === "speaking" ? (
          <IconPlaceholder
            lucide="AudioLinesIcon"
            tabler="IconWaveSine"
            hugeicons="AudioWave01Icon"
            phosphor="WaveformIcon"
            remixicon="RiVoiceprintLine"
          />
        ) : activity === "muted" ? (
          <IconPlaceholder
            lucide="MicOffIcon"
            tabler="IconMicrophoneOff"
            hugeicons="MicOff01Icon"
            phosphor="MicrophoneSlashIcon"
            remixicon="RiMicOffLine"
          />
        ) : (
          <IconPlaceholder
            lucide="MicIcon"
            tabler="IconMicrophone"
            hugeicons="Mic01Icon"
            phosphor="MicrophoneIcon"
            remixicon="RiMicLine"
          />
        )}
      </span>
    </button>
  )
}

type ChatInputContextMeterProps = Omit<ChatInputButtonProps, "value"> & {
  /** How full the context is, 0 to 1. */
  value: number
  /** The reading beside the ring, hidden in a narrow input. Default: the percentage. */
  label?: React.ReactNode
}

/**
 * How full the model's context is, as a ring that turns warning from 70% and
 * destructive from 90%, with a reading beside it. A button, to open the
 * details in a popover of your own.
 */
function ChatInputContextMeter({
  className,
  value,
  label,
  variant = "ghost",
  size = "icon",
  "aria-label": ariaLabel,
  ...props
}: ChatInputContextMeterProps) {
  const fraction = Math.min(1, Math.max(0, value))
  const percent = `${Math.round(fraction * 100)}%`
  const radius = 5.25
  const circumference = 2 * Math.PI * radius

  return (
    <button
      type="button"
      data-slot="chat-input-context-meter"
      data-level={getChatInputContextLevel(fraction)}
      data-variant={variant}
      data-size={size}
      aria-label={ariaLabel ?? getChatInputContextMeterLabel(fraction, label)}
      className={cn(
        buttonVariants({ variant, size }),
        "cn-chat-input-button cn-chat-input-context-meter",
        className
      )}
      {...props}
    >
      <span className="cn-chat-input-context-meter-label">
        {label ?? percent}
      </span>
      <svg
        viewBox="0 0 14 14"
        aria-hidden
        data-slot="chat-input-context-meter-ring"
        className="cn-chat-input-context-meter-ring -rotate-90"
      >
        <circle
          cx="7"
          cy="7"
          r={radius}
          fill="none"
          strokeWidth="1.75"
          className="cn-chat-input-context-meter-track"
        />
        <circle
          cx="7"
          cy="7"
          r={radius}
          fill="none"
          strokeWidth="1.75"
          strokeLinecap="round"
          stroke="currentColor"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - fraction)}
        />
      </svg>
    </button>
  )
}

type ChatInputOptionsContextValue = {
  value: string | undefined
  select: (value: string) => void
}

const ChatInputOptionsContext =
  React.createContext<ChatInputOptionsContextValue | null>(null)

type ChatInputOptionsProps = Omit<
  React.ComponentProps<"div">,
  "defaultValue" | "onChange"
> & {
  /** The option in use. Controlled. */
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
}

/**
 * A set of choices with a line of explanation each, such as what the agent
 * may do without asking: a radio group that goes in a popover from a footer
 * pill. One option is in use and checked; arrows move and pick, as in any
 * radio group.
 */
function ChatInputOptions({
  className,
  value: valueProp,
  defaultValue,
  onValueChange,
  onKeyDown,
  ...props
}: ChatInputOptionsProps) {
  const [value, setValue] = useControllable<string | undefined>(
    valueProp,
    defaultValue
  )
  const context = React.useMemo(
    () => ({
      value,
      select: (next: string) => {
        setValue(next)
        onValueChange?.(next)
      },
    }),
    [value, setValue, onValueChange]
  )

  return (
    <ChatInputOptionsContext.Provider value={context}>
      <div
        role="radiogroup"
        data-slot="chat-input-options"
        onKeyDown={(event) => {
          onKeyDown?.(event)
          if (event.defaultPrevented) return
          const options = Array.from(
            event.currentTarget.querySelectorAll<HTMLButtonElement>(
              '[data-slot="chat-input-option"]:not(:disabled)'
            )
          )
          const index = options.findIndex(
            (option) => option === document.activeElement
          )
          const next = getChatInputOptionKeyIndex(
            event.key,
            Math.max(0, index),
            options.length
          )
          if (next === null) return
          event.preventDefault()
          const option = options[next]
          option?.focus()
          if (option?.dataset.value) context.select(option.dataset.value)
        }}
        className={cn("cn-chat-input-options flex flex-col", className)}
        {...props}
      />
    </ChatInputOptionsContext.Provider>
  )
}

type ChatInputOptionProps = Omit<
  React.ComponentProps<"button">,
  "value" | "children"
> & {
  value: string
  label: React.ReactNode
  /** A line under the label on what the option does. */
  description?: React.ReactNode
  icon?: React.ReactNode
}

/** One choice: its icon, label and description, and a check while it's in use. */
function ChatInputOption({
  className,
  value,
  label,
  description,
  icon,
  type = "button",
  onClick,
  ...props
}: ChatInputOptionProps) {
  const context = React.useContext(ChatInputOptionsContext)
  if (!context)
    throw new ChatInputContextError("ChatInputOption> in <ChatInputOptions")
  const isChecked = context.value === value

  return (
    <button
      type={type}
      role="radio"
      aria-checked={isChecked}
      tabIndex={isChecked || context.value === undefined ? 0 : -1}
      data-slot="chat-input-option"
      data-value={value}
      data-checked={isChecked ? "" : undefined}
      onClick={(event) => {
        onClick?.(event)
        if (!event.defaultPrevented) context.select(value)
      }}
      className={cn(
        "cn-chat-input-option flex w-full items-start text-start outline-none disabled:pointer-events-none",
        className
      )}
      {...props}
    >
      {icon && (
        <span aria-hidden className="cn-chat-input-option-icon flex shrink-0">
          {icon}
        </span>
      )}
      <span className="grid min-w-0 flex-1">
        <span className="cn-chat-input-option-label">{label}</span>
        {description && (
          <span className="cn-chat-input-option-description">
            {description}
          </span>
        )}
      </span>
      <IconPlaceholder
        lucide="CheckIcon"
        tabler="IconCheck"
        hugeicons="Tick02Icon"
        phosphor="CheckIcon"
        remixicon="RiCheckLine"
        aria-hidden
        data-slot="chat-input-option-check"
        className="cn-chat-input-option-check shrink-0"
      />
    </button>
  )
}

type ChatInputCommand = {
  /** The name after the sigil, such as `goal` or `code-review`. */
  value: string
  /** What its row says, when that isn't the text it writes. */
  label?: string
  /** Other words that find it. */
  keywords?: readonly string[]
  description?: React.ReactNode
  icon?: React.ReactNode
  /** A short tag at the end of the row, such as "project". */
  badge?: React.ReactNode
  /** `skill` names read in the skill tint, mono; `command` names in bold. */
  kind?: "command" | "skill"
  /** Picking it runs it through `onRun` instead of writing it into the draft. With `args`, ↵ runs it once they're typed. */
  runs?: boolean
  /** The heading it sits under on an empty query, such as "Agent". */
  group?: string
  /** What it takes after its name, typed in the field with a hint. */
  args?: readonly ChatInputCommandArgument[]
  /** A mention: picking it writes its name, kept whole in the draft and sent as a part with this kind and id. */
  target?: { kind: string; id: string }
  /** A folder: Tab opens it and Backspace on an empty query leaves it. */
  items?: readonly ChatInputCommand[]
  /** `false` for a source that needs connecting first: the row is disabled with Connect after it. */
  isConnected?: boolean
}

type ChatInputCommandsProps = Omit<
  React.ComponentProps<"div">,
  "children" | "title"
> & {
  /** What opens the menu. Default `/`. */
  sigil?: string
  commands: readonly ChatInputCommand[]
  /** With `false`, `commands` already answer what's typed and show in their order. */
  filter?: boolean
  /** A command with `runs`: it's taken out of the draft and handed here, with what was typed for each argument. */
  onRun?: (command: ChatInputCommand, args: Record<string, string>) => void
  /** Names of commands used lately, newest first: they lead an empty query under "Recent". */
  recent?: readonly string[]
  /** Commands from elsewhere, such as a server, for what's typed. They stream in under `searchLabel`. */
  onSearch?: (query: string) => Promise<readonly ChatInputCommand[]>
  /** The heading over `onSearch`'s results. */
  searchLabel?: string
  /** The menu's name and heading. */
  title?: string
  /** Shown when nothing matches what's typed. */
  emptyText?: React.ReactNode
  /** With three or more groups, a row of filters over the list; ← and → switch it. */
  groupFilter?: boolean
  /** A source with `isConnected: false`: its Connect row calls this. */
  onConnect?: (command: ChatInputCommand) => void
  /** A way out when nothing matches, such as opening a file picker. */
  onBrowse?: () => void
  /** The row that calls `onBrowse`. */
  browseLabel?: string
}

// How long typing pauses before `onSearch` runs.
const COMMAND_SEARCH_DELAY_MS = 150

type CommandSearch = {
  key: string
  status: "done" | "error"
  commands: readonly ChatInputCommand[]
}

type CommandOption =
  | { type: "command"; command: ChatInputCommand }
  | { type: "choice"; choice: ChatInputCommandChoice }
  | { type: "connect"; command: ChatInputCommand }
  | { type: "retry" }
  | { type: "browse" }

type CommandSection = {
  label?: string
  isLoading?: boolean
  options: CommandOption[]
}

/** A command's name with the typed letters in bold. */
function CommandName({ name, query }: { name: string; query: string }) {
  const { before, match, after } = splitChatInputMatch(name, query)
  return (
    <>
      {before}
      {match && <b className="cn-chat-input-command-match">{match}</b>}
      {after}
    </>
  )
}

/**
 * The suggestion menu for a sigil typed in the field, such as `/` for
 * commands and skills: it opens over the card as you type the sigil at the
 * start or after a space, filters by what follows, and writes the pick into
 * the draft. ↑ and ↓ move, ↵ or Tab pick, Esc dismisses. On an empty query,
 * recent commands lead and the rest sit under their groups. A command that
 * takes arguments leaves its name in the draft and the arguments still to
 * type as a hint after it; one with set values lists them here.
 */
function ChatInputCommands({
  className,
  sigil = "/",
  commands,
  filter: isFiltered = true,
  onRun,
  recent,
  onSearch,
  searchLabel = "More commands",
  title = "Commands and skills",
  emptyText = "No matching commands.",
  groupFilter = false,
  onConnect,
  onBrowse,
  browseLabel = "Browse…",
  ...props
}: ChatInputCommandsProps) {
  const { value, caret, isFocused } = usePart(
    ChatInputDraftContext,
    "ChatInputCommands"
  )
  const { card, submitOn } = usePart(ChatInputStateContext, "ChatInputCommands")
  const {
    replaceValue,
    registerMenuKeys,
    setCombobox,
    setCommandHint,
    addMention,
  } = usePart(ChatInputActionsContext, "ChatInputCommands")
  const density = useDensity()
  const container = usePortalContainer()
  const id = React.useId()
  const listId = `${id}-list`
  const listRef = React.useRef<HTMLDivElement>(null)
  const [dismissed, setDismissed] = React.useState<string | null>(null)
  const [active, setActive] = React.useState({ query: "", index: 0 })
  const [rect, setRect] = React.useState<DOMRect | null>(null)
  const [announcement, setAnnouncement] = React.useState("")
  const [search, setSearch] = React.useState<CommandSearch | null>(null)
  const [attempt, setAttempt] = React.useState(0)
  // The folder opened and the group filtered to, for the sigil at `start`.
  const [folder, setFolder] = React.useState<{
    start: number
    path: readonly string[]
  }>({ start: -1, path: [] })
  const [filter, setFilter] = React.useState<{
    start: number
    label: string
  } | null>(null)
  const onSearchRef = React.useRef(onSearch)
  React.useLayoutEffect(() => {
    onSearchRef.current = onSearch
  })

  const trigger = findChatInputTrigger(value, caret, [sigil])
  const searchQuery = trigger && isFocused && onSearch ? trigger.query : null
  const searchKey = searchQuery === null ? null : `${attempt}:${searchQuery}`
  const remote =
    search && searchKey !== null && search.key === searchKey ? search : null
  const remoteCommands = mergeChatInputCommands(
    commands,
    remote?.commands ?? []
  ).slice(commands.length)
  const known = [...commands, ...remoteCommands]

  // The command in the draft, once its name is followed by a space.
  const draft = parseChatInputCommandDraft(value, sigil, known)
  const argument = draft?.command.args?.[draft.activeIndex]
  const isAtEnd = caret === value.length
  const choices =
    draft && argument?.choices && isAtEnd && !trigger
      ? filterChatInputCommands(argument.choices, draft.query)
      : null
  const hint = draft ? getChatInputArgumentHint(draft) : null
  const blockedReason = draft ? getChatInputMissingArgument(draft, sigil) : null

  const query = trigger?.query ?? ""
  const path = trigger && folder.start === trigger.start ? folder.path : []
  const opened = getChatInputFolder(commands, path)
  // A source that needs connecting keeps its row, disabled, with Connect after it.
  const toOptions = (list: readonly ChatInputCommand[]) =>
    list.flatMap((command): CommandOption[] =>
      command.isConnected === false && onConnect
        ? [
            { type: "command", command },
            { type: "connect", command },
          ]
        : [{ type: "command", command }]
    )
  const localSections: CommandSection[] = opened.label
    ? [
        {
          label: opened.label,
          options: toOptions(
            isFiltered
              ? filterChatInputCommands(opened.items, query)
              : opened.items
          ),
        },
      ].filter((section) => section.options.length > 0)
    : groupChatInputCommands(commands, {
        query: isFiltered ? query : "",
        recent: isFiltered || !query ? recent : undefined,
      }).map((group) => ({
        label: group.label,
        options: toOptions(group.commands),
      }))
  const remoteSection: CommandSection | null =
    searchKey === null
      ? null
      : {
          label: searchLabel,
          isLoading: remote === null,
          options:
            remote?.status === "error"
              ? [{ type: "retry" }]
              : remoteCommands.map((command): CommandOption => ({
                  type: "command",
                  command,
                })),
        }
  const listed =
    remoteSection && !opened.label
      ? [...localSections, remoteSection]
      : localSections
  // The filter offers every labelled group but Recent, from three of them.
  const filterLabels = groupFilter
    ? listed
        .map((section) => section.label)
        .filter(
          (label): label is string => label !== undefined && label !== "Recent"
        )
    : []
  const hasFilter = !choices && !opened.label && filterLabels.length >= 3
  const filtered =
    hasFilter && trigger && filter?.start === trigger.start
      ? filter.label
      : null
  const sections: CommandSection[] = choices
    ? // The header names the argument, so its one section has no label.
      [{ options: choices.map((choice) => ({ type: "choice", choice })) }]
    : filtered
      ? listed.filter((section) => section.label === filtered)
      : localSections.length === 0 && onBrowse && remoteSection === null
        ? [{ options: [{ type: "browse" }] }]
        : listed
  const options = sections.flatMap((section) => section.options)
  const isEmpty = listed.every(
    (section) => section.options.length === 0 && !section.isLoading
  )
  const menuQuery = choices
    ? value
    : `${path.join("/")}:${filtered ?? ""}:${query}`
  const menuKey = trigger
    ? `${trigger.start}:${value}`
    : choices
      ? `choices:${value}`
      : null
  const isOpen = menuKey !== null && isFocused && menuKey !== dismissed
  const activeIndex =
    active.query === menuQuery
      ? Math.min(active.index, Math.max(0, options.length - 1))
      : 0
  const activeId =
    isOpen && options.length > 0 ? `${id}-option-${activeIndex}` : undefined

  // onSearch runs once typing pauses; a newer query or Retry drops the
  // answer to an older one.
  React.useEffect(() => {
    if (searchKey === null || searchQuery === null) return
    let isCurrent = true
    const timeout = setTimeout(() => {
      onSearchRef.current?.(searchQuery).then(
        (found) => {
          if (isCurrent)
            setSearch({ key: searchKey, status: "done", commands: found })
        },
        () => {
          if (isCurrent)
            setSearch({ key: searchKey, status: "error", commands: [] })
        }
      )
    }, COMMAND_SEARCH_DELAY_MS)
    return () => {
      isCurrent = false
      clearTimeout(timeout)
    }
  }, [searchKey, searchQuery])

  // The field draws the arguments still to type after the draft, and send
  // waits while a required one is empty.
  const hintRef = React.useRef(hint)
  React.useLayoutEffect(() => {
    hintRef.current = hint
  })
  const hintSignature = hint
    ? hint.map((part) => `${part.isCurrent ? "*" : ""}${part.label}`).join(" ")
    : null
  React.useLayoutEffect(() => {
    setCommandHint(
      hintSignature === null
        ? null
        : { parts: hintRef.current ?? [], blockedReason }
    )
  }, [hintSignature, blockedReason, setCommandHint])
  React.useEffect(() => () => setCommandHint(null), [setCommandHint])

  const pickCommand = (command: ChatInputCommand) => {
    if (!trigger || command.isConnected === false) return
    if (command.target) {
      const label = `${sigil}${command.value}`
      const next = applyChatInputPick(value, trigger, label)
      replaceValue(next.text, next.caret)
      addMention({
        mention: { label, kind: command.target.kind, id: command.target.id },
        icon: command.icon,
      })
      return
    }
    const parameters = command.args ?? []
    if (parameters.length > 0) {
      const next = applyChatInputPick(
        value,
        trigger,
        `${sigil}${command.value}`
      )
      replaceValue(next.text, next.caret)
      setAnnouncement(
        `${sigil}${command.value}: type ${parameters
          .map((parameter) => parameter.placeholder ?? parameter.name)
          .join(", then ")}`
      )
      return
    }
    if (command.runs) {
      const next = applyChatInputPick(value, trigger, "")
      replaceValue(next.text, next.caret)
      onRun?.(command, {})
      return
    }
    const next = applyChatInputPick(value, trigger, `${sigil}${command.value}`)
    replaceValue(next.text, next.caret)
  }

  // Opens a folder: the query clears and the list shows what's inside.
  const openFolder = (command: ChatInputCommand) => {
    if (!trigger) return
    setFolder({ start: trigger.start, path: [...path, command.value] })
    const at = trigger.start + sigil.length
    replaceValue(value.slice(0, at) + value.slice(trigger.end), at)
  }

  const pick = (option: CommandOption) => {
    if (option.type === "retry") {
      setAttempt((current) => current + 1)
      return
    }
    if (option.type === "connect") {
      onConnect?.(option.command)
      return
    }
    if (option.type === "browse") {
      onBrowse?.()
      return
    }
    if (option.type === "command") {
      pickCommand(option.command)
      return
    }
    if (!draft) return
    const next = applyChatInputChoice(value, draft, option.choice.value)
    replaceValue(next, next.length)
  }

  // ↵ on a draft that holds a command: run it, or say what it still needs.
  const handleDraftKey = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (!draft || isImeComposing(event.nativeEvent)) return false
    if (event.key === "Tab" && !event.shiftKey && isAtEnd) {
      // Tab moves on to the next argument once this one has a value.
      const parameters = draft.command.args ?? []
      if (!draft.query || draft.activeIndex >= parameters.length - 1)
        return false
      event.preventDefault()
      replaceValue(`${value} `, value.length + 1)
      return true
    }
    const action = getChatInputKeyAction(
      {
        key: event.key,
        shiftKey: event.shiftKey,
        metaKey: event.metaKey,
        ctrlKey: event.ctrlKey,
        altKey: event.altKey,
        isComposing: false,
      },
      { submitOn, isEmpty: value === "" }
    )
    if (action !== "submit") return false
    if (blockedReason) {
      event.preventDefault()
      setAnnouncement(blockedReason)
      return true
    }
    // Escape closed the menu over this name: it's text now, and sends.
    if (!draft.command.runs || (trigger && menuKey === dismissed)) return false
    event.preventDefault()
    replaceValue("", 0)
    onRun?.(draft.command, draft.args)
    return true
  }

  const handleKey = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (!isOpen || isImeComposing(event.nativeEvent))
      return handleDraftKey(event)
    if (event.key === "Escape") {
      event.preventDefault()
      setDismissed(menuKey)
      return true
    }
    if (
      event.key === "Backspace" &&
      trigger &&
      query === "" &&
      path.length > 0
    ) {
      // Backspace on an empty query leaves the folder, not the sigil.
      event.preventDefault()
      setFolder({ start: trigger.start, path: path.slice(0, -1) })
      return true
    }
    if (
      hasFilter &&
      trigger &&
      (event.key === "ArrowLeft" || event.key === "ArrowRight")
    ) {
      event.preventDefault()
      const choicesWithAll = [null, ...filterLabels]
      const at = choicesWithAll.indexOf(filtered)
      const step = event.key === "ArrowRight" ? 1 : -1
      const next =
        choicesWithAll[
          (at + step + choicesWithAll.length) % choicesWithAll.length
        ] ?? null
      setFilter(next === null ? null : { start: trigger.start, label: next })
      return true
    }
    if (options.length === 0) return handleDraftKey(event)
    if (event.key === "Tab" && !event.shiftKey) {
      const option = options[activeIndex]
      if (option?.type === "command" && option.command.items) {
        event.preventDefault()
        openFolder(option.command)
        return true
      }
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault()
      const step = event.key === "ArrowDown" ? 1 : -1
      setActive({
        query: menuQuery,
        index: (activeIndex + step + options.length) % options.length,
      })
      return true
    }
    if (
      (event.key === "Enter" || event.key === "Tab") &&
      !event.shiftKey &&
      !event.metaKey &&
      !event.ctrlKey
    ) {
      event.preventDefault()
      const option = options[activeIndex]
      if (option) pick(option)
      return true
    }
    return false
  }
  const handleKeyRef = React.useRef(handleKey)
  React.useLayoutEffect(() => {
    handleKeyRef.current = handleKey
  })
  React.useEffect(
    () => registerMenuKeys(id, (event) => handleKeyRef.current(event)),
    [registerMenuKeys, id]
  )

  // The field names the open menu and its active option.
  React.useLayoutEffect(() => {
    if (!isOpen) {
      setCombobox((current) => (current?.listId === listId ? null : current))
      return
    }
    setCombobox({ listId, activeId })
  }, [isOpen, listId, activeId, setCombobox])
  React.useEffect(
    () => () =>
      setCombobox((current) => (current?.listId === listId ? null : current)),
    [listId, setCombobox]
  )

  // The menu spans the card and follows it as it moves or resizes.
  React.useLayoutEffect(() => {
    if (!isOpen || !card) return
    const measure = () => setRect(card.getBoundingClientRect())
    measure()
    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure)
    observer?.observe(card)
    window.addEventListener("resize", measure)
    window.addEventListener("scroll", measure, true)
    return () => {
      observer?.disconnect()
      window.removeEventListener("resize", measure)
      window.removeEventListener("scroll", measure, true)
    }
  }, [isOpen, card])

  React.useLayoutEffect(() => {
    listRef.current
      ?.querySelector(`[data-index="${activeIndex}"]`)
      ?.scrollIntoView({ block: "nearest" })
  }, [activeIndex, isOpen])

  const status = (
    <span role="status" className="sr-only">
      {announcement}
    </span>
  )
  if (!isOpen || !rect || typeof document === "undefined") return status

  // Where each section's options start in the one list ↑ and ↓ walk.
  const startedSections = sections.map((section, sectionIndex) => ({
    section,
    start: sections
      .slice(0, sectionIndex)
      .reduce((count, earlier) => count + earlier.options.length, 0),
  }))

  return (
    <>
      {status}
      {createPortal(
        <div
          role="dialog"
          aria-label={choices ? (argument?.name ?? title) : title}
          data-slot="chat-input-commands"
          data-density={density}
          style={{
            left: rect.left,
            width: rect.width,
            bottom: window.innerHeight - rect.top,
          }}
          className={cn(
            "cn-chat-input-commands fixed z-50 flex flex-col overflow-hidden",
            className
          )}
          {...props}
        >
          <div
            data-slot="chat-input-commands-header"
            className="cn-chat-input-commands-header flex items-center justify-between"
          >
            <span className="cn-chat-input-commands-title">
              {choices ? argument?.name : title}
            </span>
            <span className="cn-chat-input-commands-hint">
              ↑↓ to navigate · ↵ to insert · esc to dismiss
            </span>
          </div>
          {hasFilter && (
            <div
              role="group"
              aria-label="Show"
              data-slot="chat-input-commands-filter"
              className="cn-chat-input-commands-filter flex"
            >
              {[null, ...filterLabels].map((label) => (
                <button
                  key={label ?? "all"}
                  type="button"
                  tabIndex={-1}
                  aria-pressed={filtered === label}
                  onMouseDown={(event) => {
                    event.preventDefault()
                    if (trigger)
                      setFilter(
                        label === null ? null : { start: trigger.start, label }
                      )
                  }}
                  className="cn-chat-input-commands-filter-button"
                >
                  {label ?? "All"}
                </button>
              ))}
            </div>
          )}
          {!choices && isEmpty && (
            <p className="cn-chat-input-commands-empty">{emptyText}</p>
          )}
          {options.length > 0 ? (
            <div
              ref={listRef}
              id={listId}
              role="listbox"
              aria-label={choices ? argument?.name : title}
              className="cn-chat-input-commands-list relative overflow-y-auto"
            >
              {startedSections.map(({ section, start }, sectionIndex) => {
                if (section.options.length === 0) return null
                const labelId = `${id}-group-${sectionIndex}`
                const rows = section.options.map((option, position) => {
                  const optionIndex = start + position
                  const shared = {
                    id: `${id}-option-${optionIndex}`,
                    role: "option" as const,
                    tabIndex: -1,
                    "aria-selected": optionIndex === activeIndex,
                    "data-index": optionIndex,
                    onMouseMove: () =>
                      setActive({ query: menuQuery, index: optionIndex }),
                    onMouseDown: (event: React.MouseEvent) => {
                      event.preventDefault()
                      pick(option)
                    },
                  }
                  if (option.type === "retry")
                    return (
                      <div
                        key="retry"
                        {...shared}
                        data-slot="chat-input-command-retry"
                        className="cn-chat-input-command cn-chat-input-command-error flex cursor-pointer items-center"
                      >
                        <span className="cn-chat-input-command-description min-w-0 flex-1 truncate">
                          Couldn&apos;t load these commands.
                        </span>
                        <span className="cn-chat-input-command-badge ms-auto shrink-0">
                          Retry
                        </span>
                      </div>
                    )
                  if (option.type === "connect")
                    return (
                      <div
                        key={`connect-${option.command.value}`}
                        {...shared}
                        data-slot="chat-input-command-connect"
                        className="cn-chat-input-command cn-chat-input-command-connect flex cursor-pointer items-center"
                      >
                        <span className="cn-chat-input-command-name min-w-0 truncate">
                          Connect {option.command.label ?? option.command.value}
                        </span>
                      </div>
                    )
                  if (option.type === "browse")
                    return (
                      <div
                        key="browse"
                        {...shared}
                        data-slot="chat-input-command-browse"
                        className="cn-chat-input-command flex cursor-pointer items-center"
                      >
                        <span className="cn-chat-input-command-name min-w-0 truncate">
                          {browseLabel}
                        </span>
                      </div>
                    )
                  if (option.type === "choice")
                    return (
                      <div
                        key={option.choice.value}
                        {...shared}
                        data-slot="chat-input-command-choice"
                        className="cn-chat-input-command flex cursor-pointer items-center"
                      >
                        <span className="cn-chat-input-command-name shrink-0">
                          <CommandName
                            name={option.choice.value}
                            query={draft?.query ?? ""}
                          />
                        </span>
                        {option.choice.description && (
                          <span className="cn-chat-input-command-description min-w-0 flex-1 truncate">
                            {option.choice.description}
                          </span>
                        )}
                        {option.choice.badge && (
                          <span className="cn-chat-input-command-badge ms-auto shrink-0">
                            {option.choice.badge}
                          </span>
                        )}
                      </div>
                    )
                  const { command } = option
                  const isDisabled = command.isConnected === false
                  const badge =
                    command.badge ??
                    (isDisabled
                      ? "Not connected"
                      : command.runs
                        ? "Runs"
                        : undefined)
                  return (
                    <div
                      key={command.value}
                      {...shared}
                      aria-disabled={isDisabled || undefined}
                      data-kind={command.kind ?? "command"}
                      data-slot="chat-input-command"
                      className="cn-chat-input-command flex cursor-pointer items-center"
                    >
                      {command.icon && (
                        <span
                          aria-hidden
                          className="cn-chat-input-command-icon flex shrink-0"
                        >
                          {command.icon}
                        </span>
                      )}
                      <span className="cn-chat-input-command-name shrink-0">
                        {/* A mention names a thing, not a command: no sigil. */}
                        {command.target || command.label ? null : sigil}
                        <CommandName
                          name={command.label ?? command.value}
                          query={query}
                        />
                      </span>
                      {command.description && (
                        <span className="cn-chat-input-command-description min-w-0 flex-1 truncate">
                          {command.description}
                        </span>
                      )}
                      {badge && (
                        <span className="cn-chat-input-command-badge ms-auto shrink-0">
                          {badge}
                        </span>
                      )}
                      {command.items && (
                        <span className="cn-chat-input-command-folder ms-auto flex shrink-0 items-center">
                          <span className="sr-only">, folder, Tab to open</span>
                          <IconPlaceholder
                            lucide="ChevronRightIcon"
                            tabler="IconChevronRight"
                            hugeicons="ArrowRight01Icon"
                            phosphor="CaretRightIcon"
                            remixicon="RiArrowRightSLine"
                            aria-hidden
                            className="rtl:rotate-180"
                          />
                        </span>
                      )}
                    </div>
                  )
                })
                if (!section.label)
                  return (
                    <React.Fragment key={sectionIndex}>{rows}</React.Fragment>
                  )
                return (
                  <div
                    key={sectionIndex}
                    role="group"
                    aria-labelledby={labelId}
                    data-slot="chat-input-commands-group"
                  >
                    <div
                      id={labelId}
                      className="cn-chat-input-commands-group-label flex items-center"
                    >
                      {section.label}
                    </div>
                    {rows}
                  </div>
                )
              })}
            </div>
          ) : null}
          {remoteSection?.isLoading && (
            // Outside the listbox: a group there must hold options.
            <div
              role="status"
              data-slot="chat-input-commands-loading"
              className="cn-chat-input-commands-group-label flex items-center"
            >
              {remoteSection.label}
              <Spinner
                aria-label="Loading"
                className="cn-chat-input-commands-spinner"
              />
            </div>
          )}
        </div>,
        getPortalNode(container)
      )}
    </>
  )
}

// Where a tray sits in a `ChatInputTrays` stack: all of it, its first row in
// front of a folded stack, or folded away behind it.
const TrayStackContext = React.createContext<"full" | "front" | "hidden">(
  "full"
)

type ChatInputTrayProps = React.ComponentProps<"div"> & {
  /**
   * How far back it sits: 1 just behind the card (queued messages), 2
   * behind that (background work), 3 furthest back (a goal). Each is inset
   * a little more, so a stack of trays steps back from the card.
   */
  level?: 1 | 2 | 3
}

/**
 * Tucked behind the card's top edge: messages queued for after the reply,
 * work running in the background, the goal the agent works toward. Place
 * trays just before `ChatInput`, furthest back first.
 */
function ChatInputTray({
  className,
  level = 1,
  children,
  ...props
}: ChatInputTrayProps) {
  const place = React.useContext(TrayStackContext)
  if (place === "hidden") return null
  // Folded, the front tray holds only its first row and sits just behind
  // the card, with the stack's edges stepping back from it.
  const isFront = place === "front"
  return (
    <div
      data-slot="chat-input-tray"
      data-level={isFront ? 1 : level}
      className={cn("cn-chat-input-tray relative grid min-w-0", className)}
      {...props}
    >
      {isFront ? React.Children.toArray(children).slice(0, 1) : children}
    </div>
  )
}

type ChatInputTraysProps = React.ComponentProps<"div"> & {
  /** Whether every row shows. Folded by default: the front row, and the rest as edges behind it. */
  expanded?: boolean
  defaultExpanded?: boolean
  onExpandedChange?: (expanded: boolean) => void
}

/**
 * Folds a stack of `ChatInputTray`s. Only the front row shows, the frontmost
 * tray's first, with the other rows peeking out behind it as up to two
 * edges; pressing the edges opens every row, and Show less folds them
 * again. Place it just before `ChatInput`, with the trays inside, furthest
 * back first.
 */
function ChatInputTrays({
  className,
  expanded: expandedProp,
  defaultExpanded = false,
  onExpandedChange,
  children,
  ...props
}: ChatInputTraysProps) {
  const [expandedState, setExpandedState] = React.useState(defaultExpanded)
  const isExpanded = expandedProp ?? expandedState
  const setExpanded = (next: boolean) => {
    if (expandedProp === undefined) setExpandedState(next)
    onExpandedChange?.(next)
  }
  const trays = React.Children.toArray(children).filter((child) =>
    React.isValidElement<{ children?: React.ReactNode }>(child)
  )
  const stack = getChatInputTrayStack({
    rows: trays.map((tray) =>
      React.isValidElement<{ children?: React.ReactNode }>(tray)
        ? React.Children.toArray(tray.props.children).length
        : 0
    ),
    isExpanded,
  })
  const edges = Array.from({ length: stack.edges }, (_, index) =>
    String(stack.edges - index + 1)
  )
  return (
    <div
      data-slot="chat-input-trays"
      data-collapsed={stack.isCollapsed ? "" : undefined}
      className={cn("cn-chat-input-trays grid min-w-0", className)}
      {...props}
    >
      {stack.isCollapsible && !stack.isCollapsed && (
        <button
          type="button"
          aria-expanded
          data-slot="chat-input-trays-less"
          className="cn-chat-input-trays-less flex items-center justify-self-end outline-none"
          onClick={() => setExpanded(false)}
        >
          Show less
          <IconPlaceholder
            lucide="ChevronDownIcon"
            tabler="IconChevronDown"
            hugeicons="ArrowDown01Icon"
            phosphor="CaretDownIcon"
            remixicon="RiArrowDownSLine"
            aria-hidden
          />
        </button>
      )}
      {stack.isCollapsed && (
        <button
          type="button"
          aria-expanded={false}
          aria-label={`Show ${stack.hiddenRows} more`}
          data-slot="chat-input-trays-edges"
          className="cn-chat-input-trays-edges grid cursor-pointer outline-none"
          onClick={() => setExpanded(true)}
        >
          {edges.map((level) => (
            <span
              key={level}
              data-slot="chat-input-tray-edge"
              data-level={level}
              className="cn-chat-input-tray cn-chat-input-tray-edge block"
            />
          ))}
        </button>
      )}
      {trays.map((tray, index) => (
        <TrayStackContext
          key={index}
          value={
            stack.isCollapsed
              ? index === stack.front
                ? "front"
                : "hidden"
              : "full"
          }
        >
          {tray}
        </TrayStackContext>
      ))}
    </div>
  )
}

type ChatInputTrayEntryContextValue = {
  isOpen: boolean
  setOpen: (open: boolean) => void
  contentId: string
}

const ChatInputTrayEntryContext =
  React.createContext<ChatInputTrayEntryContextValue | null>(null)

function useChatInputTrayEntry(part: string) {
  const context = React.useContext(ChatInputTrayEntryContext)
  if (!context)
    throw new ChatInputContextError(`${part}> in <ChatInputTrayEntry`)
  return context
}

type ChatInputTrayEntryProps = React.ComponentProps<"div"> & {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
}

/** A tray row that opens to more: a goal's reason, a task's output. */
function ChatInputTrayEntry({
  className,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  ...props
}: ChatInputTrayEntryProps) {
  const [isOpen, setOpen] = useControllable(openProp, defaultOpen, onOpenChange)
  const contentId = React.useId()
  const context = React.useMemo(
    () => ({ isOpen, setOpen, contentId }),
    [isOpen, setOpen, contentId]
  )
  return (
    <ChatInputTrayEntryContext.Provider value={context}>
      <div
        data-slot="chat-input-tray-entry"
        data-open={isOpen ? "" : undefined}
        className={cn(
          "cn-chat-input-tray-entry group/chat-input-tray-entry min-w-0",
          className
        )}
        {...props}
      />
    </ChatInputTrayEntryContext.Provider>
  )
}

/** One row: an icon, its text, then actions such as Steer or Stop. */
function ChatInputTrayItem({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="chat-input-tray-item"
      className={cn(
        "cn-chat-input-tray-item flex min-w-0 items-center",
        className
      )}
      {...props}
    />
  )
}

/** The text of a row inside a `ChatInputTrayEntry`: a button that opens its content. */
function ChatInputTrayTrigger({
  className,
  children,
  onClick,
  type = "button",
  ...props
}: React.ComponentProps<"button">) {
  const { isOpen, setOpen, contentId } = useChatInputTrayEntry(
    "ChatInputTrayTrigger"
  )
  return (
    <button
      type={type}
      data-slot="chat-input-tray-trigger"
      aria-expanded={isOpen}
      aria-controls={contentId}
      onClick={(event) => {
        onClick?.(event)
        if (!event.defaultPrevented) setOpen(!isOpen)
      }}
      className={cn(
        "cn-chat-input-tray-trigger flex h-full min-w-0 flex-1 items-center text-start outline-none",
        className
      )}
      {...props}
    >
      {children}
      <IconPlaceholder
        lucide="ChevronDownIcon"
        tabler="IconChevronDown"
        hugeicons="ArrowDown01Icon"
        phosphor="CaretDownIcon"
        remixicon="RiArrowDownSLine"
        aria-hidden
        data-slot="chat-input-tray-chevron"
        className="cn-chat-input-tray-chevron shrink-0"
      />
    </button>
  )
}

/** What a `ChatInputTrayEntry` opens to. */
function ChatInputTrayContent({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const { isOpen, contentId } = useChatInputTrayEntry("ChatInputTrayContent")
  return (
    <div
      id={contentId}
      hidden={!isOpen}
      data-slot="chat-input-tray-content"
      className={cn("cn-chat-input-tray-content", className)}
      {...props}
    />
  )
}

/** A quiet reading at the end of a row's text: how long it has run, a goal's status. */
function ChatInputTrayMeta({
  className,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="chat-input-tray-meta"
      className={cn("cn-chat-input-tray-meta shrink-0", className)}
      {...props}
    />
  )
}

export {
  ChatInput,
  ChatInputHeader,
  ChatInputAttachments,
  ChatInputAttachment,
  ChatInputTextarea,
  ChatInputFooter,
  ChatInputTools,
  ChatInputActions,
  ChatInputButton,
  ChatInputSubmit,
  ChatInputMic,
  ChatInputContextMeter,
  ChatInputOptions,
  ChatInputOption,
  ChatInputCommands,
  ChatInputTray,
  ChatInputTrays,
  ChatInputTrayEntry,
  ChatInputTrayItem,
  ChatInputTrayTrigger,
  ChatInputTrayContent,
  ChatInputTrayMeta,
  useChatInput,
  useChatInputState,
  useRotatingPlaceholder,
  useChatInputAttachments,
  reduceChatInputAttachments,
  getChatInputKeyAction,
  getChatInputSendAction,
  getChatInputAttachmentsLayout,
  getChatInputContextLevel,
  getChatInputContextMeterLabel,
  getChatInputMicLabel,
  getChatInputVoiceLevel,
  getChatInputVoiceTheme,
  smoothChatInputVoiceLevel,
  splitChatInputMentions,
  serializeChatInputParts,
  parseChatInputParts,
  findChatInputTrigger,
  applyChatInputPick,
  filterChatInputCommands,
  formatChatInputDuration,
  getChatInputOptionKeyIndex,
  formatTokenCount,
  isChatInputBusy,
  isChatInputReady,
  nextChatInputStacked,
  type ChatInputStatus,
  type ChatInputSubmitKey,
  type ChatInputLayout,
  type ChatInputMicActivity,
  type ChatInputSendAction,
  type ChatInputTrigger,
  type ChatInputCommand,
  type ChatInputCommandArgument,
  type ChatInputCommandChoice,
  type ChatInputMention,
  type ChatInputPart,
  type ChatInputPickedMention,
  type ChatInputAttached,
  type ChatInputApi,
}
