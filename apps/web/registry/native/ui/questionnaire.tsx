import * as React from "react"
import { CheckIcon } from "@fabricator-ui/icons-react-native"
import {
  useAccessibilityFocus,
  useControllableState,
} from "@rn-primitives/hooks"
import { cn } from "cn"
import { Pressable, TextInput, View } from "react-native"
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated"
import { useCSSVariable } from "uniwind"

import {
  applyAnswer,
  applyInput,
  applySkip,
  EMPTY_ANSWER,
  getAnswerValue,
  getChoiceShortcuts,
  getEnabledItems,
  getInputShortcut,
  getItemStatus,
  getItemValidity,
  getKeyboardProps,
  getProgress,
  INPUT_ANSWER,
  type QuestionnaireAnswer,
  type QuestionnaireChoiceDefinition,
  type QuestionnaireInputType,
  type QuestionnaireItemDefinition,
  type QuestionnaireItemStatus,
  type QuestionnaireShortcutMode,
  resolveActiveItem,
  seedAnswer,
  shouldAdvanceQuestionnaire,
  upsertItem,
} from "@/registry/fabricator/shared/lib/questionnaire-model"
import { useFeedback } from "@/registry/native/lib/feedback"
import { useMotion, usePressScale } from "@/registry/native/lib/motion"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { PressWash } from "@/registry/native/lib/press-wash"
import { type RenderProps, renderSlot } from "@/registry/native/lib/render"
import { Button } from "@/registry/native/ui/button"
import { renderTextChildren, Text, TextStyle } from "@/registry/native/ui/text"

// The website's questionnaire, drawn after Relay's agent questions so it can
// take a chat input's place: a choice is a row with its number in a keycap at
// the start, its label, and a radio's ring or a checkbox's box at the end. A
// chosen row holds the active fill. Among the choices the free-text answer is
// the next row; elsewhere it takes the Input's look. A web form hands its
// answers to `onSubmit` as form data; here they come as an object. The compact
// variant is the small card a chat draws: a line per choice and no radios.

// The row's press gives the chip the control's own: the website's `scale-90`.
const MARK_PRESS_GIVE = 0.1

type QuestionnaireAnswers = Record<string, string | string[] | undefined>

type QuestionnaireProgressState = ReturnType<typeof getProgress>

/** `compact` is a small card for a chat: one line per choice, no radios. */
type QuestionnaireVariant = "default" | "compact"

type QuestionnaireContextValue = {
  answers: Readonly<Record<string, QuestionnaireAnswer>>
  activeItem: string | null
  activeItemRequired: boolean | null
  activeItemStatus: QuestionnaireItemStatus | null
  definitions: readonly QuestionnaireItemDefinition[] | undefined
  hasNavigated: boolean
  progress: QuestionnaireProgressState
  shortcuts: QuestionnaireShortcutMode | undefined
  advanceOnSelect: boolean
  /** The question showing is answered by a press alone, so it needs no buttons. */
  isPressOnly: boolean
  variant: QuestionnaireVariant
  /** Answers the item and moves to the next question, or submits the last. */
  answerAndAdvance: (
    name: string,
    change: (answer: QuestionnaireAnswer) => QuestionnaireAnswer
  ) => void
  goNext: () => void
  goPrevious: () => void
  register: (item: QuestionnaireItemDefinition) => void
  reset: () => void
  seed: (
    name: string,
    change: (answer: QuestionnaireAnswer) => QuestionnaireAnswer
  ) => void
  skip: () => void
  submit: () => void
  unregister: (name: string) => void
  update: (
    name: string,
    change: (answer: QuestionnaireAnswer) => QuestionnaireAnswer
  ) => void
}

type QuestionnaireItemContextValue = {
  answer: QuestionnaireAnswer
  disabled: boolean
  isInvalid: boolean
  multiple: boolean
  name: string
  required: boolean
  shortcuts: ReadonlyMap<string, string>
  inputShortcut: string | null
  status: QuestionnaireItemStatus
}

const QuestionnaireContext =
  React.createContext<QuestionnaireContextValue | null>(null)
const QuestionnaireItemContext =
  React.createContext<QuestionnaireItemContextValue | null>(null)
// A free-text answer among the choices backs out of their bleed.
const QuestionnaireChoicesContext = React.createContext(false)

/** The questionnaire's state and actions, for a control of your own. */
function useQuestionnaire() {
  const context = React.use(QuestionnaireContext)
  if (!context) {
    throw new Error("useQuestionnaire must be used within a Questionnaire.")
  }
  return context
}

function useQuestionnaireItem() {
  const context = React.use(QuestionnaireItemContext)
  if (!context) {
    throw new Error(
      "useQuestionnaireItem must be used within a QuestionnaireItem."
    )
  }
  return context
}

/** The keycap at a row's start: its number, filled once the row is chosen. */
function QuestionnaireShortcut({
  checked,
  shortcut,
  slot,
}: {
  checked: boolean
  shortcut: string
  slot: "questionnaire-choice-shortcut" | "questionnaire-input-shortcut"
}) {
  const text = (
    <Text data-checked={checked} className="cn-questionnaire-shortcut-text">
      {shortcut}
    </Text>
  )
  return slot === "questionnaire-choice-shortcut" ? (
    <View
      aria-hidden
      data-slot="questionnaire-choice-shortcut"
      data-checked={checked}
      className="cn-questionnaire-shortcut cn-questionnaire-choice-shortcut shrink-0 items-center justify-center"
    >
      {text}
    </View>
  ) : (
    <View
      aria-hidden
      data-slot="questionnaire-input-shortcut"
      data-checked={checked}
      className="cn-questionnaire-shortcut cn-questionnaire-input-shortcut shrink-0 items-center justify-center"
    >
      {text}
    </View>
  )
}

/**
 * The mark at a row's end: the Radio Group's ring with its dot, or the
 * Checkbox's box with its check, primary once chosen.
 */
function QuestionnaireMark({
  checked,
  invalid,
  type,
}: {
  checked: boolean
  invalid: boolean
  type: "checkbox" | "radio"
}) {
  // The dot and check come in on the move timing and leave on the feedback exit.
  const enter = useMotion("move")
  const exit = useMotion("feedback")
  const progress = useSharedValue(checked ? 1 : 0)
  React.useEffect(() => {
    progress.value = withTiming(checked ? 1 : 0, {
      duration: checked ? enter.enterMs : exit.exitMs,
      easing: checked ? enter.enterEasing : exit.exitEasing,
    })
  }, [checked, enter, exit, progress])
  const markStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ scale: 0.6 + 0.4 * progress.value }],
  }))
  const checkSize = parseNumber(useCSSVariable("--density-icon-12"), 12)

  return (
    <View
      aria-hidden
      data-slot="questionnaire-choice-indicator"
      data-type={type}
      data-checked={checked}
      data-invalid={invalid}
      className="cn-questionnaire-choice-indicator relative shrink-0 items-center justify-center"
    >
      {type === "radio" ? (
        <Animated.View
          data-slot="questionnaire-choice-indicator-dot"
          className="cn-questionnaire-choice-indicator-dot"
          style={markStyle}
        />
      ) : (
        <TextStyle className="cn-questionnaire-choice-check-text">
          <Animated.View
            data-slot="questionnaire-choice-indicator-check"
            className="cn-questionnaire-choice-check items-center justify-center"
            style={markStyle}
          >
            <CheckIcon size={checkSize} strokeWidth={3} />
          </Animated.View>
        </TextStyle>
      )}
    </View>
  )
}

function Questionnaire({
  className,
  advanceOnSelect = false,
  defaultItem,
  item,
  items,
  onItemChange,
  onReset,
  onSubmit,
  shortcuts = "numbers",
  variant = "default",
  children,
  ...props
}: React.ComponentProps<typeof View> & {
  defaultItem?: string
  item?: string
  items?: readonly QuestionnaireItemDefinition[]
  onItemChange?: (item: string) => void
  onReset?: () => void
  onSubmit?: (answers: QuestionnaireAnswers) => void
  /** The keys that label the choices, numbers by default; `false` shows none. */
  shortcuts?: QuestionnaireShortcutMode | false
  /** Picking a single choice moves to the next question, or submits the last. */
  advanceOnSelect?: boolean
  variant?: QuestionnaireVariant
}) {
  const [registered, setRegistered] = React.useState<
    readonly QuestionnaireItemDefinition[]
  >([])
  const [answers, setAnswers] = React.useState<
    Readonly<Record<string, QuestionnaireAnswer>>
  >({})
  const [hasNavigated, setHasNavigated] = React.useState(false)
  const defaults = React.useRef<Record<string, QuestionnaireAnswer>>({})
  const [wanted, setWanted] = useControllableState<string>({
    prop: item,
    defaultProp: defaultItem,
    onChange: onItemChange,
  })

  const enabled = getEnabledItems(items ?? registered)
  const activeItem = resolveActiveItem(enabled, wanted)
  const progress = getProgress(enabled, activeItem)

  // `items` says what the questionnaire holds; the rendered item adds its own
  // `invalid` and `multiple`.
  const getDefinition = (name: string): QuestionnaireItemDefinition => ({
    ...registered.find((entry) => entry.name === name),
    ...items?.find((entry) => entry.name === name),
    name,
  })
  const getAnswer = (
    from: Readonly<Record<string, QuestionnaireAnswer>>,
    name: string
  ) => from[name] ?? EMPTY_ANSWER
  const canContinue = (
    from: Readonly<Record<string, QuestionnaireAnswer>>,
    name: string
  ) => getItemValidity(getAnswer(from, name), getDefinition(name)).canContinue

  // A wanted item that stops being enabled moves on to the first that is.
  React.useEffect(() => {
    if (wanted !== undefined && activeItem && wanted !== activeItem) {
      setWanted(activeItem)
    }
  }, [activeItem, setWanted, wanted])

  const goTo = (name: string | null | undefined) => {
    if (!name || name === activeItem) return
    setHasNavigated(true)
    setWanted(name)
  }
  const update = React.useCallback(
    (
      name: string,
      change: (answer: QuestionnaireAnswer) => QuestionnaireAnswer
    ) => {
      setAnswers((all) => ({
        ...all,
        [name]: change(all[name] ?? EMPTY_ANSWER),
      }))
    },
    []
  )
  const seed = React.useCallback(
    (
      name: string,
      change: (answer: QuestionnaireAnswer) => QuestionnaireAnswer
    ) => {
      defaults.current[name] = change(defaults.current[name] ?? EMPTY_ANSWER)
      update(name, change)
    },
    [update]
  )
  const register = React.useCallback((entry: QuestionnaireItemDefinition) => {
    setRegistered((all) => upsertItem(all, entry))
  }, [])
  const unregister = React.useCallback((name: string) => {
    setRegistered((all) => all.filter((entry) => entry.name !== name))
  }, [])
  const markAttempted = (names: string[]) => {
    setAnswers((all) => {
      const next = { ...all }
      for (const name of names) {
        next[name] = { ...getAnswer(all, name), attempted: true }
      }
      return next
    })
  }

  const submit = (from = answers) => {
    markAttempted(enabled.map((entry) => entry.name))
    const blocked = enabled.find((entry) => !canContinue(from, entry.name))
    if (blocked) {
      goTo(blocked.name)
      return
    }
    const result: QuestionnaireAnswers = {}
    for (const { name } of enabled) {
      const { multiple = false } = getDefinition(name)
      result[name] = getAnswerValue(getAnswer(from, name), multiple)
    }
    onSubmit?.(result)
  }

  const activeDefinition = activeItem ? getDefinition(activeItem) : undefined
  const isPressOnly =
    variant === "compact" &&
    advanceOnSelect &&
    Boolean(activeDefinition?.required) &&
    !activeDefinition?.multiple &&
    Boolean(activeDefinition?.choices?.length) &&
    !getAnswer(answers, activeItem ?? "").input.trim()

  const context: QuestionnaireContextValue = {
    answers,
    activeItem,
    activeItemRequired: activeItem
      ? Boolean(getDefinition(activeItem).required)
      : null,
    activeItemStatus: activeItem
      ? getItemStatus(getAnswer(answers, activeItem))
      : null,
    definitions: items,
    hasNavigated,
    progress,
    shortcuts: shortcuts || undefined,
    advanceOnSelect,
    isPressOnly,
    variant,
    answerAndAdvance: (name, change) => {
      const next = { ...answers, [name]: change(getAnswer(answers, name)) }
      setAnswers(next)
      if (progress.last) submit(next)
      else goTo(enabled[progress.index + 1]?.name)
    },
    register,
    seed,
    unregister,
    update,
    goPrevious: () => goTo(enabled[progress.index - 1]?.name),
    goNext: () => {
      if (!activeItem || progress.last) return
      markAttempted([activeItem])
      if (canContinue(answers, activeItem)) {
        goTo(enabled[progress.index + 1]?.name)
      }
    },
    skip: () => {
      if (!activeItem || getDefinition(activeItem).required) return
      const next = {
        ...answers,
        [activeItem]: applySkip(getAnswer(answers, activeItem)),
      }
      setAnswers(next)
      if (progress.last) submit(next)
      else goTo(enabled[progress.index + 1]?.name)
    },
    submit: () => submit(),
    reset: () => {
      setAnswers({ ...defaults.current })
      onReset?.()
      goTo(resolveActiveItem(enabled, defaultItem))
    },
  }

  return (
    <QuestionnaireContext value={context}>
      <View
        data-slot="questionnaire"
        data-variant={variant}
        data-advance-on-select={advanceOnSelect}
        data-shortcuts={shortcuts || undefined}
        className={cn("cn-questionnaire w-full flex-col", className)}
        {...props}
      >
        {renderTextChildren(children)}
      </View>
    </QuestionnaireContext>
  )
}

/** The row above the questions: the progress at the start, actions such as Stop at the end. */
function QuestionnaireHeader({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  const { variant } = useQuestionnaire()
  return (
    <View
      data-slot="questionnaire-header"
      data-variant={variant}
      className={cn(
        "cn-questionnaire-header min-w-0 flex-row items-center justify-between",
        className
      )}
      {...props}
    >
      {renderTextChildren(children)}
    </View>
  )
}

function QuestionnaireProgress({
  className,
  children,
  render,
  ...props
}: Omit<React.ComponentProps<typeof Text>, "children"> & {
  children?: React.ReactNode
  render?:
    | React.ReactElement<{ children?: React.ReactNode }>
    | ((
        props: React.ComponentProps<typeof Text>,
        state: QuestionnaireProgressState
      ) => React.ReactNode)
}) {
  const { progress, variant } = useQuestionnaire()
  const label = progress.total
    ? `Question ${progress.current} of ${progress.total}`
    : undefined
  const shared = {
    "data-slot": "questionnaire-progress",
    role: "progressbar" as const,
    "aria-label": "Questionnaire progress",
    accessibilityLiveRegion: "polite" as const,
    accessibilityValue: progress.total
      ? {
          min: 1,
          max: progress.total,
          now: progress.current,
          text: label,
        }
      : undefined,
    className: cn(
      "cn-questionnaire-progress font-medium text-muted-foreground",
      className
    ),
    ...props,
  }
  if (typeof render === "function") return render(shared, progress)
  const slotted = renderSlot({ render }, shared, children ?? label)
  if (slotted) return slotted
  if (children !== undefined) return <Text {...shared}>{children}</Text>
  // One short bar per step before the caption, as on the website.
  const { className: rowClassName, ...rest } = shared
  // Expo adds a numeric tabIndex to Text. A native View only accepts 0 or -1.
  const tabIndex = "tabIndex" in rest ? rest.tabIndex : undefined
  return (
    <View
      {...rest}
      tabIndex={tabIndex === 0 || tabIndex === -1 ? tabIndex : undefined}
      className={cn("flex-row items-center", rowClassName)}
    >
      {progress.total > 1 && variant === "default" && (
        <View
          aria-hidden
          data-slot="questionnaire-progress-steps"
          className="cn-questionnaire-progress-steps flex-row items-center"
        >
          {Array.from({ length: progress.total }, (_, index) => (
            <View
              key={index}
              data-slot="questionnaire-progress-step"
              data-state={
                index + 1 < progress.current
                  ? "done"
                  : index + 1 === progress.current
                    ? "current"
                    : "upcoming"
              }
              className="cn-questionnaire-progress-step"
            />
          ))}
        </View>
      )}
      <Text
        data-slot="questionnaire-progress-label"
        className="cn-questionnaire-progress-label"
      >
        {variant === "compact" && progress.total
          ? `${progress.current} of ${progress.total}`
          : label}
      </Text>
    </View>
  )
}

function QuestionnaireItem({
  className,
  children,
  disabled = false,
  invalid = false,
  multiple = false,
  name,
  onStatusChange,
  required = false,
  ...props
}: React.ComponentProps<typeof View> & {
  disabled?: boolean
  invalid?: boolean
  multiple?: boolean
  name: string
  onStatusChange?: (status: QuestionnaireItemStatus) => void
  required?: boolean
}) {
  const root = useQuestionnaire()
  const { register, unregister } = root
  const answer = root.answers[name] ?? EMPTY_ANSWER
  const status = getItemStatus(answer)
  const { isInvalid } = getItemValidity(answer, { disabled, invalid, required })
  const isActive = !disabled && root.activeItem === name
  const lastStatus = React.useRef(status)
  const focusRef = useAccessibilityFocus<React.ComponentRef<typeof View>>(
    isActive && root.hasNavigated
  )

  React.useLayoutEffect(() => {
    register({ name, disabled, invalid, multiple, required })
  }, [disabled, invalid, multiple, name, register, required])
  React.useLayoutEffect(() => () => unregister(name), [name, unregister])
  React.useEffect(() => {
    if (lastStatus.current === status) return
    lastStatus.current = status
    onStatusChange?.(status)
  }, [onStatusChange, status])

  const choices = root.definitions?.find(
    (entry) => entry.name === name
  )?.choices
  const shortcuts = React.useMemo(
    () => getChoiceShortcuts(choices ?? [], root.shortcuts),
    [choices, root.shortcuts]
  )
  // The free-text row takes the key after the last choice's, when `items`
  // names the choices.
  const inputShortcut = choices
    ? getInputShortcut(shortcuts, root.shortcuts)
    : null
  const context: QuestionnaireItemContextValue = {
    answer,
    disabled,
    isInvalid,
    multiple,
    name,
    required,
    shortcuts,
    inputShortcut,
    status,
  }

  return (
    <QuestionnaireItemContext value={context}>
      <View
        ref={focusRef}
        data-slot="questionnaire-item"
        data-active={isActive}
        data-status={status}
        role="group"
        aria-invalid={isInvalid || undefined}
        accessibilityElementsHidden={!isActive}
        importantForAccessibility={isActive ? "auto" : "no-hide-descendants"}
        className={cn("cn-questionnaire-item flex-col", className)}
        {...props}
      >
        {renderTextChildren(children)}
      </View>
    </QuestionnaireItemContext>
  )
}

// The website's text-balance and text-pretty: a wrapped title, description
// or caption pushes a word down rather than leave one alone on its last line.
const prettyText = {
  lineBreakStrategyIOS: "standard",
  textBreakStrategy: "balanced",
} as const

function QuestionnaireTitle({
  className,
  render,
  children,
  ...props
}: React.ComponentProps<typeof Text> & RenderProps) {
  const { progress, variant } = useQuestionnaire()
  const shared = {
    "data-slot": "questionnaire-title",
    "data-variant": variant,
    // A compact card keeps room for "1 of 3" beside the title.
    "data-counted": progress.total > 1,
    role: "heading" as const,
    className: cn("cn-questionnaire-title", className),
    ...prettyText,
    ...props,
  }
  return (
    renderSlot({ render }, shared, children) ?? (
      <Text {...shared}>{children}</Text>
    )
  )
}

function QuestionnaireDescription({
  className,
  render,
  children,
  ...props
}: React.ComponentProps<typeof Text> & RenderProps) {
  const shared = {
    "data-slot": "questionnaire-description",
    className: cn(
      "cn-questionnaire-description text-muted-foreground",
      className
    ),
    ...prettyText,
    ...props,
  }
  return (
    renderSlot({ render }, shared, children) ?? (
      <Text {...shared}>{children}</Text>
    )
  )
}

function QuestionnaireChoices({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  const { variant } = useQuestionnaire()
  const { multiple } = useQuestionnaireItem()
  return (
    <QuestionnaireChoicesContext value={true}>
      <View
        data-slot="questionnaire-choices"
        data-variant={variant}
        role={multiple ? "group" : "radiogroup"}
        className={cn("cn-questionnaire-choices flex-col", className)}
        {...props}
      >
        {renderTextChildren(children)}
      </View>
    </QuestionnaireChoicesContext>
  )
}

function QuestionnaireChoice({
  children,
  className,
  checked,
  defaultChecked = false,
  disabled = false,
  onChange,
  onPressIn,
  onPressOut,
  value,
  ...props
}: Omit<React.ComponentProps<typeof Pressable>, "children" | "onChange"> & {
  checked?: boolean
  defaultChecked?: boolean
  disabled?: boolean
  onChange?: (checked: boolean) => void
  value: string
  children?: React.ReactNode
}) {
  const root = useQuestionnaire()
  const item = useQuestionnaireItem()
  const { seed, update } = root
  const { multiple, name } = item
  const isControlled = checked !== undefined
  const isDisabled = item.disabled || disabled
  const isSkipped = item.status === "skipped"
  const isChecked = isControlled
    ? !isSkipped && checked
    : item.answer.selected.includes(value)
  const shortcut = item.shortcuts.get(value)

  const press = usePressScale()
  const motion = useMotion("feedback")
  const isFlat = motion.isReduced || motion.isOff
  const markStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: isFlat ? 1 : 1 - MARK_PRESS_GIVE * press.progress.value },
    ],
  }))
  const feedback = useFeedback()

  React.useLayoutEffect(() => {
    if (!defaultChecked) return
    seed(name, (answer) => seedAnswer(answer, value, multiple))
  }, [defaultChecked, multiple, name, seed, value])
  React.useLayoutEffect(() => {
    if (checked === undefined) return
    update(name, (answer) => applyAnswer(answer, value, checked, multiple))
  }, [checked, multiple, name, update, value])

  return (
    <Pressable
      data-slot="questionnaire-choice"
      data-variant={root.variant}
      data-checked={isChecked}
      role={multiple ? "checkbox" : "radio"}
      aria-checked={isChecked}
      aria-disabled={isDisabled || undefined}
      aria-invalid={item.isInvalid || undefined}
      disabled={isDisabled}
      className={cn(
        "cn-questionnaire-choice relative flex-row items-center disabled:opacity-50",
        className
      )}
      onPressIn={(event) => {
        press.onPressIn()
        onPressIn?.(event)
      }}
      onPressOut={(event) => {
        press.onPressOut()
        onPressOut?.(event)
      }}
      onPress={() => {
        const next = multiple ? !isChecked : true
        if (multiple) feedback(next ? "check" : "uncheck")
        else if (!isChecked) feedback("pick")
        onChange?.(next)
        const change = (answer: QuestionnaireAnswer) =>
          applyAnswer(answer, value, next, multiple)
        const isAdvancing =
          root.advanceOnSelect &&
          shouldAdvanceQuestionnaire({
            type: multiple ? "checkbox" : "radio",
            isPointer: true,
            key: null,
            shortcuts: root.shortcuts ?? null,
          })
        if (isAdvancing) root.answerAndAdvance(name, change)
        else if (!isControlled || (isSkipped && checked === next)) {
          update(name, change)
        }
      }}
      {...props}
    >
      <PressWash press={press} className="cn-questionnaire-choice-wash" />
      {shortcut ? (
        <QuestionnaireShortcut
          checked={isChecked}
          shortcut={shortcut}
          slot="questionnaire-choice-shortcut"
        />
      ) : null}
      <TextStyle
        data-variant={root.variant}
        className="cn-questionnaire-choice-text"
      >
        <View
          data-slot="questionnaire-choice-label"
          data-variant={root.variant}
          className="cn-questionnaire-choice-label cn-questionnaire-choice-content flex-col"
        >
          {renderTextChildren(children)}
        </View>
      </TextStyle>
      {root.variant === "compact" && !multiple ? null : (
        <Animated.View
          data-slot="questionnaire-choice-input"
          className="cn-questionnaire-choice-input"
          style={markStyle}
        >
          <QuestionnaireMark
            checked={isChecked}
            invalid={item.isInvalid}
            type={multiple ? "checkbox" : "radio"}
          />
        </Animated.View>
      )}
    </Pressable>
  )
}

function QuestionnaireChoiceDescription({
  className,
  ...props
}: React.ComponentProps<typeof Text>) {
  return (
    <Text
      data-slot="questionnaire-choice-description"
      className={cn("cn-questionnaire-choice-description", className)}
      {...prettyText}
      {...props}
    />
  )
}

function QuestionnaireInput({
  className,
  defaultValue,
  disabled = false,
  onChangeText,
  type,
  value,
  ...props
}: Omit<React.ComponentProps<typeof TextInput>, "defaultValue" | "value"> & {
  defaultValue?: string
  disabled?: boolean
  type?: QuestionnaireInputType
  value?: string
}) {
  const root = useQuestionnaire()
  const item = useQuestionnaireItem()
  const isInChoices = React.use(QuestionnaireChoicesContext)
  const { seed, update } = root
  const { multiple, name } = item
  const isDisabled = item.disabled || disabled
  const isSelected = item.answer.selected.includes(INPUT_ANSWER)
  const inputType = multiple ? "checkbox" : "radio"

  React.useLayoutEffect(() => {
    if (!defaultValue) return
    seed(name, (answer) =>
      seedAnswer({ ...answer, input: defaultValue }, INPUT_ANSWER, multiple)
    )
  }, [defaultValue, multiple, name, seed])
  React.useLayoutEffect(() => {
    if (value === undefined) return
    update(name, (answer) => applyInput(answer, value, multiple))
  }, [multiple, name, update, value])

  return (
    <View
      data-slot="questionnaire-input-wrapper"
      data-nested={isInChoices}
      data-checked={isInChoices && isSelected}
      data-invalid={item.isInvalid}
      className="cn-questionnaire-input-wrapper relative flex-row items-center"
    >
      {isInChoices && item.inputShortcut ? (
        <QuestionnaireShortcut
          checked={isSelected}
          shortcut={item.inputShortcut}
          slot="questionnaire-input-shortcut"
        />
      ) : null}
      <TextInput
        data-slot="questionnaire-input"
        data-invalid={item.isInvalid}
        aria-invalid={item.isInvalid || undefined}
        editable={!isDisabled}
        placeholderTextColorClassName="accent-muted-foreground"
        selectionColorClassName="accent-primary"
        data-nested={isInChoices}
        className={cn(
          "cn-input cn-questionnaire-input min-h-11 w-full flex-1 sm:min-h-0",
          className
        )}
        value={value ?? item.answer.input}
        onChangeText={(text) => {
          onChangeText?.(text)
          if (value === undefined) {
            update(name, (answer) => applyInput(answer, text, multiple))
          }
        }}
        {...getKeyboardProps(type)}
        {...props}
      />
      {isInChoices && !(root.variant === "compact" && !multiple) ? (
        <QuestionnaireMark
          checked={isSelected}
          invalid={item.isInvalid}
          type={inputType}
        />
      ) : null}
    </View>
  )
}

function QuestionnaireError({
  className,
  children,
  ...props
}: React.ComponentProps<typeof Text>) {
  const { isInvalid, required } = useQuestionnaireItem()
  if (!isInvalid) return null
  return (
    <Text
      data-slot="questionnaire-error"
      role="alert"
      accessibilityLiveRegion="assertive"
      className={cn("cn-questionnaire-error text-destructive-text", className)}
      {...props}
    >
      {children ??
        (required
          ? "Choose an answer to continue."
          : "Choose an answer or skip this question.")}
    </Text>
  )
}

function QuestionnaireActions({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  const { isPressOnly } = useQuestionnaire()
  if (isPressOnly) return null
  return (
    <View
      data-slot="questionnaire-actions"
      className={cn(
        "cn-questionnaire-actions min-h-11 w-full flex-row items-center",
        className
      )}
      {...props}
    >
      {renderTextChildren(children)}
    </View>
  )
}

function QuestionnairePrevious({
  children,
  className,
  size = "default",
  variant = "ghost",
  onPress,
  ...props
}: React.ComponentProps<typeof Button>) {
  const { activeItemStatus, goPrevious, progress } = useQuestionnaire()
  if (progress.total <= 1 || progress.first) return null
  return (
    <Button
      data-slot="questionnaire-previous"
      data-size={size}
      data-variant={variant}
      data-status={activeItemStatus}
      size={size}
      variant={variant}
      className={cn("cn-questionnaire-previous min-h-11 sm:min-h-0", className)}
      onPress={(event) => {
        onPress?.(event)
        goPrevious()
      }}
      {...props}
    >
      {children ?? "Previous"}
    </Button>
  )
}

function QuestionnaireSkip({
  children,
  className,
  size = "default",
  variant = "ghost",
  onPress,
  ...props
}: React.ComponentProps<typeof Button>) {
  const { activeItemRequired, activeItemStatus, skip } = useQuestionnaire()
  if (activeItemRequired !== false) return null
  return (
    <Button
      data-slot="questionnaire-skip"
      data-size={size}
      data-variant={variant}
      data-status={activeItemStatus}
      size={size}
      variant={variant}
      className={cn("cn-questionnaire-skip min-h-11 sm:min-h-0", className)}
      onPress={(event) => {
        onPress?.(event)
        skip()
      }}
      {...props}
    >
      {children ?? "Skip"}
    </Button>
  )
}

function QuestionnaireNext({
  children,
  className,
  size = "default",
  variant = "default",
  onPress,
  ...props
}: React.ComponentProps<typeof Button>) {
  const { activeItemStatus, goNext, progress } = useQuestionnaire()
  if (progress.total <= 1 || progress.last) return null
  return (
    <Button
      data-slot="questionnaire-next"
      data-size={size}
      data-variant={variant}
      data-status={activeItemStatus}
      size={size}
      variant={variant}
      className={cn("cn-questionnaire-next min-h-11 sm:min-h-0", className)}
      onPress={(event) => {
        onPress?.(event)
        goNext()
      }}
      {...props}
    >
      {children ?? "Next"}
    </Button>
  )
}

function QuestionnaireSubmit({
  children,
  className,
  size = "default",
  variant = "default",
  onPress,
  ...props
}: React.ComponentProps<typeof Button>) {
  const { activeItemStatus, progress, submit } = useQuestionnaire()
  if (!progress.last) return null
  return (
    <Button
      data-slot="questionnaire-submit"
      data-size={size}
      data-variant={variant}
      data-status={activeItemStatus}
      size={size}
      variant={variant}
      className={cn("cn-questionnaire-submit min-h-11 sm:min-h-0", className)}
      onPress={(event) => {
        onPress?.(event)
        submit()
      }}
      {...props}
    >
      {children ?? "Submit"}
    </Button>
  )
}

export {
  Questionnaire,
  QuestionnaireActions,
  QuestionnaireHeader,
  QuestionnaireChoice,
  QuestionnaireChoiceDescription,
  QuestionnaireChoices,
  QuestionnaireDescription,
  QuestionnaireError,
  QuestionnaireInput,
  QuestionnaireItem,
  QuestionnaireNext,
  QuestionnairePrevious,
  QuestionnaireProgress,
  QuestionnaireSkip,
  QuestionnaireSubmit,
  QuestionnaireTitle,
  shouldAdvanceQuestionnaire,
  useQuestionnaire,
  type QuestionnaireAnswers,
  type QuestionnaireChoiceDefinition,
  type QuestionnaireInputType,
  type QuestionnaireItemDefinition,
  type QuestionnaireItemStatus,
  type QuestionnaireShortcutMode,
  type QuestionnaireVariant,
}
