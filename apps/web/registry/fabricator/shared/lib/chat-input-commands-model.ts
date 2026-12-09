// What the slash command menu decides without drawing anything: how the
// commands group, which letters matched, and, once a command that takes
// arguments is picked, what the person has typed for each argument, which
// one they're on, and what's still missing. Arguments are shaped like an
// MCP prompt's: a name, a hint, whether it's required, and set values.
import { filterChatInputCommands } from "./chat-input-model"

type ChatInputCommandChoice = {
  value: string
  description?: string
  /** A short tag at the end of the row, such as "Approval". */
  badge?: string
}

type ChatInputCommandArgument = {
  name: string
  /** Shown in the field's hint in place of the name, such as `--dry-run`. */
  placeholder?: string
  /** Send waits until it has a value. */
  required?: boolean
  /** Set values: the menu lists them while this argument is typed. */
  choices?: readonly ChatInputCommandChoice[]
}

/** The parts of a command this model reads. */
type ChatInputCommandShape = {
  value: string
  /** The heading it sits under on an empty query, such as "Agent". */
  group?: string
  args?: readonly ChatInputCommandArgument[]
}

type ChatInputCommandGroup<Command> = {
  /** Leave out for commands without a group. */
  label?: string
  commands: Command[]
}

/**
 * The menu's sections. On an empty query: recent commands first, then each
 * group in the order it first appears. While typing: one list of matches,
 * names starting with the query first.
 */
function groupChatInputCommands<Command extends ChatInputCommandShape>(
  commands: readonly Command[],
  {
    query,
    recent = [],
    recentLabel = "Recent",
  }: { query: string; recent?: readonly string[]; recentLabel?: string }
): ChatInputCommandGroup<Command>[] {
  if (query) {
    const matches = filterChatInputCommands(commands, query)
    return matches.length > 0 ? [{ commands: matches }] : []
  }
  const recentCommands = recent.flatMap((value) =>
    commands.filter((command) => command.value === value)
  )
  const groups: ChatInputCommandGroup<Command>[] = []
  if (recentCommands.length > 0)
    groups.push({ label: recentLabel, commands: recentCommands })
  const byLabel = new Map<string | undefined, Command[]>()
  for (const command of commands) {
    if (recentCommands.includes(command)) continue
    const group = byLabel.get(command.group)
    if (group) group.push(command)
    else byLabel.set(command.group, [command])
  }
  for (const [label, members] of byLabel)
    groups.push({ label, commands: members })
  return groups
}

/** Local commands, then remote ones whose names aren't taken. */
function mergeChatInputCommands<Command extends ChatInputCommandShape>(
  local: readonly Command[],
  remote: readonly Command[]
) {
  const names = new Set(local.map((command) => command.value))
  return [...local, ...remote.filter((command) => !names.has(command.value))]
}

/** A name split around the first place the query appears, for bold letters. */
function splitChatInputMatch(name: string, query: string) {
  const start = query ? name.toLowerCase().indexOf(query.toLowerCase()) : -1
  if (start < 0) return { before: name, match: "", after: "" }
  return {
    before: name.slice(0, start),
    match: name.slice(start, start + query.length),
    after: name.slice(start + query.length),
  }
}

type ChatInputCommandDraft<Command extends ChatInputCommandShape> = {
  command: Command
  /** What's typed for each argument, by name; empty when nothing is. */
  args: Record<string, string>
  /** The argument the caret is on. */
  activeIndex: number
  /** What's typed of that argument so far, to filter its choices. */
  query: string
  /** Required arguments still empty. */
  missing: ChatInputCommandArgument[]
}

/**
 * A draft that starts with a command taking arguments, read by position:
 * each argument is one word, the last takes the rest of the line. Null
 * until the command's name is followed by a space.
 */
function parseChatInputCommandDraft<Command extends ChatInputCommandShape>(
  text: string,
  sigil: string,
  commands: readonly Command[]
): ChatInputCommandDraft<Command> | null {
  if (!text.startsWith(sigil)) return null
  const head = /^(\S+)\s/.exec(text.slice(sigil.length))
  if (!head) return null
  const command = commands.find((candidate) => candidate.value === head[1])
  const parameters = command?.args ?? []
  if (!command || parameters.length === 0) return null

  let rest = text.slice(sigil.length + head[0].length)
  const values: string[] = []
  for (const [index] of parameters.entries()) {
    rest = rest.replace(/^\s+/, "")
    if (!rest) break
    if (index === parameters.length - 1) {
      values.push(rest)
      rest = ""
      break
    }
    const word = /^\S+/.exec(rest)?.[0] ?? ""
    values.push(word)
    rest = rest.slice(word.length)
  }

  const endsWithSpace = /\s$/.test(text)
  const isOnLast = values.length === parameters.length
  const activeIndex =
    values.length === 0
      ? 0
      : endsWithSpace && !isOnLast
        ? values.length
        : values.length - 1
  const args = Object.fromEntries(
    parameters.map((parameter, index) => [parameter.name, values[index] ?? ""])
  )
  return {
    command,
    args,
    activeIndex,
    query: endsWithSpace ? "" : (values[activeIndex] ?? ""),
    missing: parameters.filter(
      (parameter) => parameter.required && !args[parameter.name]
    ),
  }
}

/**
 * The arguments still to type, as the field's hint after the draft:
 * `<required>` and `[optional]`. The next one is current once a space
 * moved the caret to it.
 */
function getChatInputArgumentHint<Command extends ChatInputCommandShape>(
  draft: ChatInputCommandDraft<Command>
) {
  const parameters = draft.command.args ?? []
  const typed = parameters.filter((parameter) => draft.args[parameter.name])
  const isBetween = draft.query === ""
  return parameters.slice(typed.length).map((parameter, index) => {
    const label = parameter.placeholder ?? parameter.name
    return {
      label: parameter.required ? `<${label}>` : `[${label}]`,
      isCurrent: index === 0 && isBetween,
    }
  })
}

/** Why send waits, such as "Type the branch for /deploy"; null when it needn't. */
function getChatInputMissingArgument<Command extends ChatInputCommandShape>(
  draft: ChatInputCommandDraft<Command>,
  sigil: string
) {
  const [first] = draft.missing
  if (!first) return null
  return `Type the ${first.placeholder ?? first.name} for ${sigil}${draft.command.value}`
}

/** The draft with the argument being typed swapped for a choice and a space. */
function applyChatInputChoice<Command extends ChatInputCommandShape>(
  text: string,
  draft: ChatInputCommandDraft<Command>,
  choice: string
) {
  return `${text.slice(0, text.length - draft.query.length)}${choice} `
}

export {
  applyChatInputChoice,
  getChatInputArgumentHint,
  getChatInputMissingArgument,
  groupChatInputCommands,
  mergeChatInputCommands,
  parseChatInputCommandDraft,
  splitChatInputMatch,
  type ChatInputCommandArgument,
  type ChatInputCommandChoice,
  type ChatInputCommandDraft,
  type ChatInputCommandGroup,
  type ChatInputCommandShape,
}
