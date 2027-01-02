import * as React from "react"
import {
  ArrowUpIcon,
  AudioLinesIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  FileIcon,
  IconProvider,
  MicIcon,
  MicOffIcon,
  SquareIcon,
  XIcon,
} from "@fabricator-ui/icons-react-native"
import { useComposedRefs } from "@rn-primitives/hooks"
import { cva } from "class-variance-authority"
import { cn } from "cn"
import {
  AccessibilityInfo,
  type GestureResponderEvent,
  Image,
  type LayoutChangeEvent,
  Pressable,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native"
import {
  KeyboardStickyView,
  useKeyboardState,
} from "react-native-keyboard-controller"
import Animated, {
  ReduceMotion,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated"
import Svg, {
  Circle,
  Defs,
  Ellipse,
  RadialGradient,
  Stop,
} from "react-native-svg"
import { useCSSVariable, useResolveClassNames, useUniwind } from "uniwind"

import { isAttachmentThumbnail } from "@/registry/fabricator/shared/lib/attachment-model"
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
} from "@/registry/fabricator/shared/lib/chat-input-commands-model"
import {
  type ChatInputMention,
  type ChatInputPart,
  getChatInputFolder,
  getChatInputPartsText,
  parseChatInputParts,
  removeChatInputMentionCut,
  serializeChatInputParts,
  snapChatInputCaret,
  splitChatInputParts,
} from "@/registry/fabricator/shared/lib/chat-input-mentions-model"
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
} from "@/registry/fabricator/shared/lib/chat-input-model"
import {
  type ChatInputGlowRole,
  type ChatInputMentionTone,
  type ChatInputVoiceColor,
  getChatInputGlowRoles,
  getChatInputKeyboardOffset,
  getChatInputMentionTone,
  getChatInputOneLineHeight,
  getChatInputReturnKey,
  withChatInputAlpha,
} from "@/registry/native/lib/chat-input-native-model"
import { getTouchSlop } from "@/registry/native/lib/density-scale"
import { useFeedback } from "@/registry/native/lib/feedback"
import {
  FluidHoverScrollList,
  useFluidRow,
} from "@/registry/native/lib/fluid-hover"
import { useIconStroke } from "@/registry/native/lib/icon-stroke"
import { useMotion, useSurfaceAnimation } from "@/registry/native/lib/motion"
import { useReducedMotion } from "@/registry/native/lib/motion-policy"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { NO_LAYOUT } from "@/registry/native/lib/overlay-model"
import { PressEffect, usePress } from "@/registry/native/lib/press-wash"
import {
  Attachment,
  AttachmentPreview,
  AttachmentTrigger,
} from "@/registry/native/ui/attachment"
import { Button } from "@/registry/native/ui/button"
import { Spinner } from "@/registry/native/ui/spinner"
import {
  renderTextChildren,
  Text,
  TextClassContext,
  TextStyle,
} from "@/registry/native/ui/text"

// The message box of a chat: a raised pill whose field stacks above its
// controls once the draft wraps (or a large card with the controls under the
// field), whose height eases to what it holds, and one send slot that offers
// voice chat while the draft is empty, sends once there is something to send,
// and stops a reply while one streams. The return key sends; with
// `submitOn="mod-enter"` it adds a line and only the send slot sends.

type TextInputRef = React.ComponentRef<typeof TextInput>

/** A picked file, as Expo's image and document pickers return it. */
type ChatInputFile = {
  uri: string
  name: string
  /** `image/…` gets a preview from `uri`. */
  mimeType?: string
  size?: number
}

/** A file riding along with the next message: `file` is the picked asset. */
type ChatInputAttached = ChatInputAttachedEntry<ChatInputFile>

/** The width under which the pill hides the context meter's reading, as the website's `@max-md`. */
const NARROW_WIDTH = 448

/** How far the mic's icon swells at full voice, as the website's 0.4. */
const MIC_SWELL = 0.4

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

function useLatest<T>(value: T) {
  const ref = React.useRef(value)
  React.useEffect(() => {
    ref.current = value
  }, [value])
  return ref
}

function isPart<Props>(
  child: React.ReactNode,
  part: (props: Props) => React.ReactNode
): child is React.ReactElement<Props> {
  return React.isValidElement(child) && child.type === part
}

/** A mention picked from a menu, with the icon its row showed. */
type ChatInputPickedMention = {
  mention: ChatInputMention
  icon?: React.ReactNode
}

/** What the input shows after a command that takes arguments. */
type ChatInputCommandHint = {
  parts: readonly { label: string; isCurrent: boolean }[]
  /** Why send waits, such as "Type the branch for /deploy". */
  blockedReason: string | null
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
  /** The pill has tools before its field: the field's start inset follows. */
  hasTools: boolean
  /** The input is narrower than the website's `md` container. */
  isNarrow: boolean
  isVoiceActive: boolean
  setVoiceActive: (active: boolean) => void
  /** The live voice level, 0 to 1, on the UI thread. */
  voiceLevel: SharedValue<number>
  attach: ((files: ChatInputFile[]) => void) | undefined
  recall: (() => void) | undefined
  caret: number
  setCaret: (caret: number) => void
  isFocused: boolean
  setFocused: (focused: boolean) => void
  setInvalid: (invalid: boolean) => void
  /** Puts the caret in the field. */
  focus: () => void
  registerField: (field: TextInputRef | null) => void
  /** Replaces the draft and puts the caret at `caret`, keeping focus in the field. */
  replaceValue: (value: string, caret: number) => void
  pendingCaret: number | null
  clearPendingCaret: () => void
  /** A suggestion menu's return key, run before the field's own. */
  registerReturn: (id: string, handler: () => boolean) => () => void
  handleReturn: () => boolean
  submit: () => void
  stop: () => void
  /** A picked command's arguments still to type, shown over the card. */
  commandHint: ChatInputCommandHint | null
  setCommandHint: (hint: ChatInputCommandHint | null) => void
  /** Mentions picked from a menu: their labels in the draft are kept whole and sent as parts. */
  pickedMentions: readonly ChatInputPickedMention[]
  addMention: (picked: ChatInputPickedMention) => void
}

const ChatInputContext = React.createContext<ChatInputContextValue | null>(null)

// The parts read the root through three narrower contexts, so a keystroke
// renders only what reads the draft: the draft and its caret; the state that
// changes now and then (the status, the layout, what send does); and the
// callbacks, which never change.
type ChatInputDraftValue = Pick<
  ChatInputContextValue,
  "value" | "caret" | "isFocused" | "pendingCaret" | "pickedMentions"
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
  | "hasTools"
  | "isNarrow"
  | "isVoiceActive"
  | "voiceLevel"
  | "commandHint"
> & {
  canRecall: boolean
}

type ChatInputActionsValue = Pick<
  ChatInputContextValue,
  | "setValue"
  | "setStacked"
  | "setVoiceActive"
  | "setCaret"
  | "setFocused"
  | "setInvalid"
  | "focus"
  | "registerField"
  | "replaceValue"
  | "clearPendingCaret"
  | "registerReturn"
  | "handleReturn"
  | "submit"
  | "stop"
  | "setCommandHint"
  | "addMention"
> & {
  recall: () => void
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
  const context = React.use(ChatInputContext)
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
  const value = React.use(context)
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

// Where the pill renders its attachments: across the top, or beside send.
// The parts render in both places and keep to the one their layout picks.
const AttachmentsSlotContext = React.createContext<"block" | "inline" | null>(
  null
)

// A tray's buttons are compact, as the website's `[data-slot=chat-input-tray]`.
const TrayContext = React.createContext(false)

/**
 * The empty field's hint: a list of phrases takes turns, each fading out
 * before the next comes in. One phrase, a draft, or Reduce Motion holds it
 * still.
 */
function useRotatingPlaceholder(phrases: readonly string[], isActive: boolean) {
  const [index, setIndex] = React.useState(0)
  const [isFading, setFading] = React.useState(false)
  const isReduced = useReducedMotion()
  const isTurning = isActive && phrases.length > 1 && !isReduced

  React.useEffect(() => {
    if (!isTurning) return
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

/** Reads the app's level every frame onto the UI thread while voice chat is on. */
function useVoiceLevel(level: (() => number) | undefined, isActive: boolean) {
  const shared = useSharedValue(0)
  const levelRef = useLatest(level)
  const hasLevel = level !== undefined
  React.useEffect(() => {
    if (!isActive || !hasLevel) {
      shared.set(0)
      return
    }
    let frame = requestAnimationFrame(function draw() {
      shared.set(Math.min(1, Math.max(0, levelRef.current?.() ?? 0)))
      frame = requestAnimationFrame(draw)
    })
    return () => {
      cancelAnimationFrame(frame)
      shared.set(0)
    }
  }, [hasLevel, isActive, levelRef, shared])
  return shared
}

/**
 * The card's height, easing to what it holds on the move timing. Undefined
 * until the content has been measured once, so the first frame takes its
 * natural height.
 */
function useContentHeight() {
  const motion = useMotion("move")
  const [isMeasured, setMeasured] = React.useState(false)
  const height = useSharedValue(0)
  const onLayout = React.useCallback(
    (event: LayoutChangeEvent) => {
      const next = event.nativeEvent.layout.height
      if (!isMeasured || motion.isOff || motion.isReduced) {
        height.set(next)
        setMeasured(true)
        return
      }
      height.set(
        withTiming(next, {
          duration: motion.enterMs,
          easing: motion.moveEasing,
          reduceMotion: ReduceMotion.Never,
        })
      )
    },
    [height, isMeasured, motion]
  )
  const style = useAnimatedStyle(() =>
    isMeasured ? { height: height.value } : {}
  )
  return { style, onLayout }
}

/**
 * Rides the on-screen keyboard, stopping a gap above it, as the editor's
 * keyboard bar does. How far is measured while the keyboard is down, as the
 * composer's distance from the window's bottom edge, so a home indicator's
 * inset or a tab bar under it isn't lifted twice.
 */
function ChatInputKeyboardRide({ children }: { children?: React.ReactNode }) {
  const isKeyboardVisible = useKeyboardState((state) => state.isVisible)
  const { height: windowHeight } = useWindowDimensions()
  const gap = parseNumber(useCSSVariable("--density-8"), 8)
  const [distance, setDistance] = React.useState(0)
  const ref = React.useRef<React.ComponentRef<typeof View>>(null)
  const measure = React.useCallback(() => {
    if (isKeyboardVisible) return
    ref.current?.measureInWindow((_x, y, _width, height) => {
      setDistance(windowHeight - (y + height))
    })
  }, [isKeyboardVisible, windowHeight])
  React.useEffect(measure, [measure])
  return (
    <KeyboardStickyView
      offset={{
        closed: 0,
        opened: getChatInputKeyboardOffset({ distanceToBottom: distance, gap }),
      }}
    >
      <View ref={ref} onLayout={measure}>
        {children}
      </View>
    </KeyboardStickyView>
  )
}

// The glow's strength for a dark or a light theme.
const GLOW_THEME_CLASSES = {
  dark: cva("cn-chat-input-voice-glow cn-chat-input-voice-glow-dark"),
  light: cva("cn-chat-input-voice-glow cn-chat-input-voice-glow-light"),
}

// Each lobe's colour role, resolved for the gradient.
const GLOW_LOBE_CLASSES: Record<ChatInputGlowRole, () => string> = {
  primary: cva("cn-chat-input-voice-glow-lobe-primary"),
  info: cva("cn-chat-input-voice-glow-lobe-info"),
  success: cva("cn-chat-input-voice-glow-lobe-success"),
  warning: cva("cn-chat-input-voice-glow-lobe-warning"),
  destructive: cva("cn-chat-input-voice-glow-lobe-destructive"),
  foreground: cva("cn-chat-input-voice-glow-lobe-foreground"),
}

// Three lobes along the bottom edge, the centre widest, in the viewBox's units.
const GLOW_LOBES = [
  { cx: 50, rx: 46, ry: 70 },
  { cx: 16, rx: 34, ry: 52 },
  { cx: 84, rx: 34, ry: 52 },
] as const

/**
 * Voice chat's glow on React Native: the website's comes from voice-glow on
 * Web Audio and canvas, so this draws three soft lobes in the colour roles
 * along the card's bottom edge, rising and brightening with the level.
 */
function ChatInputVoiceGlow({
  level,
  color,
  theme,
}: {
  level: SharedValue<number>
  color: ChatInputVoiceColor
  theme: "dark" | "light"
}) {
  const motion = useMotion("move")
  const isStill = motion.isReduced || motion.isOff
  const id = React.useId().replace(/[^a-zA-Z0-9]/g, "")
  const roles = getChatInputGlowRoles(color)
  const centre = useResolveClassNames(GLOW_LOBE_CLASSES[roles[0]]()).color
  const start = useResolveClassNames(GLOW_LOBE_CLASSES[roles[1]]()).color
  const end = useResolveClassNames(GLOW_LOBE_CLASSES[roles[2]]()).color
  const colors = [centre, start, end]
  const style = useAnimatedStyle(() => {
    const value = isStill ? 0.5 : level.value
    return {
      opacity: 0.55 + value * 0.45,
      transform: [{ scaleY: 0.7 + value * 0.5 }],
      transformOrigin: "bottom",
    }
  })
  return (
    <View
      aria-hidden
      pointerEvents="none"
      data-slot="chat-input-voice-glow"
      className={cn(GLOW_THEME_CLASSES[theme](), "absolute inset-0")}
    >
      <Animated.View className="size-full" style={style}>
        <Svg
          width="100%"
          height="100%"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          <Defs>
            {GLOW_LOBES.map((_lobe, index) => (
              <RadialGradient
                key={index}
                id={`${id}-${index}`}
                cx="50%"
                cy="100%"
                rx="50%"
                ry="100%"
              >
                <Stop
                  offset="0"
                  stopColor={
                    typeof colors[index] === "string"
                      ? colors[index]
                      : undefined
                  }
                  stopOpacity={index === 0 ? 0.55 : 0.4}
                />
                <Stop
                  offset="1"
                  stopColor={
                    typeof colors[index] === "string"
                      ? colors[index]
                      : undefined
                  }
                  stopOpacity={0}
                />
              </RadialGradient>
            ))}
          </Defs>
          {GLOW_LOBES.map((lobe, index) => (
            <Ellipse
              key={index}
              cx={lobe.cx}
              cy={100}
              rx={lobe.rx}
              ry={lobe.ry}
              fill={`url(#${id}-${index})`}
            />
          ))}
        </Svg>
      </Animated.View>
    </View>
  )
}

type ChatInputProps = Omit<React.ComponentProps<typeof View>, "children"> & {
  children?: React.ReactNode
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
  /** `mod-enter`: the return key adds a line, and only the send slot sends, for long-form drafts. */
  submitOn?: ChatInputSubmitKey
  /** Something besides the text to send, such as attachments: an empty draft can be sent. */
  hasContent?: boolean
  /** While a reply is on its way, typed text still sends, as a message queued after it. */
  queue?: boolean
  /** An attachment is still uploading: send waits. */
  isUploading?: boolean
  /** Takes files: `useChatInput().attach` hands them here, for a picker of your own. */
  onAttach?: (files: ChatInputFile[]) => void
  /** Takes the last queued message back to edit: `useChatInput().recall` calls it. */
  onRecall?: () => void
  /** Voice chat is on. Controlled. */
  isVoiceActive?: boolean
  defaultVoiceActive?: boolean
  /** With it, an empty input offers voice chat in send's place. */
  onVoiceActiveChange?: (active: boolean) => void
  /** The live voice level, 0 to 1, read every frame: the glow and the microphone follow it. */
  voiceLevel?: () => number
  /** The glow's palette. Default `colorful`. */
  voiceColor?: ChatInputVoiceColor
  /** The glow's light or dark tuning. Default: the theme's. */
  voiceTheme?: "dark" | "light"
  disabled?: boolean
  /** Pinned to the bottom of a screen: it rides the on-screen keyboard. Needs `KeyboardProvider` at the app's root. */
  sticky?: boolean
  /** Reads and replaces the draft from outside, so a screen can leave the draft uncontrolled and still insert into it. */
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
  voiceColor = "colorful",
  voiceTheme,
  disabled = false,
  sticky = false,
  apiRef,
  style,
  onLayout,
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
  const [caret, setCaret] = React.useState(0)
  const [isFocused, setFocused] = React.useState(false)
  const [isInvalid, setInvalid] = React.useState(false)
  const [width, setWidth] = React.useState(0)
  const [pendingCaret, setPendingCaret] = React.useState<number | null>(null)
  const fieldRef = React.useRef<TextInputRef | null>(null)
  const returnHandlers = React.useRef(new Map<string, () => boolean>())
  const height = useContentHeight()
  const level = useVoiceLevel(voiceLevel, isVoiceActive)
  const { theme } = useUniwind()
  const [chatControl, d36, d32, d8, d10] = useCSSVariable([
    "--radius-chat-control",
    "--density-36",
    "--density-32",
    "--density-8",
    "--density-10",
  ])
  // The website's concentric corners: the controls take a corner a
  // step rounder than a Button's (radius.ts), at most half their height; the
  // card is that corner plus the inset around them, 8pt in the pill and 10pt
  // around the large card's 32pt buttons.
  const isPillLayout = layout === "default"
  const inset = isPillLayout ? parseNumber(d8, 8) : parseNumber(d10, 10)
  const controlRadius = Math.min(
    parseNumber(chatControl, 13),
    (isPillLayout ? parseNumber(d36, 36) : parseNumber(d32, 32)) / 2
  )
  const cardRadius = controlRadius + inset
  const corner = React.useMemo(
    () => ({ borderRadius: cardRadius }),
    [cardRadius]
  )

  const registerReturn = React.useCallback(
    (id: string, handler: () => boolean) => {
      const handlers = returnHandlers.current
      handlers.set(id, handler)
      return () => {
        handlers.delete(id)
      }
    },
    []
  )
  const handleReturn = React.useCallback(() => {
    for (const handler of returnHandlers.current.values())
      if (handler()) return true
    return false
  }, [])
  const replaceValue = React.useCallback(
    (next: string, nextCaret: number) => {
      setValue(next)
      setCaret(nextCaret)
      setPendingCaret(nextCaret)
    },
    [setValue]
  )
  const clearPendingCaret = React.useCallback(() => setPendingCaret(null), [])
  const registerField = React.useCallback((field: TextInputRef | null) => {
    fieldRef.current = field
  }, [])
  const focus = React.useCallback(() => fieldRef.current?.focus(), [])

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
  const recall = useStableCallback(() => onRecall?.())

  React.useImperativeHandle(
    apiRef,
    () => ({
      getValue: () => valueRef.current,
      setValue: (next, nextCaret) => {
        valueRef.current = next
        if (nextCaret === undefined) setValue(next)
        else {
          replaceValue(next, nextCaret)
          fieldRef.current?.focus()
        }
      },
      focus: () => fieldRef.current?.focus(),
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
        else {
          replaceValue(text, Math.min(nextCaret, text.length))
          fieldRef.current?.focus()
        }
      },
    }),
    [addMention, getParts, setValue, replaceValue]
  )

  const items = React.Children.toArray(children)
  const menus = items.filter((child) => isPart(child, ChatInputCommands))
  const body = items.filter((child) => !isPart(child, ChatInputCommands))
  const footer = body.find((child) => isPart(child, ChatInputFooter))
  const footerItems = footer
    ? React.Children.toArray(footer.props.children)
    : []
  const tools = footerItems.filter((child) => isPart(child, ChatInputTools))
  const ends = footerItems.filter((child) => !isPart(child, ChatInputTools))
  const fieldIndex = body.findIndex((child) => isPart(child, ChatInputTextarea))
  const isPill = layout === "default" && fieldIndex !== -1
  const stackedRow = useSurfaceAnimation("move", { translateY: -4 })

  const isStackedNow = layout === "default" && isStacked
  const hasTools = tools.length > 0
  const isNarrow = width > 0 && width < NARROW_WIDTH
  const canRecall = onRecall !== undefined
  const draft = React.useMemo<ChatInputDraftValue>(
    () => ({ value, caret, isFocused, pendingCaret, pickedMentions }),
    [value, caret, isFocused, pendingCaret, pickedMentions]
  )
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
      hasTools,
      isNarrow,
      isVoiceActive,
      voiceLevel: level,
      commandHint,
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
      hasTools,
      isNarrow,
      isVoiceActive,
      level,
      commandHint,
      canRecall,
    ]
  )
  const actions = React.useMemo<ChatInputActionsValue>(
    () => ({
      setValue,
      setStacked,
      setVoiceActive,
      setCaret,
      setFocused,
      setInvalid,
      focus,
      registerField,
      replaceValue,
      clearPendingCaret,
      registerReturn,
      handleReturn,
      submit,
      stop,
      setCommandHint,
      addMention,
      recall,
    }),
    [
      setValue,
      setVoiceActive,
      focus,
      registerField,
      replaceValue,
      clearPendingCaret,
      registerReturn,
      handleReturn,
      submit,
      stop,
      addMention,
      recall,
    ]
  )
  // Everything at once, for `useChatInput()` in parts of your own.
  const context = React.useMemo<ChatInputContextValue>(
    () => ({
      ...draft,
      ...state,
      ...actions,
      attach: onAttach,
      recall: canRecall ? actions.recall : undefined,
    }),
    [draft, state, actions, onAttach, canRecall]
  )

  // The pill sets its controls beside the field, and under it once the
  // draft wraps: the footer's groups come out of it, as the website's
  // `display: contents` footer does in its grid.
  let content: React.ReactNode = renderTextChildren(body)
  if (isPill) {
    const isRowStacked = context.isStacked
    const before = body.slice(0, fieldIndex).filter((child) => child !== footer)
    const after = body.slice(fieldIndex + 1).filter((child) => child !== footer)
    const attachments = before.filter((child) =>
      isPart(child, ChatInputAttachments)
    )
    content = (
      <>
        <AttachmentsSlotContext value="block">
          {renderTextChildren(before)}
        </AttachmentsSlotContext>
        <View
          data-stacked={isRowStacked}
          className={cn(
            "flex-row",
            isRowStacked ? "items-end" : "items-center"
          )}
        >
          {isRowStacked ? null : tools}
          {body[fieldIndex]}
          <AttachmentsSlotContext value="inline">
            {isRowStacked ? null : attachments}
          </AttachmentsSlotContext>
          {isRowStacked ? null : ends}
        </View>
        {isRowStacked ? (
          <Animated.View
            entering={stackedRow.entering}
            className="flex-row items-center"
          >
            {tools}
            <View className="flex-1" />
            {ends}
          </Animated.View>
        ) : null}
        {renderTextChildren(after)}
      </>
    )
  }

  const card = (
    <Animated.View
      ref={ref}
      data-slot="chat-input"
      data-layout={layout}
      data-status={status}
      data-stacked={context.isStacked}
      data-voice={isVoiceActive}
      data-focused={isFocused}
      data-invalid={isInvalid}
      data-disabled={disabled}
      aria-disabled={disabled}
      className={cn("cn-chat-input relative", className)}
      style={[corner, height.style, style]}
      onLayout={(event) => {
        setWidth(event.nativeEvent.layout.width)
        onLayout?.(event)
      }}
      {...props}
    >
      {/* A press on the card's bare surface puts the caret in the field. */}
      <Pressable
        accessible={false}
        disabled={disabled}
        onPress={focus}
        data-layout={layout}
        // In the flow, and never pinned to the card: a card whose eased height
        // hasn't landed then takes the content's own height, not none.
        className="cn-chat-input-clip shrink grow justify-end overflow-hidden"
        style={corner}
      >
        {isVoiceActive ? (
          <ChatInputVoiceGlow
            level={level}
            color={voiceColor}
            theme={getChatInputVoiceTheme({
              isDark: theme === "dark",
              theme: voiceTheme,
            })}
          />
        ) : null}
        <View
          data-slot="chat-input-content"
          data-layout={layout}
          onLayout={height.onLayout}
          className="cn-chat-input-content shrink-0"
        >
          {content}
        </View>
      </Pressable>
      {/* A border on the card would sit inside its eased height and clip the
          content, so the invalid edge is drawn over it. */}
      {isInvalid ? (
        <View
          aria-hidden
          pointerEvents="none"
          className="cn-chat-input-invalid absolute inset-0 border"
          style={corner}
        />
      ) : null}
      {menus}
    </Animated.View>
  )

  return (
    <ChatInputContext value={context}>
      <ChatInputActionsContext value={actions}>
        <ChatInputStateContext value={state}>
          <ChatInputDraftContext value={draft}>
            {sticky ? (
              <ChatInputKeyboardRide>{card}</ChatInputKeyboardRide>
            ) : (
              card
            )}
          </ChatInputDraftContext>
        </ChatInputStateContext>
      </ChatInputActionsContext>
    </ChatInputContext>
  )
}

/** Across the card over the field: quoted context, a mode, a reply-to. */
function ChatInputHeader({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  return (
    <View
      data-slot="chat-input-header"
      className={cn(
        "cn-chat-input-header min-w-0 flex-row flex-wrap items-center",
        className
      )}
      {...props}
    >
      {renderTextChildren(children)}
    </View>
  )
}

type ChatInputAttachmentElement = React.ReactElement<{
  name?: string
  src?: string
  type?: string
}>

// The tiles read where their row sits, for their size.
const AttachmentsLayoutContext = React.createContext<
  "large" | "default" | "inline"
>("large")

/**
 * The files riding along with the next message, as `ChatInputAttachment`
 * tiles. Place it before the field: across the large card; in the pill a
 * few images ride beside send.
 */
function ChatInputAttachments({
  className,
  children,
  "aria-label": ariaLabel = "Attachments",
  ...props
}: React.ComponentProps<typeof View>) {
  const { layout, isStacked } = usePart(
    ChatInputStateContext,
    "ChatInputAttachments"
  )
  const slot = React.use(AttachmentsSlotContext)
  const items = React.Children.toArray(children).filter(
    (child): child is ChatInputAttachmentElement =>
      React.isValidElement<{ name?: string; src?: string; type?: string }>(
        child
      )
  )
  if (items.length === 0) return null
  const placement = getChatInputAttachmentsLayout({
    layout,
    isStacked,
    items: items.map((item) => ({
      isImage: isAttachmentThumbnail({
        name: item.props.name ?? "",
        src: item.props.src,
        type: item.props.type ?? (item.props.src ? "image/*" : undefined),
      }),
    })),
  })
  if (slot !== null && (slot === "inline") !== (placement === "inline"))
    return null

  // Every tile opens the full-screen preview, which pages through them all.
  return (
    <AttachmentsLayoutContext value={placement}>
      <AttachmentPreview>
        <View
          role="list"
          data-slot="chat-input-attachments"
          data-layout={placement}
          aria-label={ariaLabel}
          className={cn(
            "cn-chat-input-attachments min-w-0 flex-row",
            placement === "inline" ? "items-center" : "flex-wrap",
            className
          )}
          {...props}
        >
          {children}
        </View>
      </AttachmentPreview>
    </AttachmentsLayoutContext>
  )
}

/**
 * The files riding along with a draft: what to render as
 * `ChatInputAttachment`s, and `attach` for the root's `onAttach` and your own
 * picker (expo-image-picker's or expo-document-picker's assets fit
 * `ChatInputFile`). Images preview from their URI. With `upload`, each file
 * waits for it; a rejected upload drops the file and reports the error.
 */
function useChatInputAttachments({
  initial = [],
  upload,
}: {
  initial?: ChatInputAttached[]
  /** Resolving to an address keeps it as the entry's `url`. */
  upload?: (file: ChatInputFile) => Promise<unknown>
} = {}) {
  const [attachments, dispatch] = React.useReducer(
    reduceChatInputAttachments<ChatInputAttached>,
    initial
  )
  const count = React.useRef(0)

  // Stable, so passing them on (`onAttach={files.attach}`) never renders
  // a memoised part.
  const remove = React.useCallback(
    (id: string) => dispatch({ type: "remove", id }),
    []
  )

  const attach = useStableCallback((files: ChatInputFile[]) => {
    const added = files.map((file) => {
      count.current += 1
      return {
        id: `${Date.now().toString(36)}-${count.current}`,
        name: file.name,
        // Images preview in the tile; every file opens in the preview.
        src: file.uri,
        type: file.mimeType,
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
          dispatch({ type: "remove", id: entry.id })
          // The global handler reports it, as the website's reportError does.
          setTimeout(() => {
            throw error
          })
        }
      )
  })

  const clear = React.useCallback(() => dispatch({ type: "clear" }), [])
  const take = useStableCallback(() => {
    dispatch({ type: "clear" })
    return attachments
  })
  const restore = React.useCallback(
    (entries: readonly ChatInputAttached[]) =>
      dispatch({ type: "add", entries: [...entries] }),
    []
  )

  return {
    attachments,
    attach,
    remove,
    clear,
    /** Empties the draft's files into a message. */
    take,
    /** Puts files back, such as a queued message's. */
    restore,
    /** For the root's `hasContent`: files send without text. */
    hasContent: attachments.length > 0,
    /** For the root's `isUploading`: send waits while one uploads. */
    isUploading: attachments.some((entry) => entry.isUploading),
  }
}

// The website's `opacity-50` on an image still uploading.
const UPLOADING_OPACITY = 0.5

const chatInputAttachmentTileVariants = cva(
  "cn-chat-input-attachment-tile relative flex-row items-center overflow-hidden"
)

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
}: Omit<React.ComponentProps<typeof View>, "children"> & {
  /** The file's name: the image's label, and the chip's text for a file. */
  name: string
  /**
   * The file's URI. An image's shows in the tile; any file's opens in the
   * full-screen preview. Without one, the tile is a file chip.
   */
  src?: string
  /** The MIME type, which picks the chip's icon and the preview. */
  type?: string
  /** In bytes, shown in the preview. */
  size?: number
  /** Dims the preview and spins over it. */
  isUploading?: boolean
  /** Shows a remove button on the tile's corner. */
  onRemove?: () => void
  /** Content for a tile of your own, such as a lightbox trigger around the image. */
  children?: React.ReactNode
}) {
  const placement = React.use(AttachmentsLayoutContext)
  const feedback = useFeedback()
  const label = name || "Pasted file"
  const file = { name, src, type: type ?? (src ? "image/*" : undefined), size }
  const kind = isAttachmentThumbnail(file) ? "image" : "file"
  const imageSrc = kind === "image" ? src : undefined
  const enter = useSurfaceAnimation("move", { translateY: 4 })
  const motion = useMotion("move")
  const opacity = useSharedValue(isUploading ? UPLOADING_OPACITY : 1)
  React.useEffect(() => {
    opacity.set(
      withTiming(isUploading ? UPLOADING_OPACITY : 1, {
        duration: motion.enterMs,
        easing: motion.moveEasing,
        reduceMotion: ReduceMotion.Never,
      })
    )
  }, [isUploading, motion, opacity])
  const imageStyle = useAnimatedStyle(() => ({ opacity: opacity.value }))
  const [removeSize, removeIcon, removeIconInline] = useCSSVariable([
    "--density-20",
    "--density-icon-14",
    "--density-icon-12",
  ])
  const removeSlop = getTouchSlop(parseNumber(removeSize, 20))
  const isInline = placement === "inline"

  return (
    <Animated.View
      role="listitem"
      entering={enter.entering}
      data-slot="chat-input-attachment"
      data-kind={kind}
      data-layout={placement}
      data-uploading={isUploading}
      aria-busy={isUploading}
      className={cn("cn-chat-input-attachment relative shrink-0", className)}
      {...props}
    >
      {/* An Attachment without a box of its own, so the tile opens the
          preview around the list. */}
      <Attachment file={file} style={NO_LAYOUT}>
        <View
          data-slot="chat-input-attachment-tile"
          data-kind={kind}
          data-layout={placement}
          className={chatInputAttachmentTileVariants()}
        >
          {children ??
            (imageSrc ? (
              <Animated.View className="size-full" style={imageStyle}>
                <Image
                  source={{ uri: imageSrc }}
                  accessibilityLabel={label}
                  resizeMode="cover"
                  className="cn-chat-input-attachment-image size-full"
                />
              </Animated.View>
            ) : (
              <>
                <TextStyle className="cn-chat-input-attachment-icon">
                  <FileIcon aria-hidden />
                </TextStyle>
                <Text
                  numberOfLines={1}
                  className="cn-chat-input-attachment-name min-w-0 shrink"
                >
                  {label}
                </Text>
              </>
            ))}
          {isUploading ? (
            <View className="absolute inset-0 items-center justify-center">
              <Spinner aria-label={`Uploading ${label}`} />
            </View>
          ) : children === undefined ? (
            <AttachmentTrigger aria-label={`Open ${label}`} />
          ) : null}
        </View>
      </Attachment>
      {onRemove && !isUploading ? (
        <Pressable
          role="button"
          data-slot="chat-input-attachment-remove"
          data-layout={placement}
          aria-label={`Remove ${label}`}
          hitSlop={removeSlop}
          onPress={() => {
            feedback("tap")
            onRemove()
          }}
          className="cn-chat-input-attachment-remove absolute items-center justify-center"
        >
          <TextStyle className="cn-chat-input-attachment-remove-text">
            <XIcon
              aria-hidden
              size={
                isInline
                  ? parseNumber(removeIconInline, 12)
                  : parseNumber(removeIcon, 14)
              }
            />
          </TextStyle>
        </Pressable>
      ) : null}
    </Animated.View>
  )
}

// A mention's tint, by its sigil.
const MENTION_CLASSES: Record<ChatInputMentionTone, () => string> = {
  file: cva("cn-chat-input-mention cn-chat-input-mention-file"),
  skill: cva("cn-chat-input-mention cn-chat-input-mention-skill"),
  artifact: cva("cn-chat-input-mention cn-chat-input-mention-artifact"),
  card: cva("cn-chat-input-mention cn-chat-input-mention-card"),
  other: cva("cn-chat-input-mention cn-chat-input-mention-other"),
}

const chatInputMeasureVariants = cva("cn-chat-input-measure")

// A picked mention drawn as one piece, its sigil's tint behind it.
const chatInputChipVariants = cva("cn-chat-input-chip")

type ChatInputTextareaProps = Omit<
  React.ComponentProps<typeof TextInput>,
  "value" | "defaultValue" | "placeholder"
> & {
  /** The empty field's hint. A list takes turns, one phrase every few seconds. */
  placeholder?: string | readonly string[]
  /** Sigils, such as `["@", "/"]`, whose mentions are drawn tinted as you type. */
  mentions?: readonly string[]
  /** Which mentions to tint, such as the names of real skills. Default: all of them. */
  isKnownMention?: (mention: string) => boolean
  /** Mentions picked from a menu read as chips, and backspace takes each one whole. */
  mentionChips?: boolean
  "aria-invalid"?: boolean
}

function ChatInputTextarea({
  className,
  ref,
  onChangeText,
  onSelectionChange,
  onFocus,
  onBlur,
  onSubmitEditing,
  onKeyPress,
  onLayout,
  placeholder = "",
  mentions,
  isKnownMention,
  mentionChips = false,
  "aria-label": ariaLabel = "Message",
  "aria-invalid": isInvalid = false,
  ...props
}: ChatInputTextareaProps) {
  const { value, pendingCaret, pickedMentions } = usePart(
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
    hasTools,
    canRecall,
  } = usePart(ChatInputStateContext, "ChatInputTextarea")
  const {
    setValue,
    setStacked,
    recall,
    setCaret,
    setFocused,
    setInvalid,
    registerField,
    clearPendingCaret,
    handleReturn,
    submit,
    stop,
    replaceValue,
  } = usePart(ChatInputActionsContext, "ChatInputTextarea")
  const composedRef = useComposedRefs(ref, registerField)
  const hint = useRotatingPlaceholder(
    typeof placeholder === "string" ? [placeholder] : placeholder,
    value === ""
  )
  const segments = React.useMemo(
    () =>
      mentions ? splitChatInputMentions(value, mentions, isKnownMention) : null,
    [mentions, value, isKnownMention]
  )
  // Picked mentions as chips: each label tinted as one piece, kept whole.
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
  const previousCaret = React.useRef(0)
  const skillColor = useCSSVariable("--syntax-keyword")
  const skillTint = typeof skillColor === "string" ? skillColor : undefined
  const renderSegment = (
    segment: { text: string; sigil?: string },
    key: string
  ) => {
    if (!segment.sigil)
      return (
        <Text key={key} className="cn-chat-input-segment">
          {segment.text}
        </Text>
      )
    const tone = getChatInputMentionTone(segment.sigil)
    return (
      <Text
        key={key}
        data-slot="chat-input-mention"
        data-sigil={segment.sigil}
        className={MENTION_CLASSES[tone]()}
        style={
          tone === "skill" && skillTint
            ? {
                color: skillTint,
                backgroundColor: withChatInputAlpha(skillTint, 0.15),
              }
            : undefined
        }
      >
        {segment.text}
      </Text>
    )
  }
  const renderSegments = (text: string, key: string) =>
    mentions
      ? splitChatInputMentions(text, mentions, isKnownMention).map(
          (segment, index) => renderSegment(segment, `${key}-${index}`)
        )
      : [
          <Text key={key} className="cn-chat-input-segment">
            {text}
          </Text>,
        ]
  const returnKey = getChatInputReturnKey(submitOn)
  const isPill = layout === "default"
  const [insetToken, lineToken] = useCSSVariable([
    "--density-14",
    "--type-base-leading",
  ])
  // The pill's own padding is the 14-step above and below its text.
  const oneLine = getChatInputOneLineHeight({
    lineHeight: parseNumber(lineToken, 24),
    paddingTop: parseNumber(insetToken, 14),
    paddingBottom: parseNumber(insetToken, 14),
  })
  const isOneLine = isPill && !isStacked && value === ""

  React.useEffect(() => {
    setInvalid(isInvalid)
  }, [isInvalid, setInvalid])

  // An empty draft never stacks (the shared rule's first case). Sending
  // clears the field without changing its layout, so no measurement would
  // ask again.
  React.useEffect(() => {
    if (value === "") setStacked(false)
  }, [value, setStacked])

  // A pick from a suggestion menu places the caret once its text is in,
  // then lets the field own its selection again.
  React.useEffect(() => {
    if (pendingCaret === null) return
    const frame = requestAnimationFrame(clearPendingCaret)
    return () => cancelAnimationFrame(frame)
  }, [pendingCaret, clearPendingCaret])

  // The pill's field stacks once the draft wraps beside its controls: the
  // field's height against one line's, and the draft's width on one line
  // (an unseen copy measures it) against the room the field had there.
  const measures = React.useRef({
    fieldWidth: 0,
    lineWidth: 0,
    oneLine: 0,
    inlineWidth: 0,
  })
  const lastFlip = React.useRef<string | null>(null)
  const decide = () => {
    if (!isPill) return
    const current = measures.current
    if (!isStacked) current.inlineWidth = current.fieldWidth
    if (current.oneLine === 0 || current.inlineWidth === 0) return
    const next = nextChatInputStacked({
      stacked: isStacked,
      value,
      // By width, not height: a Text and a TextInput give the same font
      // different line heights, so the one-line copy can't say how tall one
      // line of the field is. Both have the field's side padding.
      wraps:
        value.includes("\n") || current.lineWidth + 2 > current.inlineWidth,
      lineWidth: current.lineWidth,
      inlineWidth: current.inlineWidth,
    })
    if (next === isStacked) return
    // One flip per draft and width: a measurement that disagrees with itself
    // after the flip can never bounce the layout back and forth.
    const flip = `${current.inlineWidth}:${value}`
    if (lastFlip.current === flip) return
    lastFlip.current = flip
    setStacked(next)
  }

  return (
    <View
      data-slot="chat-input-field"
      data-layout={layout}
      data-stacked={isStacked}
      // In the pill's row it takes the room beside the controls; in the large
      // card's column a flex-1 would collapse it to nothing.
      className={cn(
        "cn-chat-input-field min-w-0",
        isPill ? "flex-1" : undefined
      )}
    >
      {isPill ? (
        <View
          aria-hidden
          pointerEvents="none"
          className="absolute start-0 top-0 w-[10000px] items-start opacity-0"
        >
          <Text
            numberOfLines={1}
            data-tools={hasTools}
            className={chatInputMeasureVariants()}
            onLayout={(event) => {
              measures.current.lineWidth = event.nativeEvent.layout.width
              measures.current.oneLine = event.nativeEvent.layout.height
              decide()
            }}
          >
            {value.split("\n")[0] || " "}
          </Text>
        </View>
      ) : null}
      <TextInput
        ref={composedRef}
        data-slot="chat-input-textarea"
        data-layout={layout}
        data-stacked={isStacked}
        data-tools={hasTools}
        data-invalid={isInvalid}
        aria-label={ariaLabel}
        aria-invalid={isInvalid}
        aria-disabled={disabled}
        editable={!disabled}
        multiline
        scrollEnabled
        textAlignVertical="top"
        placeholder={hint.text}
        placeholderTextColorClassName={
          hint.isFading ? "accent-transparent" : "accent-muted-foreground"
        }
        selectionColorClassName="accent-primary"
        returnKeyType={returnKey.returnKeyType}
        submitBehavior={returnKey.submitBehavior}
        enterKeyHint={submitOn === "enter" ? "send" : "enter"}
        selection={
          pendingCaret === null
            ? undefined
            : { start: pendingCaret, end: pendingCaret }
        }
        value={segments || hasChips ? undefined : value}
        onChangeText={(text) => {
          // The draft waits as it is until the message is accepted.
          if (isSending) return
          onChangeText?.(text)
          // A backspace or cut into a chip takes the whole chip instead.
          const whole = hasChips
            ? removeChatInputMentionCut(value, text, chipMentions)
            : null
          setValue(text)
          // The field drops a draft set while it reports a change, so the
          // whole chip goes a frame later, as a menu's pick does.
          if (whole)
            requestAnimationFrame(() => replaceValue(whole.text, whole.caret))
        }}
        onSelectionChange={(event) => {
          onSelectionChange?.(event)
          const { start, end } = event.nativeEvent.selection
          // A caret can't rest inside a chip: it moves on to the edge it was
          // heading for.
          const snapped =
            hasChips && start === end
              ? snapChatInputCaret(
                  value,
                  start,
                  previousCaret.current,
                  chipMentions
                )
              : start
          previousCaret.current = snapped
          if (snapped !== start) replaceValue(value, snapped)
          else setCaret(start)
        }}
        onFocus={(event) => {
          onFocus?.(event)
          setFocused(true)
        }}
        onBlur={(event) => {
          onBlur?.(event)
          setFocused(false)
        }}
        onSubmitEditing={(event) => {
          onSubmitEditing?.(event)
          if (handleReturn()) return
          submit()
        }}
        onKeyPress={(event) => {
          onKeyPress?.(event)
          // A hardware keyboard's Escape stops a reply and ↑ in an empty
          // field recalls, where the platform reports those keys.
          const action = getChatInputKeyAction(
            {
              key: event.nativeEvent.key,
              shiftKey: false,
              metaKey: false,
              ctrlKey: false,
              altKey: false,
              isComposing: false,
            },
            { submitOn, isEmpty: value === "" }
          )
          if (action === "stop" && isBusy) stop()
          else if (action === "recall" && canRecall) recall()
        }}
        onLayout={(event) => {
          onLayout?.(event)
          measures.current.fieldWidth = event.nativeEvent.layout.width
          decide()
        }}
        className={cn(
          "cn-chat-input-textarea w-full min-w-0 bg-transparent",
          className
        )}
        {...props}
        style={[props.style, isOneLine ? { maxHeight: oneLine } : undefined]}
      >
        {hasChips && chipParts
          ? chipParts.flatMap((part, index) => {
              if (part.type === "text")
                return renderSegments(part.text, `text-${index}`)
              const sigil = part.label.charAt(0)
              const tone = getChatInputMentionTone(sigil)
              return [
                <Text
                  key={`chip-${index}`}
                  data-slot="chat-input-mention-chip"
                  data-sigil={sigil}
                  className={cn(
                    MENTION_CLASSES[tone](),
                    chatInputChipVariants()
                  )}
                >
                  {part.label}
                </Text>,
              ]
            })
          : segments
            ? segments.map((segment, index) =>
                renderSegment(segment, String(index))
              )
            : null}
      </TextInput>
    </View>
  )
}

/** The row under the field in the large card. In the pill its two groups sit beside the field. */
function ChatInputFooter({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  return (
    <View
      data-slot="chat-input-footer"
      className={cn(
        "cn-chat-input-footer min-w-0 flex-row items-center",
        className
      )}
      {...props}
    >
      {renderTextChildren(children)}
    </View>
  )
}

/** Controls at the start: add, attach, permissions, modes. */
function ChatInputTools({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  const { layout, isStacked } = usePart(ChatInputStateContext, "ChatInputTools")
  return (
    <View
      data-slot="chat-input-tools"
      data-layout={layout}
      data-stacked={isStacked}
      className={cn(
        "cn-chat-input-tools min-w-0 shrink flex-row items-center",
        layout === "large" ? "me-auto" : undefined,
        className
      )}
      {...props}
    >
      {renderTextChildren(children)}
    </View>
  )
}

/** Controls at the end: the context meter, the model, the microphone, send. */
function ChatInputActions({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  const { layout, isStacked } = usePart(
    ChatInputStateContext,
    "ChatInputActions"
  )
  return (
    <View
      data-slot="chat-input-actions"
      data-layout={layout}
      data-stacked={isStacked}
      className={cn(
        "cn-chat-input-actions min-w-0 flex-row items-center",
        layout === "large" ? "ms-auto" : undefined,
        className
      )}
      {...props}
    >
      {renderTextChildren(children)}
    </View>
  )
}

type ChatInputButtonProps = React.ComponentProps<typeof Button>

const chatInputButtonTrayTextVariants = cva("cn-chat-input-button-text-tray")

// The pressed wash follows the button's corners where it sits.
const WASH_CLASSES = {
  pill: cva("cn-chat-input-button-wash cn-chat-input-button-wash-pill"),
  card: cva("cn-chat-input-button-wash"),
  inside: cva("cn-chat-input-button-wash cn-chat-input-button-wash-card"),
  tray: cva("cn-chat-input-button-wash cn-chat-input-button-wash-tray"),
}

/**
 * A label beside the icon makes a pill, as the website's `has-[>span]`; so
 * does anything else beside it (an effort meter, a chevron), or the square
 * would squeeze them over one another.
 */
function hasLabel(children: React.ReactNode) {
  const parts = React.Children.toArray(children)
  return (
    parts.length > 1 ||
    parts.some(
      (child) =>
        typeof child === "string" ||
        typeof child === "number" ||
        isPart(child, Text)
    )
  )
}

/**
 * Where a footer button sits and its shape, for its size, corners and the
 * touch target around it: round in the pill, 32pt squares in the large card
 * and popovers, compact in a tray; a label makes it a pill. The website reads
 * these from its ancestors and children; React Native passes them as props.
 */
function useChatInputButtonPlace(
  size: ChatInputButtonProps["size"],
  isLabelled: boolean
) {
  const layout = React.use(ChatInputStateContext)?.layout
  const isTray = React.use(TrayContext)
  const [d24, d32, d36, icon14] = useCSSVariable([
    "--density-24",
    "--density-32",
    "--density-36",
    "--density-icon-14",
  ])
  const place = isTray ? "tray" : layout === "default" ? "pill" : "card"
  // In the large card the corner is the card's; in a popover, a Button's.
  const isInside = layout !== undefined
  const shape = size !== "icon" ? "sized" : isLabelled ? "pill" : "square"
  const height =
    place === "tray"
      ? parseNumber(d24, 24)
      : place === "pill"
        ? parseNumber(d36, 36)
        : parseNumber(d32, 32)
  return {
    isTray,
    iconSize: parseNumber(icon14, 14),
    data: { "data-place": place, "data-shape": shape, "data-inside": isInside },
    washClassName:
      WASH_CLASSES[place === "card" && isInside ? "inside" : place](),
    // A size you pass keeps the Button's own height and touch target.
    hitSlop: shape === "sized" ? undefined : getTouchSlop(height),
  }
}

/**
 * A ghost button for the footer. Just an icon, it is square (round in the
 * pill); with a label it is a pill.
 */
function ChatInputButton({
  className,
  variant = "ghost",
  size = "icon",
  children,
  hitSlop,
  ...props
}: ChatInputButtonProps & {
  /** A toggle that's on holds the active fill, as the website's `aria-pressed`. */
  "data-pressed"?: boolean
}) {
  const isLabelled = hasLabel(children)
  const place = useChatInputButtonPlace(size, isLabelled)
  // A label stays on one line, as the website's `whitespace-nowrap`: in a
  // crowded footer it would wrap a word at a time and push the row taller.
  const content = isLabelled
    ? React.Children.map(children, (child) =>
        isPart(child, Text) && child.props.numberOfLines === undefined
          ? React.cloneElement(child, { numberOfLines: 1 })
          : child
      )
    : children
  return (
    <Button
      data-slot="chat-input-button"
      data-variant={variant}
      data-size={size}
      {...place.data}
      variant={variant}
      size={size}
      hitSlop={hitSlop ?? place.hitSlop}
      washClassName={place.washClassName}
      className={cn("cn-chat-input-button", className)}
      {...props}
    >
      <TextStyle
        className={place.isTray ? chatInputButtonTrayTextVariants() : undefined}
      >
        {place.isTray ? (
          <IconProvider size={place.iconSize}>
            {renderTextChildren(content)}
          </IconProvider>
        ) : (
          renderTextChildren(content)
        )}
      </TextStyle>
    </Button>
  )
}

/** One of the send slot's glyphs: they share a cell and trade places with a fade and a scale from 60%, with no travel. */
function SubmitGlyph({
  isShown,
  scale = 1,
  className,
  children,
  ...props
}: Omit<React.ComponentProps<typeof Animated.View>, "children"> & {
  isShown: boolean
  /** Its size while shown, as a share of its own. */
  scale?: number
  children?: React.ReactNode
}) {
  const motion = useMotion("feedback")
  const progress = useSharedValue(isShown ? 1 : 0)
  React.useEffect(() => {
    progress.set(
      withTiming(isShown ? 1 : 0, {
        duration: motion.isOff ? 0 : motion.enterMs,
        easing: motion.feedbackEasing,
        reduceMotion: ReduceMotion.Never,
      })
    )
  }, [isShown, motion, progress])
  const isStill = motion.isReduced
  const style = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [
      { scale: isStill ? scale : (0.6 + progress.value * 0.4) * scale },
    ],
  }))
  return (
    <Animated.View
      aria-hidden
      pointerEvents="none"
      className={cn("absolute items-center justify-center", className)}
      style={style}
      {...props}
    >
      {children}
    </Animated.View>
  )
}

// Nothing to send, or an upload on its way: the glyph is muted on the
// secondary fill.
const chatInputSubmitMutedVariants = cva("cn-chat-input-submit-text-muted")

/** The stop square is filled with the button's text colour. */
function StopSquare() {
  const inherited = React.use(TextClassContext)
  const { color } = useResolveClassNames(inherited ?? "")
  const size = parseNumber(useCSSVariable("--density-icon-14"), 14)
  const fill = typeof color === "string" ? color : undefined
  return <SquareIcon size={size} fill={fill} />
}

/**
 * The send slot. Empty with voice chat available, it starts voice chat (and
 * ends it while it's on); with a draft it sends, or queues while a reply
 * runs; while a reply streams into an empty input it's a stop square, and
 * spins while one is on its way that it can't stop.
 */
function ChatInputSubmit({
  className,
  children,
  variant,
  size = "icon",
  onPress,
  hitSlop,
  "aria-label": ariaLabel,
  ...props
}: ChatInputButtonProps) {
  const { sendAction, disabled, isVoiceActive, commandHint } = usePart(
    ChatInputStateContext,
    "ChatInputSubmit"
  )
  const { setVoiceActive, submit, stop } = usePart(
    ChatInputActionsContext,
    "ChatInputSubmit"
  )
  const blockedReason = commandHint?.blockedReason ?? null
  const place = useChatInputButtonPlace(size, false)
  const isVoiceEnd = sendAction === "voice" && isVoiceActive
  const label = ariaLabel ?? getChatInputSendLabel(sendAction, isVoiceActive)
  const isSubmit = sendAction === "send" || sendAction === "queue"
  const isBlocked = isSubmit && blockedReason !== null
  const resolvedVariant =
    variant ??
    (isChatInputSendLit(sendAction) && !isBlocked ? "default" : "secondary")
  const isDisabled =
    disabled || isChatInputSendDisabled(sendAction) || isBlocked
  const icon = parseNumber(useCSSVariable("--density-icon-16"), 16)
  // On the fill the line glyphs draw a quarter unit heavier, as the website's.
  const stroke = useIconStroke(resolvedVariant === "default")

  return (
    <Button
      data-slot="chat-input-submit"
      data-state={sendAction}
      data-voice={isVoiceEnd}
      data-variant={resolvedVariant}
      data-size={size}
      {...place.data}
      data-sound={
        sendAction === "voice"
          ? isVoiceActive
            ? "unlatch"
            : "latch"
          : undefined
      }
      variant={resolvedVariant}
      size={size}
      disabled={isDisabled}
      aria-label={label}
      accessibilityHint={isBlocked ? (blockedReason ?? undefined) : undefined}
      aria-busy={sendAction === "busy" || sendAction === "uploading"}
      aria-selected={sendAction === "voice" ? isVoiceActive : undefined}
      hitSlop={hitSlop ?? place.hitSlop}
      washClassName={place.washClassName}
      onPress={(event: GestureResponderEvent) => {
        onPress?.(event)
        if (event.defaultPrevented) return
        if (sendAction === "stop") stop()
        else if (sendAction === "voice") setVoiceActive(!isVoiceActive)
        else submit()
      }}
      className={cn("cn-chat-input-submit", className)}
      {...props}
    >
      {children ?? (
        <TextStyle
          className={
            sendAction === "idle" || sendAction === "uploading"
              ? chatInputSubmitMutedVariants()
              : undefined
          }
        >
          <IconProvider strokeWidth={stroke}>
            <View
              className="items-center justify-center"
              style={{ width: icon, height: icon }}
            >
              <SubmitGlyph
                data-slot="chat-input-submit-send"
                isShown={
                  sendAction === "send" ||
                  sendAction === "queue" ||
                  sendAction === "idle" ||
                  sendAction === "uploading"
                }
                className="cn-chat-input-submit-send"
              >
                <ArrowUpIcon />
              </SubmitGlyph>
              <SubmitGlyph
                data-slot="chat-input-submit-voice"
                isShown={sendAction === "voice" && !isVoiceActive}
                className="cn-chat-input-submit-voice"
              >
                <AudioLinesIcon />
              </SubmitGlyph>
              <SubmitGlyph
                data-slot="chat-input-submit-end"
                isShown={isVoiceEnd}
                className="cn-chat-input-submit-end"
              >
                <XIcon />
              </SubmitGlyph>
              <SubmitGlyph
                data-slot="chat-input-submit-spinner"
                isShown={sendAction === "busy"}
                className="cn-chat-input-submit-spinner"
              >
                <Spinner
                  aria-hidden
                  size={icon}
                  // Every glyph stays mounted; the hidden one needn't turn.
                  animated={sendAction === "busy"}
                />
              </SubmitGlyph>
              <SubmitGlyph
                data-slot="chat-input-submit-stop"
                isShown={sendAction === "stop"}
                scale={0.75}
                className="cn-chat-input-submit-stop"
              >
                <StopSquare />
              </SubmitGlyph>
            </View>
          </IconProvider>
        </TextStyle>
      )}
    </Button>
  )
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
  hitSlop,
  "aria-label": ariaLabel,
  ...props
}: Omit<ChatInputButtonProps, "children"> & {
  /** What the microphone is doing. */
  activity: ChatInputMicActivity
}) {
  const { isVoiceActive, voiceLevel } = usePart(
    ChatInputStateContext,
    "ChatInputMic"
  )
  const place = useChatInputButtonPlace(size, false)
  const motion = useMotion("feedback")
  const isLive =
    isChatInputMicLive(activity) && !motion.isReduced && !motion.isOff
  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ scale: isLive ? 1 + voiceLevel.value * MIC_SWELL : 1 }],
  }))
  if (!isVoiceActive) return null
  const label = ariaLabel ?? getChatInputMicLabel(activity)

  return (
    <Button
      data-slot="chat-input-mic"
      data-activity={activity}
      data-variant={variant}
      data-size={size}
      {...place.data}
      data-sound={
        activity === "speaking"
          ? undefined
          : activity === "muted"
            ? "unlatch"
            : "latch"
      }
      variant={variant}
      size={size}
      aria-label={label}
      aria-selected={activity === "muted"}
      hitSlop={hitSlop ?? place.hitSlop}
      washClassName={place.washClassName}
      className={cn("cn-chat-input-button cn-chat-input-mic", className)}
      {...props}
    >
      <Animated.View
        aria-hidden
        className="cn-chat-input-mic-icon items-center justify-center"
        style={iconStyle}
      >
        {activity === "transcribing" ? (
          <Spinner aria-hidden />
        ) : activity === "speaking" ? (
          <AudioLinesIcon />
        ) : activity === "muted" ? (
          <MicOffIcon />
        ) : (
          <MicIcon />
        )}
      </Animated.View>
    </Button>
  )
}

// The ring's colour for how full the context is.
const RING_CLASSES = {
  calm: cva(
    "cn-chat-input-context-meter-ring cn-chat-input-context-meter-ring-calm"
  ),
  high: cva(
    "cn-chat-input-context-meter-ring cn-chat-input-context-meter-ring-high"
  ),
  full: cva(
    "cn-chat-input-context-meter-ring cn-chat-input-context-meter-ring-full"
  ),
}

const chatInputContextMeterTrackVariants = cva(
  "cn-chat-input-context-meter-track"
)

// The ring in the website's 14-unit viewBox.
const RING_RADIUS = 5.25
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS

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
  hitSlop,
  "aria-label": ariaLabel,
  ...props
}: Omit<ChatInputButtonProps, "value" | "children"> & {
  /** How full the context is, 0 to 1. */
  value: number
  /** The reading beside the ring, hidden in a narrow input. Default: the percentage. */
  label?: React.ReactNode
}) {
  const isNarrow = React.use(ChatInputStateContext)?.isNarrow ?? false
  const isLabelled = !isNarrow
  const place = useChatInputButtonPlace(size, isLabelled)
  const fraction = Math.min(1, Math.max(0, value))
  const percent = `${Math.round(fraction * 100)}%`
  const level = getChatInputContextLevel(fraction)
  const ring = useResolveClassNames(RING_CLASSES[level]()).color
  const track = useResolveClassNames(chatInputContextMeterTrackVariants()).color
  const ringSize = parseNumber(useCSSVariable("--density-icon-14"), 14)

  return (
    <Button
      data-slot="chat-input-context-meter"
      data-level={level}
      data-variant={variant}
      data-size={size}
      {...place.data}
      variant={variant}
      size={size}
      aria-label={
        ariaLabel ??
        getChatInputContextMeterLabel(fraction, isLabelled ? label : undefined)
      }
      hitSlop={hitSlop ?? place.hitSlop}
      washClassName={place.washClassName}
      className={cn(
        "cn-chat-input-button cn-chat-input-context-meter",
        className
      )}
      {...props}
    >
      {isLabelled ? (
        <Text className="cn-chat-input-context-meter-label">
          {label ?? percent}
        </Text>
      ) : null}
      <Svg
        width={ringSize}
        height={ringSize}
        viewBox="0 0 14 14"
        aria-hidden
        data-slot="chat-input-context-meter-ring"
        style={{ transform: [{ rotate: "-90deg" }] }}
      >
        <Circle
          cx="7"
          cy="7"
          r={RING_RADIUS}
          fill="none"
          strokeWidth="1.75"
          stroke={typeof track === "string" ? track : undefined}
        />
        <Circle
          cx="7"
          cy="7"
          r={RING_RADIUS}
          fill="none"
          strokeWidth="1.75"
          strokeLinecap="round"
          stroke={typeof ring === "string" ? ring : undefined}
          strokeDasharray={RING_CIRCUMFERENCE}
          strokeDashoffset={RING_CIRCUMFERENCE * (1 - fraction)}
        />
      </Svg>
    </Button>
  )
}

type ChatInputOptionsContextValue = {
  value: string | undefined
  select: (value: string) => void
}

const ChatInputOptionsContext =
  React.createContext<ChatInputOptionsContextValue | null>(null)

/**
 * A set of choices with a line of explanation each, such as what the agent
 * may do without asking: a radio group that goes in a popover from a footer
 * pill. One option is in use and checked.
 */
function ChatInputOptions({
  className,
  value: valueProp,
  defaultValue,
  onValueChange,
  children,
  ...props
}: Omit<React.ComponentProps<typeof View>, "children"> & {
  children?: React.ReactNode
  /** The option in use. Controlled. */
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
}) {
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
    <ChatInputOptionsContext value={context}>
      <View
        role="radiogroup"
        data-slot="chat-input-options"
        className={cn("cn-chat-input-options flex-col", className)}
        {...props}
      >
        {children}
      </View>
    </ChatInputOptionsContext>
  )
}

const chatInputOptionTextVariants = cva("cn-chat-input-option-text")
const chatInputOptionCheckedTextVariants = cva(
  "cn-chat-input-option-text cn-chat-input-option-text-checked"
)

const chatInputOptionWashVariants = cva("cn-chat-input-option-wash")

/** One choice: its icon, label and description, and a check while it's in use. */
function ChatInputOption({
  className,
  value,
  label,
  description,
  icon,
  onPress,
  onPressIn,
  onPressOut,
  disabled,
  ...props
}: Omit<React.ComponentProps<typeof Pressable>, "children"> & {
  value: string
  label: React.ReactNode
  /** A line under the label on what the option does. */
  description?: React.ReactNode
  icon?: React.ReactNode
}) {
  const context = React.use(ChatInputOptionsContext)
  const feedback = useFeedback()
  const press = usePress()
  const checkSize = parseNumber(useCSSVariable("--density-icon-14"), 14)
  if (!context)
    throw new ChatInputContextError("ChatInputOption> in <ChatInputOptions")
  const isChecked = context.value === value

  return (
    <Pressable
      role="radio"
      aria-checked={isChecked}
      aria-disabled={disabled ?? undefined}
      disabled={disabled}
      data-slot="chat-input-option"
      data-value={value}
      data-checked={isChecked}
      onPressIn={(event) => {
        press.onPressIn()
        onPressIn?.(event)
      }}
      onPressOut={(event) => {
        press.onPressOut()
        onPressOut?.(event)
      }}
      onPress={(event) => {
        feedback("pick")
        context.select(value)
        onPress?.(event)
      }}
      className={cn(
        "cn-chat-input-option relative w-full flex-row items-start disabled:opacity-50",
        className
      )}
      {...props}
    >
      <PressEffect press={press} className={chatInputOptionWashVariants()} />
      <TextStyle
        eases
        className={
          isChecked
            ? chatInputOptionCheckedTextVariants()
            : chatInputOptionTextVariants()
        }
      >
        <>
          {icon ? (
            <View aria-hidden className="cn-chat-input-option-icon shrink-0">
              {icon}
            </View>
          ) : null}
          <View className="min-w-0 flex-1">
            {typeof label === "string" ? (
              <Text className="cn-chat-input-option-label">{label}</Text>
            ) : (
              label
            )}
            {typeof description === "string" ? (
              <Text className="cn-chat-input-option-description">
                {description}
              </Text>
            ) : (
              description
            )}
          </View>
          <View
            aria-hidden
            data-slot="chat-input-option-check"
            data-checked={isChecked}
            className="cn-chat-input-option-check shrink-0"
          >
            <CheckIcon size={checkSize} />
          </View>
        </>
      </TextStyle>
    </Pressable>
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
  /** Picking it runs it through `onRun` instead of writing it into the draft. With `args`, return runs it once they're typed. */
  runs?: boolean
  /** The heading it sits under on an empty query, such as "Agent". */
  group?: string
  /** What it takes after its name, typed in the field with a hint. */
  args?: readonly ChatInputCommandArgument[]
  /** A mention: picking it writes its name, kept whole in the draft and sent as a part with this kind and id. */
  target?: { kind: string; id: string }
  /** A folder: a tap opens it, and the back button in the header leaves it. */
  items?: readonly ChatInputCommand[]
  /** `false` for a source that needs connecting first: the row is disabled with Connect after it. */
  isConnected?: boolean
}

const chatInputCommandsListVariants = cva("cn-chat-input-commands-list-content")

const chatInputCommandTextVariants = cva("cn-chat-input-command-text")
const chatInputCommandLitTextVariants = cva(
  "cn-chat-input-command-text cn-chat-input-command-text-lit"
)

const COMMAND_NAME_CLASSES = {
  command: cva("cn-chat-input-command-name cn-chat-input-command-name-command"),
  skill: cva("cn-chat-input-command-name cn-chat-input-command-name-skill"),
}

// A remote source that failed: one row, Retry as its badge.
const chatInputCommandErrorVariants = cva("cn-chat-input-command-error")

// The Connect row under a source that isn't connected, indented to its name.
const chatInputCommandConnectVariants = cva("cn-chat-input-command-connect")

// The group filter's buttons: the one showing reads lit.
const FILTER_BUTTON_CLASSES = {
  on: cva(
    "cn-chat-input-commands-filter-button cn-chat-input-commands-filter-button-on"
  ),
  off: cva("cn-chat-input-commands-filter-button"),
}
const FILTER_TEXT_CLASSES = {
  on: cva(
    "cn-chat-input-commands-filter-text cn-chat-input-commands-filter-text-on"
  ),
  off: cva("cn-chat-input-commands-filter-text"),
}

// The argument hint's parts: the next one underlined.
const ARGUMENT_CLASSES = {
  current: cva("cn-chat-input-argument cn-chat-input-argument-current"),
  rest: cva("cn-chat-input-argument"),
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

/**
 * The suggestion menu for a sigil typed in the field, such as `/` for
 * commands and skills: it opens over the card as you type the sigil at the
 * start or after a space, filters by what follows, and writes the pick into
 * the draft. A tap picks a row; the return key picks the first. On an empty
 * query, recent commands lead and the rest sit under their groups. A
 * command that takes arguments leaves its name in the draft, and a strip
 * over the card shows the arguments still to type; one with set values
 * lists them here. A row with `target` is a mention, one with `items` a
 * folder a tap opens.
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
}: Omit<React.ComponentProps<typeof View>, "children"> & {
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
  /** With three or more groups, a row of filters over the list. */
  groupFilter?: boolean
  /** A source with `isConnected: false`: its Connect row calls this. */
  onConnect?: (command: ChatInputCommand) => void
  /** A way out when nothing matches, such as opening a file picker. */
  onBrowse?: () => void
  /** The row that calls `onBrowse`. */
  browseLabel?: string
}) {
  const { value, caret, isFocused } = usePart(
    ChatInputDraftContext,
    "ChatInputCommands"
  )
  const { replaceValue, registerReturn, setCommandHint, addMention } = usePart(
    ChatInputActionsContext,
    "ChatInputCommands"
  )
  const feedback = useFeedback()
  const id = React.useId()
  const [dismissed, setDismissed] = React.useState<string | null>(null)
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
  const onSearchRef = useLatest(onSearch)
  const surface = useSurfaceAnimation("popup", { side: "top" })
  const skillColor = useCSSVariable("--syntax-keyword")
  const dismissSlop = getTouchSlop(
    parseNumber(useCSSVariable("--density-24"), 24)
  )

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
  const menuKey = trigger
    ? `${trigger.start}:${value}`
    : choices
      ? `choices:${value}`
      : null
  const isOpen = menuKey !== null && isFocused && menuKey !== dismissed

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
  }, [searchKey, searchQuery, onSearchRef])

  // The strip over the card shows the arguments still to type, and send
  // waits while a required one is empty.
  const hintRef = useLatest(hint)
  const hintSignature = hint
    ? hint.map((part) => `${part.isCurrent ? "*" : ""}${part.label}`).join(" ")
    : null
  React.useEffect(() => {
    setCommandHint(
      hintSignature === null
        ? null
        : { parts: hintRef.current ?? [], blockedReason }
    )
  }, [hintSignature, blockedReason, setCommandHint, hintRef])
  React.useEffect(() => () => setCommandHint(null), [setCommandHint])

  const pickCommand = (command: ChatInputCommand) => {
    if (!trigger || command.isConnected === false) return
    feedback("pick")
    if (command.items) {
      // A folder opens: the query clears and the list shows what's inside.
      setFolder({ start: trigger.start, path: [...path, command.value] })
      const at = trigger.start + sigil.length
      replaceValue(value.slice(0, at) + value.slice(trigger.end), at)
      return
    }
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
      AccessibilityInfo.announceForAccessibility(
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

  const pick = (option: CommandOption) => {
    if (option.type === "retry") {
      feedback("pick")
      setAttempt((current) => current + 1)
      return
    }
    if (option.type === "connect") {
      feedback("pick")
      onConnect?.(option.command)
      return
    }
    if (option.type === "browse") {
      feedback("pick")
      onBrowse?.()
      return
    }
    if (option.type === "command") {
      pickCommand(option.command)
      return
    }
    if (!draft) return
    feedback("pick")
    const next = applyChatInputChoice(value, draft, option.choice.value)
    replaceValue(next, next.length)
  }

  // Return picks the first row; on a draft that holds a command, it runs
  // the command or says what it still needs.
  const handleReturn = () => {
    const first = options[0]
    if (isOpen && first) {
      pick(first)
      return true
    }
    if (!draft) return false
    if (blockedReason) {
      AccessibilityInfo.announceForAccessibility(blockedReason)
      return true
    }
    if (!draft.command.runs) return false
    replaceValue("", 0)
    onRun?.(draft.command, draft.args)
    return true
  }
  const handleReturnRef = useLatest(handleReturn)
  React.useEffect(
    () => registerReturn(id, () => handleReturnRef.current()),
    [registerReturn, id, handleReturnRef]
  )

  const color = typeof skillColor === "string" ? skillColor : undefined

  if (!isOpen) {
    if (!draft || !hint || hint.length === 0) return null
    // No menu open: the strip names the command and what's left to type.
    return (
      <View
        aria-hidden
        importantForAccessibility="no-hide-descendants"
        data-slot="chat-input-argument-hint"
        className="cn-chat-input-argument-hint absolute inset-x-0 bottom-full flex-row flex-wrap"
      >
        <Text className="cn-chat-input-argument-command">
          {sigil}
          {draft.command.value}
        </Text>
        {hint.map((part) => (
          <Text
            key={part.label}
            className={ARGUMENT_CLASSES[part.isCurrent ? "current" : "rest"]()}
          >
            {part.label}
          </Text>
        ))}
      </View>
    )
  }

  return (
    <Animated.View
      role="dialog"
      aria-label={choices ? (argument?.name ?? title) : title}
      entering={surface.entering}
      exiting={surface.exiting}
      data-slot="chat-input-commands"
      className={cn(
        "cn-chat-input-commands absolute inset-x-0 bottom-full z-50 flex-col overflow-hidden",
        className
      )}
      style={surface.origin}
      {...props}
    >
      <View
        data-slot="chat-input-commands-header"
        className="cn-chat-input-commands-header flex-row items-center justify-between"
      >
        <View className="min-w-0 flex-1 flex-row items-center">
          {trigger && path.length > 0 ? (
            <Pressable
              role="button"
              aria-label="Back"
              hitSlop={dismissSlop}
              onPress={() => {
                feedback("dismiss")
                setFolder({ start: trigger.start, path: path.slice(0, -1) })
              }}
              className="cn-chat-input-commands-hint items-center justify-center"
            >
              <TextStyle className="cn-chat-input-commands-hint-text">
                <ChevronLeftIcon aria-hidden />
              </TextStyle>
            </Pressable>
          ) : null}
          <Text numberOfLines={1} className="cn-chat-input-commands-title">
            {choices ? argument?.name : title}
          </Text>
        </View>
        <Pressable
          role="button"
          aria-label="Dismiss"
          hitSlop={dismissSlop}
          onPress={() => {
            feedback("dismiss")
            setDismissed(menuKey)
          }}
          className="cn-chat-input-commands-hint items-center justify-center"
        >
          <TextStyle className="cn-chat-input-commands-hint-text">
            <XIcon aria-hidden />
          </TextStyle>
        </Pressable>
      </View>
      {hasFilter ? (
        <View
          role="tablist"
          aria-label="Show"
          data-slot="chat-input-commands-filter"
          className="cn-chat-input-commands-filter flex-row"
        >
          {[null, ...filterLabels].map((label) => {
            const state = filtered === label ? "on" : "off"
            return (
              <Pressable
                key={label ?? "all"}
                role="tab"
                aria-selected={filtered === label}
                hitSlop={dismissSlop}
                onPress={() => {
                  feedback("pick")
                  if (trigger)
                    setFilter(
                      label === null ? null : { start: trigger.start, label }
                    )
                }}
                className={FILTER_BUTTON_CLASSES[state]()}
              >
                <Text className={FILTER_TEXT_CLASSES[state]()}>
                  {label ?? "All"}
                </Text>
              </Pressable>
            )
          })}
        </View>
      ) : null}
      {!choices && isEmpty ? (
        <Text className="cn-chat-input-commands-empty">{emptyText}</Text>
      ) : null}
      {options.length > 0 ? (
        <FluidHoverScrollList
          role="list"
          aria-label={choices ? argument?.name : title}
          nestedScrollEnabled
          className="cn-chat-input-commands-list grow-0"
          contentContainerClassName={chatInputCommandsListVariants()}
        >
          {sections.map((section, sectionIndex) => (
            <View key={sectionIndex} data-slot="chat-input-commands-group">
              {section.label && section.options.length > 0 ? (
                <View className="cn-chat-input-commands-group-label flex-row items-center">
                  <Text
                    role="heading"
                    className="cn-chat-input-commands-group-label-text"
                  >
                    {section.label}
                  </Text>
                </View>
              ) : null}
              {section.options.map((option) => {
                const isActive = option === options[0]
                if (option.type === "retry")
                  return (
                    <ChatInputCommandRow
                      key="retry"
                      data-slot="chat-input-command-retry"
                      className={chatInputCommandErrorVariants()}
                      name=""
                      description="Couldn't load these commands."
                      badge="Retry"
                      isActive={isActive}
                      skillColor={color}
                      onPick={() => pick(option)}
                    />
                  )
                if (option.type === "connect")
                  return (
                    <ChatInputCommandRow
                      key={`connect-${option.command.value}`}
                      data-slot="chat-input-command-connect"
                      className={chatInputCommandConnectVariants()}
                      name={`Connect ${option.command.value}`}
                      isActive={isActive}
                      skillColor={color}
                      onPick={() => pick(option)}
                    />
                  )
                if (option.type === "browse")
                  return (
                    <ChatInputCommandRow
                      key="browse"
                      data-slot="chat-input-command-browse"
                      name={browseLabel}
                      isActive={isActive}
                      skillColor={color}
                      onPick={() => pick(option)}
                    />
                  )
                if (option.type === "choice")
                  return (
                    <ChatInputCommandRow
                      key={option.choice.value}
                      data-slot="chat-input-command-choice"
                      name={option.choice.value}
                      query={draft?.query}
                      description={option.choice.description}
                      badge={option.choice.badge}
                      isActive={isActive}
                      skillColor={color}
                      onPick={() => pick(option)}
                    />
                  )
                const { command } = option
                const isDisabled = command.isConnected === false
                return (
                  <ChatInputCommandRow
                    key={command.value}
                    data-slot="chat-input-command"
                    // A mention names a thing, not a command: no sigil.
                    sigil={command.target || command.label ? "" : sigil}
                    name={command.label ?? command.value}
                    query={query}
                    kind={command.kind}
                    icon={command.icon}
                    description={command.description}
                    badge={
                      command.badge ??
                      (isDisabled
                        ? "Not connected"
                        : command.runs
                          ? "Runs"
                          : undefined)
                    }
                    isActive={isActive}
                    isDisabled={isDisabled}
                    isFolder={command.items !== undefined}
                    skillColor={color}
                    onPick={() => pick(option)}
                  />
                )
              })}
            </View>
          ))}
        </FluidHoverScrollList>
      ) : null}
      {remoteSection?.isLoading ? (
        <View
          accessible
          accessibilityLabel={`${remoteSection.label}, loading`}
          aria-busy
          data-slot="chat-input-commands-loading"
          className="cn-chat-input-commands-group-label flex-row items-center"
        >
          <Text className="cn-chat-input-commands-group-label-text">
            {remoteSection.label}
          </Text>
          <Spinner className="cn-chat-input-commands-spinner" />
        </View>
      ) : null}
    </Animated.View>
  )
}

function ChatInputCommandRow({
  "data-slot": slot,
  className,
  sigil = "",
  name,
  query = "",
  kind = "command",
  icon,
  description,
  badge,
  isActive,
  isDisabled = false,
  isFolder = false,
  skillColor,
  onPick,
}: {
  "data-slot":
    | "chat-input-command"
    | "chat-input-command-choice"
    | "chat-input-command-connect"
    | "chat-input-command-browse"
    | "chat-input-command-retry"
  className?: string
  sigil?: string
  name: string
  /** What's typed: its letters read bold in the name. */
  query?: string
  kind?: "command" | "skill"
  icon?: React.ReactNode
  description?: React.ReactNode
  badge?: React.ReactNode
  /** The row the return key picks. */
  isActive: boolean
  /** A source that needs connecting: shown, not picked. */
  isDisabled?: boolean
  /** Opens to more rows: a chevron at its end. */
  isFolder?: boolean
  skillColor: string | undefined
  onPick: () => void
}) {
  const { isLit, rowProps } = useFluidRow({ onActivate: onPick })
  const { before, match, after } = splitChatInputMatch(name, query)
  return (
    <Pressable
      role="option"
      aria-selected={isActive}
      aria-disabled={isDisabled}
      accessibilityHint={isFolder ? "Opens the folder" : undefined}
      disabled={isDisabled}
      data-slot={slot}
      data-kind={kind}
      data-active={isActive}
      data-lit={isLit}
      data-disabled={isDisabled}
      onPress={onPick}
      className={cn(
        "cn-chat-input-command relative flex-row items-center",
        className
      )}
      {...rowProps}
    >
      <TextStyle
        eases
        className={
          isLit
            ? chatInputCommandLitTextVariants()
            : chatInputCommandTextVariants()
        }
      >
        <IconProvider strokeWidth={useIconStroke(isLit)}>
          {icon ? (
            <View aria-hidden className="cn-chat-input-command-icon shrink-0">
              {kind === "skill" && skillColor ? (
                <IconProvider color={skillColor}>{icon}</IconProvider>
              ) : (
                icon
              )}
            </View>
          ) : null}
          {name ? (
            <Text
              numberOfLines={1}
              className={COMMAND_NAME_CLASSES[kind]()}
              style={
                kind === "skill" && skillColor
                  ? { color: skillColor }
                  : undefined
              }
            >
              {sigil}
              {before}
              {match ? (
                <Text className="cn-chat-input-command-match">{match}</Text>
              ) : null}
              {after}
            </Text>
          ) : null}
          {description ? (
            <Text
              numberOfLines={1}
              className="cn-chat-input-command-description min-w-0 flex-1"
            >
              {description}
            </Text>
          ) : (
            <View className="flex-1" />
          )}
          {badge ? (
            <View className="cn-chat-input-command-badge shrink-0">
              <Text className="cn-chat-input-command-badge-text">{badge}</Text>
            </View>
          ) : null}
          {isFolder ? (
            <View aria-hidden className="cn-chat-input-command-folder shrink-0">
              <ChevronRightIcon />
            </View>
          ) : null}
        </IconProvider>
      </TextStyle>
    </Pressable>
  )
}

// Where a tray sits in a `ChatInputTrays` stack: all of it, its first row in
// front of a folded stack, or folded away behind it.
const TrayStackContext = React.createContext<"full" | "front" | "hidden">(
  "full"
)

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
}: React.ComponentProps<typeof View> & {
  /**
   * How far back it sits: 1 just behind the card (queued messages), 2
   * behind that (background work), 3 furthest back (a goal). Each is inset
   * a little more, so a stack of trays steps back from the card.
   */
  level?: 1 | 2 | 3
}) {
  const place = React.use(TrayStackContext)
  const enter = useSurfaceAnimation("move", { translateY: 8 })
  if (place === "hidden") return null
  // Folded, the front tray holds only its first row and sits just behind
  // the card, with the stack's edges stepping back from it.
  const isFront = place === "front"
  return (
    <TrayContext value={true}>
      <Animated.View
        entering={enter.entering}
        data-slot="chat-input-tray"
        // A string: Uniwind matches data-[level=N] against the attribute's text.
        data-level={String(isFront ? 1 : level)}
        className={cn("cn-chat-input-tray relative min-w-0", className)}
        {...props}
      >
        {isFront ? React.Children.toArray(children).slice(0, 1) : children}
      </Animated.View>
    </TrayContext>
  )
}

// The edges are a few points tall: a finger finds them through this much more.
const EDGES_HIT_SLOP = { top: 12, bottom: 4, left: 0, right: 0 }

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
}: React.ComponentProps<typeof View> & {
  /** Whether every row shows. Folded by default: the front row, and the rest as edges behind it. */
  expanded?: boolean
  defaultExpanded?: boolean
  onExpandedChange?: (expanded: boolean) => void
}) {
  const [expandedState, setExpandedState] = React.useState(defaultExpanded)
  const isExpanded = expandedProp ?? expandedState
  const feedback = useFeedback()
  const setExpanded = (next: boolean) => {
    feedback(next ? "expand" : "collapse")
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
  const iconSize = parseNumber(useCSSVariable("--density-icon-14"), 14)
  const muted = useResolveClassNames("text-muted-foreground").color
  return (
    <View
      data-slot="chat-input-trays"
      data-collapsed={stack.isCollapsed}
      className={cn("cn-chat-input-trays min-w-0", className)}
      {...props}
    >
      {stack.isCollapsible && !stack.isCollapsed ? (
        <Pressable
          role="button"
          aria-expanded
          data-slot="chat-input-trays-less"
          className="cn-chat-input-trays-less flex-row items-center self-end"
          onPress={() => setExpanded(false)}
        >
          <Text className="cn-chat-input-trays-less-text">Show less</Text>
          <ChevronDownIcon
            size={iconSize}
            {...(typeof muted === "string" ? { color: muted } : {})}
          />
        </Pressable>
      ) : null}
      {stack.isCollapsed ? (
        <Pressable
          role="button"
          aria-expanded={false}
          aria-label={`Show ${stack.hiddenRows} more`}
          hitSlop={EDGES_HIT_SLOP}
          data-slot="chat-input-trays-edges"
          className="cn-chat-input-trays-edges"
          onPress={() => setExpanded(true)}
        >
          {edges.map((level) => (
            <View
              key={level}
              data-slot="chat-input-tray-edge"
              data-level={level}
              className="cn-chat-input-tray cn-chat-input-tray-edge"
            />
          ))}
        </Pressable>
      ) : null}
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
    </View>
  )
}

type ChatInputTrayEntryContextValue = {
  isOpen: boolean
  setOpen: (open: boolean) => void
}

const ChatInputTrayEntryContext =
  React.createContext<ChatInputTrayEntryContextValue | null>(null)

function useChatInputTrayEntry(part: string) {
  const context = React.use(ChatInputTrayEntryContext)
  if (!context)
    throw new ChatInputContextError(`${part}> in <ChatInputTrayEntry`)
  return context
}

/** A tray row that opens to more: a goal's reason, a task's output. */
function ChatInputTrayEntry({
  className,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  children,
  ...props
}: React.ComponentProps<typeof View> & {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
}) {
  const [isOpen, setOpen] = useControllable(openProp, defaultOpen, onOpenChange)
  const context = React.useMemo(() => ({ isOpen, setOpen }), [isOpen, setOpen])
  return (
    <ChatInputTrayEntryContext value={context}>
      <View
        data-slot="chat-input-tray-entry"
        data-open={isOpen}
        className={cn("cn-chat-input-tray-entry min-w-0", className)}
        {...props}
      >
        {children}
      </View>
    </ChatInputTrayEntryContext>
  )
}

/** One row: an icon, its text, then actions such as Steer or Stop. */
function ChatInputTrayItem({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  const muted = useResolveClassNames("text-muted-foreground").color
  const hasTrigger = React.Children.toArray(children).some((child) =>
    isPart(child, ChatInputTrayTrigger)
  )
  return (
    <View
      data-slot="chat-input-tray-item"
      data-trigger={hasTrigger}
      className={cn(
        "cn-chat-input-tray-item min-w-0 flex-row items-center",
        className
      )}
      {...props}
    >
      <TextStyle className="cn-chat-input-tray-item-text">
        <IconProvider {...(typeof muted === "string" ? { color: muted } : {})}>
          {renderTextChildren(children)}
        </IconProvider>
      </TextStyle>
    </View>
  )
}

const chatInputTrayTriggerWashVariants = cva("cn-chat-input-tray-trigger-wash")

/** The text of a row inside a `ChatInputTrayEntry`: a button that opens its content. */
function ChatInputTrayTrigger({
  className,
  children,
  onPress,
  onPressIn,
  onPressOut,
  ...props
}: Omit<React.ComponentProps<typeof Pressable>, "children"> & {
  children?: React.ReactNode
}) {
  const { isOpen, setOpen } = useChatInputTrayEntry("ChatInputTrayTrigger")
  const feedback = useFeedback()
  const press = usePress()
  const motion = useMotion("feedback")
  const turn = useSharedValue(isOpen ? 1 : 0)
  React.useEffect(() => {
    turn.set(
      withTiming(isOpen ? 1 : 0, {
        duration: motion.isOff ? 0 : motion.enterMs,
        easing: motion.feedbackEasing,
        reduceMotion: ReduceMotion.Never,
      })
    )
  }, [isOpen, motion, turn])
  const chevronStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${turn.value * 180}deg` }],
  }))
  const chevronSize = parseNumber(useCSSVariable("--density-icon-14"), 14)
  return (
    <Pressable
      role="button"
      data-slot="chat-input-tray-trigger"
      aria-expanded={isOpen}
      onPressIn={(event) => {
        press.onPressIn()
        onPressIn?.(event)
      }}
      onPressOut={(event) => {
        press.onPressOut()
        onPressOut?.(event)
      }}
      onPress={(event) => {
        feedback(isOpen ? "collapse" : "expand")
        setOpen(!isOpen)
        onPress?.(event)
      }}
      className={cn(
        "cn-chat-input-tray-trigger relative h-full min-w-0 flex-1 flex-row items-center",
        className
      )}
      {...props}
    >
      <PressEffect
        press={press}
        className={chatInputTrayTriggerWashVariants()}
      />
      {renderTextChildren(children)}
      <Animated.View
        aria-hidden
        data-slot="chat-input-tray-chevron"
        className="cn-chat-input-tray-chevron shrink-0"
        style={chevronStyle}
      >
        <ChevronDownIcon size={chevronSize} />
      </Animated.View>
    </Pressable>
  )
}

/** What a `ChatInputTrayEntry` opens to. */
function ChatInputTrayContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  const { isOpen } = useChatInputTrayEntry("ChatInputTrayContent")
  const enter = useSurfaceAnimation("disclosure")
  if (!isOpen) return null
  return (
    <Animated.View
      entering={enter.entering}
      data-slot="chat-input-tray-content"
      className={cn("cn-chat-input-tray-content", className)}
      {...props}
    >
      <TextStyle className="cn-chat-input-tray-content-text">
        {renderTextChildren(children)}
      </TextStyle>
    </Animated.View>
  )
}

/** A quiet reading at the end of a row's text: how long it has run, a goal's status. */
function ChatInputTrayMeta({
  className,
  ...props
}: React.ComponentProps<typeof Text>) {
  return (
    <Text
      data-slot="chat-input-tray-meta"
      numberOfLines={1}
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
  type ChatInputFile,
  type ChatInputApi,
}
