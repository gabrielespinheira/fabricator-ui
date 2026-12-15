// A questionnaire's rules, shared by the website and React Native: which item
// is showing, what counts as an answer, when it may continue, and what a key
// does. No DOM or React Native imports, so these stay testable anywhere.

export type QuestionnaireItemStatus = "unanswered" | "answered" | "skipped"
export type QuestionnaireShortcutMode = "letters" | "numbers"
export type QuestionnaireChoiceDefinition = {
  disabled?: boolean
  value: string
}
export type QuestionnaireItemDefinition = {
  choices?: readonly QuestionnaireChoiceDefinition[]
  disabled?: boolean
  invalid?: boolean
  multiple?: boolean
  name: string
  required?: boolean
}
export type QuestionnaireInputType =
  | "date"
  | "datetime-local"
  | "email"
  | "month"
  | "number"
  | "password"
  | "search"
  | "tel"
  | "text"
  | "time"
  | "url"
  | "week"

export type QuestionnaireAnswer = {
  selected: readonly string[]
  input: string
  skipped: boolean
  attempted: boolean
}

/** Where the free-text field sits among an item's selected answers. */
export const INPUT_ANSWER = "\u0000input"

export const EMPTY_ANSWER: QuestionnaireAnswer = {
  selected: [],
  input: "",
  skipped: false,
  attempted: false,
}

const LETTERS = Array.from({ length: 26 }, (_, index) =>
  String.fromCharCode(65 + index)
)
const NUMBERS = Array.from({ length: 9 }, (_, index) => String(index + 1))

function getShortcutKeys(mode: QuestionnaireShortcutMode | undefined) {
  if (mode === "letters") return LETTERS
  if (mode === "numbers") return NUMBERS
  return []
}

export function getEnabledItems<Item extends { disabled?: boolean }>(
  items: readonly Item[]
) {
  return items.filter((item) => !item.disabled)
}

/** The item to show: the wanted one if it can be, otherwise the first that can. */
export function resolveActiveItem(
  enabled: readonly { name: string }[],
  wanted: string | undefined
) {
  if (wanted && enabled.some((item) => item.name === wanted)) return wanted
  return enabled[0]?.name ?? null
}

export function getProgress(
  enabled: readonly { name: string }[],
  active: string | null
) {
  const index = enabled.findIndex((item) => item.name === active)
  const total = enabled.length
  return {
    index,
    current: index + 1,
    total,
    first: total > 0 && index === 0,
    last: total > 0 && index === total - 1,
  }
}

/** Items in the order they mounted; an item that changes keeps its place. */
export function upsertItem<Item extends { name: string }>(
  items: readonly Item[],
  item: Item
) {
  return items.some((entry) => entry.name === item.name)
    ? items.map((entry) => (entry.name === item.name ? item : entry))
    : [...items, item]
}

function setSelected(
  selected: readonly string[],
  id: string,
  isOn: boolean,
  multiple: boolean
) {
  if (!isOn) return selected.filter((entry) => entry !== id)
  if (!multiple) return [id]
  return selected.includes(id) ? selected : [...selected, id]
}

export function applyAnswer(
  answer: QuestionnaireAnswer,
  id: string,
  isOn: boolean,
  multiple: boolean
): QuestionnaireAnswer {
  return {
    ...answer,
    skipped: isOn ? false : answer.skipped,
    selected: setSelected(answer.selected, id, isOn, multiple),
  }
}

/** A default answer: a single-answer item keeps the first one it gets. */
export function seedAnswer(
  answer: QuestionnaireAnswer,
  id: string,
  multiple: boolean
): QuestionnaireAnswer {
  if (!multiple && answer.selected.length > 0) return answer
  return applyAnswer(answer, id, true, multiple)
}

export function applyInput(
  answer: QuestionnaireAnswer,
  text: string,
  multiple: boolean
): QuestionnaireAnswer {
  return applyAnswer(
    { ...answer, input: text },
    INPUT_ANSWER,
    text.trim().length > 0,
    multiple
  )
}

export function applySkip(answer: QuestionnaireAnswer): QuestionnaireAnswer {
  return { ...answer, selected: [], skipped: true }
}

export function getItemStatus(
  answer: QuestionnaireAnswer
): QuestionnaireItemStatus {
  if (answer.skipped) return "skipped"
  return answer.selected.length > 0 ? "answered" : "unanswered"
}

/** Whether an item may be left behind, and whether to show its error. */
export function getItemValidity(
  answer: QuestionnaireAnswer,
  {
    disabled = false,
    invalid = false,
    required = false,
  }: Pick<QuestionnaireItemDefinition, "disabled" | "invalid" | "required">
) {
  const status = getItemStatus(answer)
  const isSkipped = status === "skipped" && !required
  const canContinue =
    disabled || isSkipped || (!invalid && status === "answered")
  return {
    canContinue,
    isInvalid:
      !disabled &&
      !isSkipped &&
      (invalid || (answer.attempted && !canContinue)),
  }
}

/** What `onSubmit` receives for an item, as a form's data would hold it. */
export function getAnswerValue(answer: QuestionnaireAnswer, multiple: boolean) {
  const values = answer.selected.map((id) =>
    id === INPUT_ANSWER ? answer.input : id
  )
  return multiple ? values : values[0]
}

/** The keycaps for an item's choices. Disabled choices don't take one. */
export function getChoiceShortcuts(
  choices: readonly QuestionnaireChoiceDefinition[],
  mode: QuestionnaireShortcutMode | undefined
) {
  const shortcuts = new Map<string, string>()
  const keys = getShortcutKeys(mode)
  for (const choice of choices) {
    if (choice.disabled) continue
    const key = keys[shortcuts.size]
    if (!key) break
    shortcuts.set(choice.value, key)
  }
  return shortcuts
}

const KEYBOARD_TYPES = {
  email: "email-address",
  number: "numeric",
  tel: "phone-pad",
  url: "url",
} as const

/** What a text field needs for the website's input `type`. */
export function getKeyboardProps(type: QuestionnaireInputType | undefined) {
  if (type === "password") return { secureTextEntry: true }
  if (
    type === "email" ||
    type === "number" ||
    type === "tel" ||
    type === "url"
  ) {
    return { keyboardType: KEYBOARD_TYPES[type] }
  }
  return {}
}

/**
 * The free-text field's keycap: the one after the item's last choice, so
 * "Other" reads as the next option. Null past the last key.
 */
export function getInputShortcut(
  choiceShortcuts: ReadonlyMap<string, string>,
  mode: QuestionnaireShortcutMode | undefined
) {
  return getShortcutKeys(mode)[choiceShortcuts.size] ?? null
}

/** The shortcut a key press names, as the keycaps show it, or null. */
export function getShortcutFromKey(
  key: string,
  mode: QuestionnaireShortcutMode | undefined
) {
  if (key.length !== 1) return null
  const shortcut = mode === "letters" ? key.toUpperCase() : key
  return getShortcutKeys(mode).includes(shortcut) ? shortcut : null
}

/**
 * Whether picking a choice moves to the next question (or submits the last):
 * a single choice picked with the pointer or by its shortcut. The arrows and
 * space only walk the choices, and a multiple choice takes several picks.
 */
export function shouldAdvanceQuestionnaire({
  type,
  isPointer,
  key,
  shortcuts,
}: {
  type: "checkbox" | "radio"
  isPointer: boolean
  key: string | null
  shortcuts: QuestionnaireShortcutMode | null
}) {
  if (type !== "radio") return false
  if (isPointer) return true
  return (
    key !== null && getShortcutFromKey(key, shortcuts ?? undefined) !== null
  )
}

/** Where focus is when a key goes down inside a questionnaire. */
export type QuestionnaireKeyTarget =
  /** A choice row's radio or checkbox. */
  | "choice"
  /** The free-text answer. */
  | "input"
  /** Anything else inside: a button, the item itself. */
  | "control"

export type QuestionnaireKeyAction =
  /** Move focus between the item's answers, wrapping at the ends. */
  | { type: "move"; to: "next" | "previous" | "first" | "last" }
  /** The answer with this keycap: check it, or focus the free text. */
  | { type: "pick"; shortcut: string }
  /** Enter on an answer: choose the focused single choice, then go on. */
  | { type: "confirm" }
  /** ⌘ or Ctrl with Enter: go on (or submit) from anywhere. */
  | { type: "advance" }
  /** Back to the previous question. */
  | { type: "back" }
  /** On to the next question, once this one may be left. */
  | { type: "forward" }

/**
 * What a key does in a questionnaire. Null leaves it to the browser: Space
 * toggles the focused choice, Tab walks the controls, and a text field keeps
 * its caret keys. Escape and Backspace on the first question pass through,
 * so the host can close or stop.
 */
export function getQuestionnaireKeyAction({
  key,
  altKey = false,
  ctrlKey = false,
  metaKey = false,
  shiftKey = false,
  isComposing = false,
  target,
  isFirst,
  shortcuts,
}: {
  key: string
  altKey?: boolean
  ctrlKey?: boolean
  metaKey?: boolean
  shiftKey?: boolean
  isComposing?: boolean
  target: QuestionnaireKeyTarget
  isFirst: boolean
  shortcuts: QuestionnaireShortcutMode | undefined
}): QuestionnaireKeyAction | null {
  if (isComposing) return null
  if (key === "Enter" && (metaKey || ctrlKey) && !altKey && !shiftKey) {
    return { type: "advance" }
  }
  if (metaKey || ctrlKey || altKey) return null
  const isAnswer = target !== "control"
  switch (key) {
    case "ArrowDown":
      return isAnswer ? { type: "move", to: "next" } : null
    case "ArrowUp":
      return isAnswer ? { type: "move", to: "previous" } : null
    case "Home":
      return target === "choice" ? { type: "move", to: "first" } : null
    case "End":
      return target === "choice" ? { type: "move", to: "last" } : null
    case "ArrowLeft":
      return target === "choice" && !isFirst ? { type: "back" } : null
    case "ArrowRight":
      return target === "choice" ? { type: "forward" } : null
    case "Escape":
      return isFirst ? null : { type: "back" }
    case "Backspace":
      return target === "input" || isFirst ? null : { type: "back" }
    case "Enter":
      return isAnswer && !shiftKey ? { type: "confirm" } : null
  }
  if (target === "input") return null
  const shortcut = getShortcutFromKey(key, shortcuts)
  return shortcut ? { type: "pick", shortcut } : null
}

/** The answer a move lands on, wrapping past either end. */
export function getMoveIndex(
  index: number,
  count: number,
  to: "next" | "previous" | "first" | "last"
) {
  if (count <= 0) return -1
  if (to === "first") return 0
  if (to === "last") return count - 1
  if (index < 0) return to === "next" ? 0 : count - 1
  return (index + (to === "next" ? 1 : -1) + count) % count
}

/** Which way the questions travel, for the step's slide. */
export function getStepDirection(from: number, to: number) {
  return to < from ? "backward" : "forward"
}
