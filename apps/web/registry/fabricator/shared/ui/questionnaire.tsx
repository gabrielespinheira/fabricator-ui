"use client"

import * as React from "react"
import { cn } from "cn"

import {
  FluidHoverHighlight,
  useFluidHover,
  useMergedRef,
} from "@/registry/bases/__base__/lib/fluid-hover"
import {
  applyAnswer,
  applyInput,
  applySkip,
  EMPTY_ANSWER,
  getChoiceShortcuts,
  getEnabledItems,
  getInputShortcut,
  getItemStatus,
  getItemValidity,
  getMoveIndex,
  getProgress,
  getQuestionnaireKeyAction,
  getStepDirection,
  INPUT_ANSWER,
  type QuestionnaireAnswer,
  type QuestionnaireChoiceDefinition,
  type QuestionnaireInputType,
  type QuestionnaireItemDefinition,
  type QuestionnaireItemStatus,
  type QuestionnaireKeyTarget,
  type QuestionnaireShortcutMode,
  resolveActiveItem,
  seedAnswer,
  shouldAdvanceQuestionnaire,
  upsertItem,
} from "@/registry/bases/__base__/lib/questionnaire-model"
import { mergeProps, useRender } from "@/registry/bases/__base__/lib/use-render"
import {
  type Button,
  buttonVariants,
} from "@/registry/bases/__base__/ui/button"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// One question at a time inside a form, drawn after Relay's agent questions
// so it can dock on a chat input. A choice is a row: its keycap (1, 2, 3…),
// the label, and a radio or checkbox mark at the end. The free-text answer is
// the next row, with the next keycap. Answers are real radio, checkbox and
// text inputs, so `onSubmit` reads them with `FormData`.
//
// Keyboard (getQuestionnaireKeyAction): Up and Down walk the answers without
// choosing, Home and End jump, a keycap picks, Space toggles, Enter chooses
// the focused answer and goes on, ⌘ or Ctrl Enter goes on from anywhere, and
// Escape, Backspace or Left go back. Escape on the first question is left to
// the host, to stop or close.

type QuestionnaireProgressState = {
  current: number
  first: boolean
  last: boolean
  total: number
}

type QuestionnaireNavigationState = {
  disabled: boolean
  shortcut: "Enter" | null
  status: QuestionnaireItemStatus | null
  visible: boolean
}

type AnswerChange = (answer: QuestionnaireAnswer) => QuestionnaireAnswer

type QuestionnaireContextValue = {
  activeItem: string | null
  activeItemRequired: boolean | null
  activeItemStatus: QuestionnaireItemStatus | null
  advanceOnSelect: boolean
  /** The question showing is answered by a press alone, so it needs no buttons. */
  isPressOnly: boolean
  variant: QuestionnaireVariant
  answers: Readonly<Record<string, QuestionnaireAnswer>>
  definitions: readonly QuestionnaireItemDefinition[] | undefined
  progress: QuestionnaireProgressState
  shortcuts: QuestionnaireShortcutMode | undefined
  /** The key that last went down in the questionnaire; null after a press. */
  getLastKey: () => string | null
  /** Answers the item and moves on, or submits the last. */
  answerAndAdvance: (name: string, change: AnswerChange) => void
  /** Moves on, or submits the last question. */
  advance: () => void
  goNext: () => void
  goPrevious: () => void
  register: (item: QuestionnaireItemDefinition) => void
  seed: (name: string, change: AnswerChange) => void
  skip: () => void
  unregister: (name: string) => void
  update: (name: string, change: AnswerChange) => void
}

type QuestionnaireItemContextValue = {
  answer: QuestionnaireAnswer
  disabled: boolean
  errorId: string
  inputShortcut: string | null
  isInvalid: boolean
  multiple: boolean
  name: string
  required: boolean
  shortcuts: ReadonlyMap<string, string>
  status: QuestionnaireItemStatus
  registerChoice: (choice: { value: string; disabled: boolean }) => () => void
  registerDescription: (id: string) => () => void
  registerInput: () => () => void
  setTitleId: (id: string | undefined) => void
}

const QuestionnaireContext =
  React.createContext<QuestionnaireContextValue | null>(null)
const QuestionnaireItemContext =
  React.createContext<QuestionnaireItemContextValue | null>(null)
// A free-text answer among the choices is drawn as the next row.
const QuestionnaireChoicesContext = React.createContext(false)

/** The questionnaire's state and actions, for a control of your own. */
function useQuestionnaire() {
  const context = React.use(QuestionnaireContext)
  if (!context) {
    throw new Error("useQuestionnaire must be used within a Questionnaire.")
  }
  return context
}

function useQuestionnaireItem(part: string) {
  const context = React.use(QuestionnaireItemContext)
  if (!context) {
    throw new Error(`${part} must be used within a QuestionnaireItem.`)
  }
  return context
}

function useControllable<T>(
  value: T | undefined,
  defaultValue: T | undefined,
  onChange: ((value: T) => void) | undefined
) {
  const [own, setOwn] = React.useState(defaultValue)
  const isControlled = value !== undefined
  const current = isControlled ? value : own
  const set = React.useCallback(
    (next: T) => {
      if (!isControlled) setOwn(next)
      onChange?.(next)
    },
    [isControlled, onChange]
  )
  return [current, set] as const
}

function getKeyTarget(element: Element): QuestionnaireKeyTarget {
  if (element.getAttribute("data-slot") === "questionnaire-choice-input") {
    return "choice"
  }
  if (
    element instanceof HTMLTextAreaElement ||
    (element instanceof HTMLElement && element.isContentEditable) ||
    (element instanceof HTMLInputElement &&
      !["button", "checkbox", "radio", "reset", "submit"].includes(
        element.type
      ))
  ) {
    return "input"
  }
  return "control"
}

const ANSWER_SELECTOR =
  "[data-slot=questionnaire-choice-input]:not(:disabled), [data-slot=questionnaire-input]:not(:disabled)"

function getActiveFieldset(form: HTMLFormElement | null) {
  return form?.querySelector<HTMLFieldSetElement>(
    "fieldset[data-slot=questionnaire-item][data-active]"
  )
}

/** Where focus goes when a question shows: its answer, else its first. */
function getEntryControl(fieldset: HTMLFieldSetElement) {
  const answers = Array.from(
    fieldset.querySelectorAll<HTMLInputElement>(ANSWER_SELECTOR)
  )
  return (
    answers.find((input) =>
      input.type === "radio" || input.type === "checkbox"
        ? input.checked
        : input.value.trim().length > 0
    ) ??
    answers[0] ??
    fieldset
  )
}

// The form's own submit event, whichever React types are installed.
type QuestionnaireSubmitEvent = Parameters<
  NonNullable<React.ComponentProps<"form">["onSubmit"]>
>[0]

/** `compact` is a small card for a chat: one line per choice, no radios. */
type QuestionnaireVariant = "default" | "compact"

type QuestionnaireProps = Omit<
  React.ComponentProps<"form">,
  "defaultValue" | "value"
> & {
  /** The items in order, so the server renders the right question, progress and keycaps. */
  items?: readonly QuestionnaireItemDefinition[]
  /** The question showing first, uncontrolled. */
  defaultItem?: string
  /** The question showing, controlled. */
  item?: string
  onItemChange?: (item: string) => void
  /** The keycaps on the answers: numbers by default, `false` for none. */
  shortcuts?: QuestionnaireShortcutMode | false
  /** Picking a single choice with the pointer or its keycap moves on, or submits the last. */
  advanceOnSelect?: boolean
  variant?: QuestionnaireVariant
}

function Questionnaire({
  className,
  advanceOnSelect = false,
  children,
  defaultItem,
  item,
  items,
  noValidate = true,
  onItemChange,
  onKeyDown,
  onKeyDownCapture,
  onPointerDownCapture,
  onReset,
  onSubmit,
  ref,
  shortcuts: shortcutsProp = "numbers",
  variant = "default",
  ...props
}: QuestionnaireProps) {
  const shortcuts = shortcutsProp || undefined
  const formRef = React.useRef<HTMLFormElement>(null)
  const mergedRef = useMergedRef(formRef, ref)
  const [registered, setRegistered] = React.useState<
    readonly QuestionnaireItemDefinition[]
  >([])
  const [answers, setAnswers] = React.useState<
    Readonly<Record<string, QuestionnaireAnswer>>
  >({})
  // Validation and submit read the answers in the same event that changed
  // them, before React renders.
  const answersRef = React.useRef(answers)
  const defaults = React.useRef<Record<string, QuestionnaireAnswer>>({})
  const lastKey = React.useRef<string | null>(null)
  const [direction, setDirection] = React.useState<
    "forward" | "backward" | null
  >(null)
  const [focusRequest, setFocusRequest] = React.useState(0)
  const [submitRequest, setSubmitRequest] = React.useState(0)
  const [wanted, setWanted] = useControllable<string>(
    item,
    defaultItem,
    onItemChange
  )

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
  const canContinue = (name: string) =>
    getItemValidity(getAnswer(answersRef.current, name), getDefinition(name))
      .canContinue

  const setAll = React.useCallback(
    (
      change: (
        all: Readonly<Record<string, QuestionnaireAnswer>>
      ) => Readonly<Record<string, QuestionnaireAnswer>>
    ) => {
      answersRef.current = change(answersRef.current)
      setAnswers(answersRef.current)
    },
    []
  )
  const update = React.useCallback(
    (name: string, change: AnswerChange) => {
      setAll((all) => ({ ...all, [name]: change(all[name] ?? EMPTY_ANSWER) }))
    },
    [setAll]
  )
  const seed = React.useCallback(
    (name: string, change: AnswerChange) => {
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
    setAll((all) => {
      const next = { ...all }
      for (const name of names) {
        next[name] = { ...getAnswer(all, name), attempted: true }
      }
      return next
    })
  }

  // A wanted item that stops being enabled moves on to the first that is.
  React.useEffect(() => {
    if (wanted !== undefined && activeItem && wanted !== activeItem) {
      setWanted(activeItem)
    }
  }, [activeItem, setWanted, wanted])

  const goTo = (name: string | null | undefined) => {
    if (!name) return
    if (name !== activeItem) {
      const to = enabled.findIndex((entry) => entry.name === name)
      setDirection(getStepDirection(progress.index, to))
      setWanted(name)
    }
    setFocusRequest((count) => count + 1)
  }
  const goNext = () => {
    if (!activeItem || progress.last) return
    markAttempted([activeItem])
    goTo(
      canContinue(activeItem) ? enabled[progress.index + 1]?.name : activeItem
    )
  }
  const goPrevious = () => {
    if (progress.index > 0) goTo(enabled[progress.index - 1]?.name)
  }
  // Submits once the answers have rendered, so the form data holds them.
  const submit = () => setSubmitRequest((count) => count + 1)
  const advance = () => {
    if (progress.last) submit()
    else goNext()
  }

  React.useLayoutEffect(() => {
    if (submitRequest) formRef.current?.requestSubmit()
  }, [submitRequest])

  // A move takes focus to the question's answer while focus is in the
  // questionnaire (or nowhere), so arrows and keycaps work at once.
  React.useLayoutEffect(() => {
    if (!focusRequest) return
    const form = formRef.current
    const focused = document.activeElement
    if (
      !form ||
      (focused && focused !== document.body && !form.contains(focused))
    ) {
      return
    }
    const fieldset = getActiveFieldset(form)
    if (fieldset) getEntryControl(fieldset).focus({ preventScroll: true })
  }, [focusRequest])

  function handleKeyDown(event: React.KeyboardEvent<HTMLFormElement>) {
    const form = formRef.current
    const target = event.target
    // Keys from a portal (a menu opened inside) bubble here through React.
    if (
      event.defaultPrevented ||
      !form ||
      !(target instanceof Element) ||
      !form.contains(target)
    ) {
      return
    }
    const fieldset = getActiveFieldset(form)
    const action = getQuestionnaireKeyAction({
      key: event.key,
      altKey: event.altKey,
      ctrlKey: event.ctrlKey,
      metaKey: event.metaKey,
      shiftKey: event.shiftKey,
      isComposing: event.nativeEvent.isComposing || event.keyCode === 229,
      target: getKeyTarget(target),
      isFirst: progress.index <= 0,
      shortcuts,
    })
    if (!action || !fieldset) return
    switch (action.type) {
      case "move": {
        const answerElements = Array.from(
          fieldset.querySelectorAll<HTMLInputElement>(ANSWER_SELECTOR)
        )
        const index = answerElements.indexOf(target as HTMLInputElement)
        const next =
          answerElements[getMoveIndex(index, answerElements.length, action.to)]
        if (!next) return
        // Also keeps a radio's own arrows from choosing it.
        event.preventDefault()
        next.focus()
        return
      }
      case "pick": {
        const row = fieldset.querySelector<HTMLElement>(
          `[data-shortcut="${action.shortcut}"]`
        )
        const input = row?.querySelector<HTMLInputElement>(ANSWER_SELECTOR)
        if (!input) return
        event.preventDefault()
        if (event.repeat) return
        input.focus()
        if (input.type !== "radio" && input.type !== "checkbox") return
        // Picking the chosen single choice again still moves on.
        if (input.type === "radio" && input.checked && advanceOnSelect) {
          advance()
          return
        }
        input.click()
        return
      }
      case "confirm":
        event.preventDefault()
        if (event.repeat) return
        if (
          target instanceof HTMLInputElement &&
          target.type === "radio" &&
          !target.checked
        ) {
          target.click()
        }
        advance()
        return
      case "advance":
        event.preventDefault()
        if (!event.repeat) advance()
        return
      case "back":
        event.preventDefault()
        if (!event.repeat) goPrevious()
        return
      case "forward":
        event.preventDefault()
        if (
          !event.repeat &&
          activeItem &&
          getItemStatus(getAnswer(answersRef.current, activeItem)) !==
            "unanswered"
        ) {
          goNext()
        }
        return
    }
  }

  function handleSubmit(event: QuestionnaireSubmitEvent) {
    const names = enabled.map((entry) => entry.name)
    markAttempted(names)
    const blocked = names.find((name) => !canContinue(name))
    if (blocked) {
      event.preventDefault()
      goTo(blocked)
      return
    }
    onSubmit?.(event)
  }

  function handleReset(event: React.FormEvent<HTMLFormElement>) {
    onReset?.(event)
    if (event.defaultPrevented) return
    setAll(() => ({ ...defaults.current }))
    goTo(resolveActiveItem(enabled, defaultItem))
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
    activeItem,
    activeItemRequired: activeItem
      ? Boolean(getDefinition(activeItem).required)
      : null,
    activeItemStatus: activeItem
      ? getItemStatus(getAnswer(answers, activeItem))
      : null,
    advanceOnSelect,
    isPressOnly,
    variant,
    answers,
    definitions: items,
    progress,
    shortcuts,
    getLastKey: () => lastKey.current,
    answerAndAdvance: (name, change) => {
      update(name, change)
      advance()
    },
    advance,
    goNext,
    goPrevious,
    register,
    seed,
    skip: () => {
      if (!activeItem || getDefinition(activeItem).required) return
      update(activeItem, applySkip)
      if (progress.last) submit()
      else goTo(enabled[progress.index + 1]?.name)
    },
    unregister,
    update,
  }

  return (
    <QuestionnaireContext value={context}>
      <form
        ref={mergedRef}
        data-slot="questionnaire"
        data-variant={variant}
        data-advance-on-select={advanceOnSelect ? "" : undefined}
        data-shortcuts={shortcuts}
        data-direction={direction ?? undefined}
        noValidate={noValidate}
        className={cn(
          "cn-questionnaire flex w-full min-w-0 flex-col",
          variant === "compact" && "@container/questionnaire",
          className
        )}
        onKeyDownCapture={(event) => {
          onKeyDownCapture?.(event)
          lastKey.current = event.key
        }}
        onPointerDownCapture={(event) => {
          onPointerDownCapture?.(event)
          lastKey.current = null
        }}
        onKeyDown={(event) => {
          handleKeyDown(event)
          onKeyDown?.(event)
        }}
        onSubmit={handleSubmit}
        onReset={handleReset}
        {...props}
      >
        {children}
      </form>
    </QuestionnaireContext>
  )
}

/** The row above the questions: the progress at the start, actions such as Stop at the end. */
function QuestionnaireHeader({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="questionnaire-header"
      className={cn(
        "cn-questionnaire-header flex min-w-0 items-center justify-between",
        className
      )}
      {...props}
    />
  )
}

function QuestionnaireProgress({
  className,
  children,
  render,
  ...props
}: useRender.ComponentProps<"div", QuestionnaireProgressState>) {
  const { progress, variant } = useQuestionnaire()
  const { current, first, last, total } = progress
  const label = total ? `Question ${current} of ${total}` : undefined
  return useRender({
    defaultTagName: "div",
    render,
    state: { current, first, last, total, slot: "questionnaire-progress" },
    stateAttributesMapping: {
      current: () => null,
      first: () => null,
      last: () => null,
      total: () => null,
    },
    props: mergeProps<"div">(
      {
        role: "progressbar",
        "aria-label": "Questionnaire progress",
        "aria-live": "polite",
        "aria-valuemin": total ? 1 : undefined,
        "aria-valuemax": total || undefined,
        "aria-valuenow": total ? current : undefined,
        "aria-valuetext": label,
        className: cn(
          "cn-questionnaire-progress flex min-h-[1lh] w-fit items-center tabular-nums",
          className
        ),
        children: children ?? (
          <>
            {total > 1 && variant === "default" && (
              <span
                aria-hidden
                data-slot="questionnaire-progress-steps"
                className="cn-questionnaire-progress-steps flex items-center"
              >
                {Array.from({ length: total }, (_, index) => (
                  <span
                    key={index}
                    data-slot="questionnaire-progress-step"
                    data-state={
                      index + 1 < current
                        ? "done"
                        : index + 1 === current
                          ? "current"
                          : "upcoming"
                    }
                    className="cn-questionnaire-progress-step block"
                  />
                ))}
              </span>
            )}
            <span data-slot="questionnaire-progress-label">
              {variant === "compact" && total
                ? `${current} of ${total}`
                : label}
            </span>
          </>
        ),
      },
      props
    ),
  })
}

type QuestionnaireItemProps = Omit<
  React.ComponentProps<"fieldset">,
  "name" | "value"
> & {
  name: string
  disabled?: boolean
  /** Shows the error and blocks moving on, for validation of your own. */
  invalid?: boolean
  multiple?: boolean
  required?: boolean
  onStatusChange?: (status: QuestionnaireItemStatus) => void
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
  "aria-describedby": ariaDescribedBy,
  ...props
}: QuestionnaireItemProps) {
  const root = useQuestionnaire()
  const { register, unregister } = root
  const answer = root.answers[name] ?? EMPTY_ANSWER
  const status = getItemStatus(answer)
  const { isInvalid } = getItemValidity(answer, { disabled, invalid, required })
  const isActive = !disabled && root.activeItem === name
  const lastStatus = React.useRef(status)
  const errorId = React.useId()
  const [titleId, setTitleId] = React.useState<string | undefined>()
  const [descriptionIds, setDescriptionIds] = React.useState<string[]>([])
  const [choices, setChoices] = React.useState<
    { value: string; disabled: boolean; order: number }[]
  >([])
  const [inputCount, setInputCount] = React.useState(0)
  const order = React.useRef(0)

  React.useLayoutEffect(() => {
    register({ name, disabled, invalid, multiple, required })
  }, [disabled, invalid, multiple, name, register, required])
  React.useLayoutEffect(() => () => unregister(name), [name, unregister])
  React.useEffect(() => {
    if (lastStatus.current === status) return
    lastStatus.current = status
    onStatusChange?.(status)
  }, [onStatusChange, status])

  const registerChoice = React.useCallback(
    (choice: { value: string; disabled: boolean }) => {
      const entry = { ...choice, order: order.current++ }
      setChoices((all) => [...all, entry])
      return () => setChoices((all) => all.filter((item) => item !== entry))
    },
    []
  )
  const registerDescription = React.useCallback((id: string) => {
    setDescriptionIds((all) => [...all, id])
    return () => setDescriptionIds((all) => all.filter((item) => item !== id))
  }, [])
  const registerInput = React.useCallback(() => {
    setInputCount((count) => count + 1)
    return () => setInputCount((count) => count - 1)
  }, [])

  const definitionChoices = root.definitions?.find(
    (entry) => entry.name === name
  )?.choices
  const renderedChoices = React.useMemo<QuestionnaireChoiceDefinition[]>(
    () =>
      [...choices]
        .sort((a, b) => a.order - b.order)
        .map(({ value, disabled }) => ({ value, disabled })),
    [choices]
  )
  const shortcuts = React.useMemo(
    () =>
      getChoiceShortcuts(definitionChoices ?? renderedChoices, root.shortcuts),
    [definitionChoices, renderedChoices, root.shortcuts]
  )
  const inputShortcut =
    inputCount > 0 ? getInputShortcut(shortcuts, root.shortcuts) : null

  const context: QuestionnaireItemContextValue = {
    answer,
    disabled,
    errorId,
    inputShortcut,
    isInvalid,
    multiple,
    name,
    required,
    shortcuts,
    status,
    registerChoice,
    registerDescription,
    registerInput,
    setTitleId,
  }

  const describedBy =
    [ariaDescribedBy, ...descriptionIds, isInvalid ? errorId : undefined]
      .filter(Boolean)
      .join(" ") || undefined

  return (
    <QuestionnaireItemContext value={context}>
      <fieldset
        data-slot="questionnaire-item"
        data-active={isActive ? "" : undefined}
        data-status={status}
        data-multiple={multiple ? "" : undefined}
        data-required={required ? "" : undefined}
        data-invalid={isInvalid ? "" : undefined}
        data-disabled={disabled ? "" : undefined}
        aria-labelledby={titleId}
        aria-describedby={describedBy}
        aria-invalid={isInvalid || undefined}
        disabled={disabled}
        hidden={!isActive}
        inert={!isActive}
        tabIndex={-1}
        className={cn(
          "cn-questionnaire-item min-w-0 border-0 p-0 outline-none",
          className
        )}
        {...props}
      >
        {children}
      </fieldset>
    </QuestionnaireItemContext>
  )
}

function QuestionnaireTitle({
  className,
  id,
  render,
  ...props
}: useRender.ComponentProps<"legend">) {
  const { setTitleId } = useQuestionnaireItem("QuestionnaireTitle")
  const { progress } = useQuestionnaire()
  const ownId = React.useId()
  const titleId = id ?? ownId
  React.useLayoutEffect(() => {
    setTitleId(titleId)
    return () => setTitleId(undefined)
  }, [setTitleId, titleId])
  return useRender({
    defaultTagName: "legend",
    render,
    // A compact card keeps room for "1 of 3" beside the title.
    state: { slot: "questionnaire-title", counted: progress.total > 1 },
    props: mergeProps<"legend">(
      {
        id: titleId,
        className: cn(
          "cn-questionnaire-title cn-font-heading text-pretty",
          className
        ),
      },
      props
    ),
  })
}

function QuestionnaireDescription({
  className,
  id,
  render,
  ...props
}: useRender.ComponentProps<"p">) {
  const { registerDescription } = useQuestionnaireItem(
    "QuestionnaireDescription"
  )
  const ownId = React.useId()
  const descriptionId = id ?? ownId
  React.useLayoutEffect(
    () => registerDescription(descriptionId),
    [descriptionId, registerDescription]
  )
  return useRender({
    defaultTagName: "p",
    render,
    state: { slot: "questionnaire-description" },
    props: mergeProps<"p">(
      {
        id: descriptionId,
        className: cn(
          "cn-questionnaire-description text-pretty text-muted-foreground",
          className
        ),
      },
      props
    ),
  })
}

type QuestionnaireChoicesState = { shortcuts: QuestionnaireShortcutMode | null }

function QuestionnaireChoices({
  className,
  children,
  ref,
  render,
  ...props
}: useRender.ComponentProps<"div", QuestionnaireChoicesState>) {
  const { shortcuts } = useQuestionnaire()
  const fluid = useFluidHover<HTMLDivElement>({
    items: "[data-slot=questionnaire-choice]",
    axis: "y",
  })
  const element = useRender({
    defaultTagName: "div",
    render,
    ref: ref ? [fluid.attach, ref] : fluid.attach,
    state: { shortcuts: shortcuts ?? null, slot: "questionnaire-choices" },
    stateAttributesMapping: { shortcuts: () => null },
    props: mergeProps<"div">(
      {
        className: cn(
          "cn-questionnaire-choices group/questionnaire-choices relative isolate grid min-w-0",
          className
        ),
        children: (
          <>
            <FluidHoverHighlight hover={fluid.hover} />
            {children}
          </>
        ),
      },
      fluid.props,
      props
    ),
  })
  return (
    <QuestionnaireChoicesContext value={true}>
      {element}
    </QuestionnaireChoicesContext>
  )
}

type QuestionnaireChoiceState = {
  checked: boolean
  disabled: boolean
  invalid: boolean
  shortcut: string | null
  type: "checkbox" | "radio"
}

/** The mark at a row's end: a radio's dot or a checkbox's check, and the arrow where a pick moves on. */
function QuestionnaireMark({ type }: { type: "checkbox" | "radio" }) {
  return (
    <span
      aria-hidden
      data-slot="questionnaire-choice-indicator"
      data-type={type}
      className="cn-questionnaire-choice-indicator pointer-events-none relative inline-flex shrink-0 items-center justify-center"
    >
      <span
        data-slot="questionnaire-choice-indicator-dot"
        className="cn-questionnaire-choice-indicator-dot absolute"
      />
      <IconPlaceholder
        data-slot="questionnaire-choice-indicator-check"
        className="cn-questionnaire-choice-check absolute"
        lucide="CheckIcon"
        tabler="IconCheck"
        hugeicons="Tick02Icon"
        phosphor="CheckIcon"
        remixicon="RiCheckLine"
      />
      <IconPlaceholder
        data-slot="questionnaire-choice-advance"
        className="cn-questionnaire-choice-advance absolute"
        lucide="ArrowRightIcon"
        tabler="IconArrowRight"
        hugeicons="ArrowRight02Icon"
        phosphor="ArrowRightIcon"
        remixicon="RiArrowRightLine"
      />
    </span>
  )
}

type QuestionnaireChoiceProps = Omit<
  useRender.ComponentProps<"label", QuestionnaireChoiceState>,
  "onChange"
> & {
  value: string
  checked?: boolean
  defaultChecked?: boolean
  disabled?: boolean
  onChange?: React.ChangeEventHandler<HTMLInputElement>
}

function QuestionnaireChoice({
  children,
  className,
  checked,
  defaultChecked = false,
  disabled = false,
  onChange,
  render,
  value,
  ...props
}: QuestionnaireChoiceProps) {
  const root = useQuestionnaire()
  const item = useQuestionnaireItem("QuestionnaireChoice")
  const { seed, update } = root
  const { multiple, name, registerChoice } = item
  const inputId = React.useId()
  const isControlled = checked !== undefined
  const isDisabled = item.disabled || disabled
  const isSkipped = item.status === "skipped"
  const isChecked = isControlled
    ? !isSkipped && checked
    : item.answer.selected.includes(value)
  const shortcut = item.shortcuts.get(value) ?? null
  const type = multiple ? "checkbox" : "radio"

  React.useLayoutEffect(
    () => registerChoice({ value, disabled }),
    [disabled, registerChoice, value]
  )
  React.useLayoutEffect(() => {
    if (!defaultChecked) return
    seed(name, (answer) => seedAnswer(answer, value, multiple))
  }, [defaultChecked, multiple, name, seed, value])
  React.useLayoutEffect(() => {
    if (checked === undefined) return
    update(name, (answer) => applyAnswer(answer, value, checked, multiple))
  }, [checked, multiple, name, update, value])

  function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
    onChange?.(event)
    if (event.defaultPrevented) return
    const next = event.target.checked
    const change = (answer: QuestionnaireAnswer) =>
      applyAnswer(answer, value, next, multiple)
    const key = root.getLastKey()
    const isAdvancing =
      root.advanceOnSelect &&
      next &&
      shouldAdvanceQuestionnaire({
        type,
        isPointer: key === null,
        key,
        shortcuts: root.shortcuts ?? null,
      })
    if (isAdvancing) root.answerAndAdvance(name, change)
    else if (!isControlled || (isSkipped && checked === next)) {
      update(name, change)
    }
  }

  // A press on the chosen single choice changes nothing, so it moves on here.
  function handleClick(event: React.MouseEvent<HTMLInputElement>) {
    if (
      root.advanceOnSelect &&
      type === "radio" &&
      isChecked &&
      event.detail > 0
    ) {
      root.advance()
    }
  }

  const state: QuestionnaireChoiceState = {
    checked: isChecked,
    disabled: isDisabled,
    invalid: item.isInvalid,
    shortcut,
    type,
  }

  return useRender({
    defaultTagName: "label",
    render,
    state: { ...state, slot: "questionnaire-choice" },
    stateAttributesMapping: {
      checked: (on): Record<string, string> =>
        on ? { "data-checked": "" } : { "data-unchecked": "" },
      shortcut: (key) => (key ? { "data-shortcut": key } : null),
    },
    props: mergeProps<"label">(
      {
        htmlFor: inputId,
        className: cn(
          "cn-questionnaire-choice group/questionnaire-choice relative flex cursor-pointer items-center text-start outline-none select-none",
          "data-disabled:pointer-events-none data-disabled:cursor-not-allowed data-disabled:opacity-50",
          className
        ),
        children: (
          <>
            <input
              id={inputId}
              data-slot="questionnaire-choice-input"
              type={type}
              name={isSkipped ? undefined : name}
              value={value}
              checked={isChecked}
              disabled={isDisabled}
              aria-invalid={item.isInvalid || undefined}
              aria-keyshortcuts={shortcut ?? undefined}
              onChange={handleChange}
              onClick={handleClick}
              className="cn-questionnaire-choice-input absolute inset-0 z-10 m-0 size-full cursor-pointer appearance-none opacity-0"
            />
            <span
              aria-hidden
              hidden={!shortcut}
              data-slot="questionnaire-choice-shortcut"
              className="cn-questionnaire-choice-shortcut cn-questionnaire-shortcut pointer-events-none inline-flex shrink-0 items-center justify-center select-none"
            >
              {shortcut}
            </span>
            <span
              data-slot="questionnaire-choice-label"
              className="cn-questionnaire-choice-label cn-questionnaire-choice-content flex min-w-0 flex-1 flex-col"
            >
              {children}
            </span>
            <QuestionnaireMark type={type} />
          </>
        ),
      },
      props
    ),
  })
}

function QuestionnaireChoiceDescription({
  className,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="questionnaire-choice-description"
      className={cn("cn-questionnaire-choice-description", className)}
      {...props}
    />
  )
}

type QuestionnaireInputState = {
  disabled: boolean
  filled: boolean
  invalid: boolean
}

function QuestionnaireInput({
  className,
  defaultValue,
  disabled = false,
  onChange,
  render,
  type = "text",
  value,
  ...props
}: Omit<
  useRender.ComponentProps<"input", QuestionnaireInputState>,
  "form" | "name" | "type" | "defaultValue" | "value"
> & {
  type?: QuestionnaireInputType
  defaultValue?: string
  value?: string
}) {
  const root = useQuestionnaire()
  const item = useQuestionnaireItem("QuestionnaireInput")
  const isInChoices = React.use(QuestionnaireChoicesContext)
  const { seed, update } = root
  const { multiple, name, registerInput } = item
  const isDisabled = item.disabled || disabled
  const text = value ?? item.answer.input
  const isSelected =
    item.status !== "skipped" && item.answer.selected.includes(INPUT_ANSWER)
  const isFilled = text.trim().length > 0
  const shortcut = isInChoices ? item.inputShortcut : null
  const type_ = multiple ? "checkbox" : "radio"

  React.useLayoutEffect(
    () => (isInChoices ? registerInput() : undefined),
    [isInChoices, registerInput]
  )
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

  const input = useRender({
    defaultTagName: "input",
    render,
    state: {
      disabled: isDisabled,
      filled: isFilled,
      invalid: item.isInvalid,
      slot: "questionnaire-input",
    },
    stateAttributesMapping: {
      filled: (on): Record<string, string> =>
        on ? { "data-filled": "" } : { "data-empty": "" },
    },
    props: mergeProps<"input">(
      {
        type,
        // Only the chosen answer goes in the form data.
        name: isSelected ? name : undefined,
        value: text,
        disabled: isDisabled,
        "aria-invalid": item.isInvalid || undefined,
        "aria-keyshortcuts": shortcut ?? undefined,
        onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
          onChange?.(event)
          if (event.defaultPrevented || value !== undefined) return
          const next = event.target.value
          update(name, (answer) => applyInput(answer, next, multiple))
        },
        className: cn(
          "cn-input cn-questionnaire-input w-full min-w-0 outline-none disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
          "selection:bg-primary selection:text-primary-foreground placeholder:text-muted-foreground",
          className
        ),
      },
      props
    ),
  })

  return (
    <div
      data-slot="questionnaire-input-wrapper"
      data-nested={isInChoices ? "" : undefined}
      data-checked={isInChoices && isSelected ? "" : undefined}
      data-shortcut={shortcut ?? undefined}
      data-type={type_}
      data-disabled={isDisabled ? "" : undefined}
      data-invalid={item.isInvalid ? "" : undefined}
      className="cn-questionnaire-input-wrapper group/questionnaire-input relative flex min-w-0 items-center"
    >
      {isInChoices && (
        <span
          aria-hidden
          hidden={!shortcut}
          data-slot="questionnaire-input-shortcut"
          className="cn-questionnaire-input-shortcut cn-questionnaire-shortcut pointer-events-none inline-flex shrink-0 items-center justify-center select-none"
        >
          {shortcut}
        </span>
      )}
      {input}
      {isInChoices && <QuestionnaireMark type={type_} />}
    </div>
  )
}

type QuestionnaireErrorState = { invalid: boolean }

function QuestionnaireError({
  className,
  children,
  id,
  render,
  ...props
}: useRender.ComponentProps<"p", QuestionnaireErrorState>) {
  const { errorId, isInvalid, required } =
    useQuestionnaireItem("QuestionnaireError")
  return useRender({
    defaultTagName: "p",
    render,
    state: { invalid: isInvalid, slot: "questionnaire-error" },
    props: mergeProps<"p">(
      {
        id: id ?? errorId,
        role: isInvalid ? "alert" : undefined,
        hidden: !isInvalid,
        className: cn(
          "cn-questionnaire-error text-destructive-text",
          className
        ),
        children:
          children ??
          (required
            ? "Choose an answer to continue."
            : "Choose an answer or skip this question."),
      },
      props
    ),
  })
}

function QuestionnaireActions({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const { isPressOnly } = useQuestionnaire()
  return (
    <div
      data-slot="questionnaire-actions"
      className={cn(
        "cn-questionnaire-actions w-full grid-cols-[minmax(0,1fr)_auto_auto] items-center",
        isPressOnly ? "hidden" : "grid",
        className
      )}
      {...props}
    />
  )
}

type QuestionnaireNavigationProps = useRender.ComponentProps<
  "button",
  QuestionnaireNavigationState
> &
  Pick<React.ComponentProps<typeof Button>, "size" | "variant">

/** The ↵ on Next and Submit, for a keyboard; touch screens hide it. */
function QuestionnaireKey() {
  return (
    <kbd
      aria-hidden
      data-slot="questionnaire-key"
      className="cn-questionnaire-key pointer-events-none inline-flex items-center justify-center font-sans"
    >
      ↵
    </kbd>
  )
}

function useNavigationButton({
  slot,
  className,
  visible,
  shortcut,
  onPress,
  props: {
    children,
    disabled = false,
    onClick,
    render,
    size = "default",
    tabIndex,
    type = "button",
    variant,
    ...props
  },
}: {
  slot: string
  className: string
  visible: boolean
  shortcut: "Enter" | null
  onPress?: () => void
  props: QuestionnaireNavigationProps
}) {
  const { activeItemStatus } = useQuestionnaire()
  const state: QuestionnaireNavigationState = {
    disabled,
    shortcut: visible && !disabled ? shortcut : null,
    status: activeItemStatus,
    visible,
  }
  return useRender({
    defaultTagName: "button",
    render,
    state: { ...state, slot, size, variant },
    stateAttributesMapping: {
      visible: () => null,
      shortcut: () => null,
      status: (status) => (status ? { "data-status": status } : null),
    },
    props: mergeProps<"button">(
      {
        type,
        disabled,
        hidden: !visible,
        inert: !visible,
        "aria-hidden": !visible || undefined,
        "aria-keyshortcuts": state.shortcut ?? undefined,
        tabIndex: visible ? tabIndex : -1,
        onClick: (event: React.MouseEvent<HTMLButtonElement>) => {
          onClick?.(event)
          if (!event.defaultPrevented) onPress?.()
        },
        className: cn(buttonVariants({ size, variant }), className),
        children,
      },
      props
    ),
  })
}

function QuestionnairePrevious({
  children,
  className,
  variant = "ghost",
  ...props
}: QuestionnaireNavigationProps) {
  const { goPrevious, progress } = useQuestionnaire()
  return useNavigationButton({
    slot: "questionnaire-previous",
    className: cn(
      "cn-questionnaire-previous col-start-1 row-start-1 justify-self-start",
      className
    ),
    visible: progress.total > 1 && !progress.first,
    shortcut: null,
    onPress: goPrevious,
    props: { ...props, variant, children: children ?? "Previous" },
  })
}

function QuestionnaireSkip({
  children,
  className,
  variant = "ghost",
  ...props
}: QuestionnaireNavigationProps) {
  const { activeItemRequired, skip } = useQuestionnaire()
  return useNavigationButton({
    slot: "questionnaire-skip",
    className: cn(
      "cn-questionnaire-skip col-start-2 row-start-1 justify-self-end",
      className
    ),
    visible: activeItemRequired === false,
    shortcut: null,
    onPress: skip,
    props: { ...props, variant, children: children ?? "Skip" },
  })
}

function QuestionnaireNext({
  children,
  className,
  variant = "default",
  ...props
}: QuestionnaireNavigationProps) {
  const { goNext, progress } = useQuestionnaire()
  return useNavigationButton({
    slot: "questionnaire-next",
    className: cn(
      "cn-questionnaire-next col-start-3 row-start-1 justify-self-end",
      className
    ),
    visible: progress.total > 1 && !progress.last,
    shortcut: "Enter",
    onPress: goNext,
    props: {
      ...props,
      variant,
      children: (
        <>
          {children ?? "Next"}
          <QuestionnaireKey />
        </>
      ),
    },
  })
}

function QuestionnaireSubmit({
  children,
  className,
  variant = "default",
  type = "submit",
  ...props
}: QuestionnaireNavigationProps) {
  const { progress } = useQuestionnaire()
  return useNavigationButton({
    slot: "questionnaire-submit",
    className: cn(
      "cn-questionnaire-submit col-start-3 row-start-1 justify-self-end",
      className
    ),
    visible: progress.total > 0 && progress.last,
    shortcut: "Enter",
    props: {
      ...props,
      type,
      variant,
      children: (
        <>
          {children ?? "Submit"}
          <QuestionnaireKey />
        </>
      ),
    },
  })
}

export {
  Questionnaire,
  QuestionnaireActions,
  QuestionnaireChoice,
  QuestionnaireChoiceDescription,
  QuestionnaireChoices,
  QuestionnaireDescription,
  QuestionnaireError,
  QuestionnaireHeader,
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
  type QuestionnaireChoiceDefinition,
  type QuestionnaireInputType,
  type QuestionnaireItemDefinition,
  type QuestionnaireItemStatus,
  type QuestionnaireShortcutMode,
  type QuestionnaireVariant,
}
