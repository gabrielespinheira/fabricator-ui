// A turn's work as data: the steps an agent took (thinking, narration, tools,
// sources, plans, media, notices, the app's own data), the run they belong to,
// and what Chain of Thought reads from them: the header's story ("Reading
// chat-input.tsx", then "Worked for 2m 14s · read 4 files, edited 1"), which
// steps go on the rail, which are pinned, which wait for the person, and the
// answer. Adapters turn a provider's stream into these steps; everything here
// is pure, so React web and React Native read the same turn.

import {
  type AgentStatus,
  formatAgentDuration,
  isAgentStatusSettled,
} from "./agent-status-model"
import type { CitationSource } from "./citation-model"
import { type FileDiffLine, parsePatch } from "./file-diff-model"
import {
  getReasoningSummaryTitle,
  type ReasoningVisibility,
} from "./reasoning-model"
import type { TodoItem } from "./todo-list-model"
import {
  getToolCallGroupWindow,
  type ToolCallApproval,
  type ToolCallKind,
} from "./tool-call-model"

type ChainStepBase = {
  /** Stable across updates: the provider's block, item or call id. */
  id: string
  status: AgentStatus
  /** Epoch milliseconds; stamped by the reducer unless the event has its own. */
  startedAt?: number
  endedAt?: number
}

type ChainReasoningStep = ChainStepBase & {
  type: "reasoning"
  text?: string
  /** Summary sections, newest last, when the provider sends them apart. */
  summaries?: readonly string[]
  visibility: ReasoningVisibility
  tokens?: number
}

type ChainMessageStep = ChainStepBase & {
  type: "message"
  text: string
  /** The provider's own word on what the text is; position decides without it. */
  phase?: "commentary" | "answer"
}

/** A question the agent asks through a tool, answered by the person. */
type ChainQuestion = {
  prompt: string
  options?: readonly { id: string; label: string }[]
}

type ChainDiff = {
  path: string
  /** A unified patch, when the provider sends one. */
  patch?: string
  oldText?: string
  newText?: string
}

type ChainToolStep = ChainStepBase & {
  type: "tool"
  /** The tool's own name: `Bash`, `read_file`, `mcp__github__create_issue`. */
  name: string
  kind: ToolCallKind
  /** The work in words, when the adapter or app knows better than the kind. */
  phrase?: string
  input?: unknown
  output?: unknown
  error?: string
  approval?: ToolCallApproval
  question?: ChainQuestion
  /** The MCP server the call went through. */
  server?: string
  /** The provider ran it (a web search on the model's side). */
  providerExecuted?: boolean
  /** Files the tool touched, for the target and the count. */
  locations?: readonly string[]
  diffs?: readonly ChainDiff[]
  /** Still running after the turn moved on (a dev server, a watcher). */
  background?: boolean
  /** A sub-agent's own chain. */
  steps?: readonly ChainStep[]
  /** What a long call reports while it runs, from a preliminary output. */
  progress?: unknown
  /** The output is a preliminary one; the final one is still to come. */
  preliminary?: boolean
  /**
   * The call waits for its output from the app or the person: a client-side
   * tool, or a chat component that asks.
   */
  awaiting?: boolean
  /** Why the person or a policy answered the approval as they did. */
  approvalReason?: string
  /** The approval was answered by a policy, without asking. */
  autoApproved?: boolean
}

type ChainSourcesStep = ChainStepBase & {
  type: "sources"
  sources: readonly CitationSource[]
  query?: string
}

type ChainPlanStep = ChainStepBase & {
  type: "plan"
  entries?: readonly TodoItem[]
  markdown?: string
}

type ChainMediaStep = ChainStepBase & {
  type: "media"
  mediaType: string
  url: string
  caption?: string
}

type ChainNoticeSeverity = "info" | "warning" | "error"

type ChainNoticeStep = ChainStepBase & {
  type: "notice"
  severity: ChainNoticeSeverity
  message: string
  /** `retry`, `rate_limit`, `compaction`, `refusal`, or the provider's own. */
  code?: string
  /** When an automatic retry happens, for its countdown. */
  retryAt?: number
}

type ChainDataStep = ChainStepBase & {
  type: "data"
  /** The part's name without `data-`: `weather`, `poster`. */
  name: string
  data: unknown
}

type ChainStep =
  | ChainReasoningStep
  | ChainMessageStep
  | ChainToolStep
  | ChainSourcesStep
  | ChainPlanStep
  | ChainMediaStep
  | ChainNoticeStep
  | ChainDataStep

type ChainRunStatus =
  "pending" | "running" | "awaiting" | "success" | "error" | "cancelled"

type ChainUsage = {
  inputTokens?: number
  outputTokens?: number
  reasoningTokens?: number
  cachedInputTokens?: number
  totalTokens?: number
  /** The model's context window, for the meter. */
  contextWindow?: number
  /** Tokens in the context now, for the meter. */
  contextUsed?: number
}

type ChainRun = {
  status: ChainRunStatus
  steps: readonly ChainStep[]
  startedAt?: number
  endedAt?: number
  usage?: ChainUsage
  /** Why the model stopped: `end_turn`, `max_tokens`, `refusal`, … */
  stopReason?: string
  error?: { message: string; code?: string }
}

/** A step as an adapter starts it: everything but what the reducer fills. */
type ChainStepInput = ChainStep extends infer Step
  ? Step extends ChainStep
    ? Omit<Step, "status"> & { status?: AgentStatus }
    : never
  : never

type ChainEvent =
  | { type: "run-start"; at?: number }
  | { type: "step-start"; step: ChainStepInput; parentId?: string; at?: number }
  /** Appends to the step's text, or to its output when it's a tool. */
  | {
      type: "step-delta"
      id: string
      text?: string
      output?: string
      at?: number
    }
  | { type: "step-update"; id: string; patch: Partial<ChainStep>; at?: number }
  | { type: "step-end"; id: string; status?: AgentStatus; at?: number }
  | {
      type: "run-end"
      status?: "success" | "cancelled"
      stopReason?: string
      usage?: ChainUsage
      at?: number
    }
  | {
      type: "run-error"
      error: { message: string; code?: string }
      at?: number
    }

const EMPTY_RUN: ChainRun = { status: "pending", steps: [] }

function createChainRun(partial: Partial<ChainRun> = {}): ChainRun {
  return { ...EMPTY_RUN, ...partial }
}

function isChainRunLive(status: ChainRunStatus) {
  return status === "pending" || status === "running" || status === "awaiting"
}

function isStepLive(step: ChainStep) {
  return !isAgentStatusSettled(step.status)
}

/** Whether a step waits for the person: an approval or a question. */
function isChainRequest(step: ChainStep): step is ChainToolStep {
  if (step.type !== "tool") return false
  if (step.approval === "requested") return true
  return (
    (step.question !== undefined || step.awaiting === true) &&
    !isAgentStatusSettled(step.status)
  )
}

function mapSteps(
  steps: readonly ChainStep[],
  map: (step: ChainStep) => ChainStep
): readonly ChainStep[] {
  let changed = false
  const next = steps.map((step) => {
    let mapped = map(step)
    if (mapped.type === "tool" && mapped.steps) {
      const nested = mapSteps(mapped.steps, map)
      if (nested !== mapped.steps) mapped = { ...mapped, steps: nested }
    }
    if (mapped !== step) changed = true
    return mapped
  })
  return changed ? next : steps
}

function findStep(
  steps: readonly ChainStep[],
  id: string
): ChainStep | undefined {
  for (const step of steps) {
    if (step.id === id) return step
    if (step.type === "tool" && step.steps) {
      const found = findStep(step.steps, id)
      if (found) return found
    }
  }
  return undefined
}

/** Every step, nested ones included, in order. */
function flattenSteps(steps: readonly ChainStep[]): ChainStep[] {
  const all: ChainStep[] = []
  for (const step of steps) {
    all.push(step)
    if (step.type === "tool" && step.steps)
      all.push(...flattenSteps(step.steps))
  }
  return all
}

function updateStep(
  run: ChainRun,
  id: string,
  update: (step: ChainStep) => ChainStep
): ChainRun {
  const steps = mapSteps(run.steps, (step) =>
    step.id === id ? update(step) : step
  )
  return steps === run.steps ? run : { ...run, steps }
}

/** Stamps an end on a step that just settled, unless it has one. */
function settle(step: ChainStep, at: number): ChainStep {
  if (!isAgentStatusSettled(step.status) || step.endedAt !== undefined) {
    return step
  }
  return { ...step, endedAt: at }
}

/** A live run waits on the person while any request is open. */
function withRunStatus(run: ChainRun): ChainRun {
  if (!isChainRunLive(run.status)) return run
  const waiting = flattenSteps(run.steps).some(isChainRequest)
  const status: ChainRunStatus = waiting
    ? "awaiting"
    : run.steps.length > 0 || run.startedAt !== undefined
      ? "running"
      : run.status
  return status === run.status ? run : { ...run, status }
}

function startRun(run: ChainRun, at: number): ChainRun {
  if (run.status !== "pending") return run
  return { ...run, status: "running", startedAt: run.startedAt ?? at }
}

/**
 * Applies one event from an adapter. Times come from the event when it has
 * them (a stored or provider time) and from `now` otherwise. Unknown ids are
 * ignored, so an out-of-order update never throws.
 */
function applyChainEvent(
  run: ChainRun,
  event: ChainEvent,
  now: number
): ChainRun {
  const at = event.at ?? now
  switch (event.type) {
    case "run-start":
      return withRunStatus(startRun(run, at))
    case "step-start": {
      const started = startRun(run, at)
      const status = event.step.status ?? "running"
      const step = {
        ...event.step,
        status,
        startedAt: event.step.startedAt ?? at,
        ...(isAgentStatusSettled(status) && event.step.endedAt === undefined
          ? { endedAt: at }
          : {}),
      } as ChainStep
      // A start for a step that exists is an update (a replayed snapshot).
      if (findStep(started.steps, step.id)) {
        return withRunStatus(
          updateStep(started, step.id, (current) => ({
            ...current,
            ...step,
            startedAt: current.startedAt ?? step.startedAt,
          }))
        )
      }
      if (event.parentId !== undefined) {
        const parent = findStep(started.steps, event.parentId)
        if (parent?.type !== "tool") {
          return withRunStatus({ ...started, steps: [...started.steps, step] })
        }
        return withRunStatus(
          updateStep(started, event.parentId, (current) =>
            current.type === "tool"
              ? { ...current, steps: [...(current.steps ?? []), step] }
              : current
          )
        )
      }
      return withRunStatus({ ...started, steps: [...started.steps, step] })
    }
    case "step-delta":
      return updateStep(run, event.id, (step) => {
        if (step.type === "tool") {
          if (event.output === undefined) return step
          const previous = typeof step.output === "string" ? step.output : ""
          return { ...step, output: previous + event.output }
        }
        if (step.type === "reasoning" || step.type === "message") {
          if (event.text === undefined) return step
          return { ...step, text: (step.text ?? "") + event.text }
        }
        return step
      })
    case "step-update":
      return withRunStatus(
        updateStep(run, event.id, (step) =>
          settle({ ...step, ...event.patch, type: step.type } as ChainStep, at)
        )
      )
    case "step-end":
      return withRunStatus(
        updateStep(run, event.id, (step) =>
          settle(
            {
              ...step,
              status:
                event.status ?? (step.status === "error" ? "error" : "success"),
              // An approval still asked when its step ends was never answered.
              ...(step.type === "tool" && step.approval === "requested"
                ? { approval: undefined }
                : {}),
            },
            at
          )
        )
      )
    case "run-end": {
      const status = event.status ?? "success"
      // Stopped: what was running is cancelled. Done: it finished.
      const steps = mapSteps(run.steps, (step) =>
        isStepLive(step)
          ? settle(
              {
                ...step,
                status: status === "cancelled" ? "cancelled" : "success",
              },
              at
            )
          : step
      )
      return {
        ...run,
        steps,
        status,
        startedAt: run.startedAt ?? at,
        endedAt: run.endedAt ?? at,
        ...(event.stopReason !== undefined
          ? { stopReason: event.stopReason }
          : {}),
        ...(event.usage !== undefined
          ? { usage: { ...run.usage, ...event.usage } }
          : {}),
      }
    }
    case "run-error": {
      const steps = mapSteps(run.steps, (step) =>
        isStepLive(step) ? settle({ ...step, status: "cancelled" }, at) : step
      )
      const notice: ChainNoticeStep = {
        id: `run-error-${steps.length}`,
        type: "notice",
        status: "error",
        severity: "error",
        message: event.error.message,
        code: event.error.code,
        startedAt: at,
        endedAt: at,
      }
      return {
        ...run,
        steps: [...steps, notice],
        status: "error",
        error: event.error,
        startedAt: run.startedAt ?? at,
        endedAt: run.endedAt ?? at,
      }
    }
    default:
      return run
  }
}

/** Applies a list of events in order. */
function applyChainEvents(
  run: ChainRun,
  events: readonly ChainEvent[],
  now: number
): ChainRun {
  return events.reduce(
    (current, event) => applyChainEvent(current, event, now),
    run
  )
}

function carryStepTiming(
  previous: ReadonlyMap<string, ChainStep>,
  steps: readonly ChainStep[],
  now: number
): readonly ChainStep[] {
  return steps.map((step) => {
    const before = previous.get(step.id)
    let next = step
    if (next.startedAt === undefined) {
      // A step seen live starts now; one first seen settled has no times.
      const startedAt =
        before?.startedAt ?? (isStepLive(next) ? now : undefined)
      if (startedAt !== undefined) next = { ...next, startedAt }
    }
    if (
      next.endedAt === undefined &&
      !isStepLive(next) &&
      next.startedAt !== undefined
    ) {
      const endedAt =
        before?.endedAt ?? (before && isStepLive(before) ? now : undefined)
      if (endedAt !== undefined) next = { ...next, endedAt }
    }
    if (next.type === "tool" && next.steps) {
      const nested = carryStepTiming(previous, next.steps, now)
      if (nested !== next.steps) next = { ...next, steps: nested }
    }
    return next
  })
}

/**
 * Carries times across whole snapshots, for adapters that rebuild the run
 * from each message (the AI SDK sends messages, not events). A step keeps
 * the start it had; one that appears live starts now; one that settles since
 * the last snapshot ends now. Times the snapshot carries itself (stored ones)
 * win. The first snapshot of a run loaded settled stamps nothing, so a reload
 * without stored timing shows no duration.
 */
function withChainTiming(
  previous: ChainRun | undefined,
  next: ChainRun,
  now: number
): ChainRun {
  const before = new Map<string, ChainStep>()
  if (previous)
    for (const step of flattenSteps(previous.steps)) before.set(step.id, step)
  const steps = carryStepTiming(before, next.steps, now)
  const isLive = isChainRunLive(next.status)
  const startedAt =
    next.startedAt ?? previous?.startedAt ?? (isLive ? now : undefined)
  const endedAt =
    next.endedAt ??
    (isLive
      ? undefined
      : (previous?.endedAt ??
        (previous && isChainRunLive(previous.status) ? now : undefined)))
  return {
    ...next,
    steps,
    ...(startedAt !== undefined ? { startedAt } : {}),
    ...(endedAt !== undefined ? { endedAt } : {}),
  }
}

/** How text in the reply sits against the work. */
type ChainNarration = "inside" | "interleaved"

type ChainSegment =
  | { type: "work"; id: string; steps: readonly ChainStep[] }
  | { type: "text"; id: string; text: string; status: AgentStatus }

type ChainTurn = {
  /** The steps on the chain's rail. */
  work: readonly ChainStep[]
  /** Steps shown under the chain, outside its fold: the live plan, media. */
  pinned: readonly ChainStep[]
  /** Approvals and questions waiting for the person, oldest first. */
  requests: readonly ChainToolStep[]
  /** The reply's answer, from its last text. */
  answer: string
  /** Whether the answer has started, which folds the chain. */
  answering: boolean
  /** With `interleaved`, text and work in the order they came. */
  segments?: readonly ChainSegment[]
}

/**
 * Where each step of a turn goes. Inside (the default): text that more work
 * follows is narration on the rail, and the text after the last step is the
 * answer. Interleaved: text stays in the reply between chains. A provider's
 * own `phase` wins over position either way. The latest plan is pinned while
 * the run works, media always is, and `isPinned` pins the app's own steps.
 * A pinned tool call also keeps its line on the rail.
 */
function splitChainTurn(
  run: ChainRun,
  {
    narration = "inside",
    isPinned,
  }: {
    narration?: ChainNarration
    isPinned?: (step: ChainStep) => boolean
  } = {}
): ChainTurn {
  const steps = run.steps
  const isLive = isChainRunLive(run.status)
  // A notice after the text (the stream failed, a limit hit) ends the run;
  // it isn't more work, so the text before it stays the answer.
  let lastWork = -1
  steps.forEach((step, index) => {
    if (step.type === "message" && step.phase !== "commentary") return
    if (step.type === "notice") return
    lastWork = index
  })
  // Before the provider marks a phase, text past the last step is the answer.
  const isAnswer = (step: ChainMessageStep, index: number) =>
    step.phase === "answer" || (step.phase === undefined && index > lastWork)

  let latestPlan: ChainPlanStep | undefined
  for (const step of steps) if (step.type === "plan") latestPlan = step

  const pinned: ChainStep[] = []
  const work: ChainStep[] = []
  const answerParts: string[] = []
  const segments: ChainSegment[] = []
  let bucket: ChainStep[] = []

  const flush = () => {
    if (bucket.length === 0) return
    segments.push({ type: "work", id: `work-${bucket[0]!.id}`, steps: bucket })
    bucket = []
  }

  steps.forEach((step, index) => {
    if (step.type === "message") {
      if (narration === "interleaved" && step.phase !== "commentary") {
        flush()
        segments.push({
          type: "text",
          id: step.id,
          text: step.text,
          status: step.status,
        })
        if (isAnswer(step, index)) answerParts.push(step.text)
        return
      }
      if (isAnswer(step, index)) {
        answerParts.push(step.text)
        return
      }
    }
    const pin =
      step.type === "media" ||
      (step.type === "plan" && isLive && step === latestPlan) ||
      (isPinned?.(step) ?? false)
    if (pin) {
      pinned.push(step)
      // A pinned call keeps its line where it happened, so the story reads
      // whole: "Generated 4 posters · shown below".
      if (step.type !== "tool") return
    }
    work.push(step)
    bucket.push(step)
  })
  flush()

  const requests = flattenSteps(steps).filter(isChainRequest)
  const answer = answerParts.join("\n\n")
  return {
    work,
    pinned,
    requests,
    answer,
    answering: answer.trim().length > 0 && requests.length === 0,
    ...(narration === "interleaved" ? { segments } : {}),
  }
}

const plural = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`

// A turn's tools in words, per kind: "read 4 files, ran 2 commands". The
// order is the order of first use.
const CHAIN_KIND_WORDS: Readonly<
  Record<Exclude<ToolCallKind, "thinking">, (count: number) => string>
> = {
  terminal: (count) => `ran ${plural(count, "command", "commands")}`,
  request: (count) => `made ${plural(count, "request", "requests")}`,
  read: (count) => `read ${plural(count, "file", "files")}`,
  edit: (count) => `edited ${plural(count, "file", "files")}`,
  search: (count) => `ran ${plural(count, "search", "searches")}`,
  web: (count) =>
    count === 1 ? "searched the web" : `searched the web ${count} times`,
  agent: (count) => `started ${plural(count, "agent", "agents")}`,
  mcp: (count) => `called ${plural(count, "tool", "tools")}`,
  custom: (count) => `used ${plural(count, "tool", "tools")}`,
}

/** One count in a header: a kind of work, the sources found or failures. */
type ChainCount = {
  kind: Exclude<ToolCallKind, "thinking"> | "question" | "sources" | "failed"
  count: number
  /** The count in words: "read 4 files". */
  label: string
}

/**
 * The counts alone, in the order of first use, then sources and failures.
 * Counts only the direct steps: a sub-agent is one agent, and its own chain
 * counts its own. An edit counts the files it touched.
 */
function countChainSteps(steps: readonly ChainStep[]): ChainCount[] {
  const counts = new Map<Exclude<ToolCallKind, "thinking">, number>()
  let questions = 0
  let sources = 0
  let failed = 0
  for (const step of steps) {
    if (step.status === "error" && step.type !== "notice") failed += 1
    if (step.type === "sources") {
      sources += step.sources.length
      continue
    }
    // A question put to the person is asking, not a tool at work.
    if (step.type === "tool" && step.question !== undefined) {
      questions += 1
      continue
    }
    // A data step is the app's own UI (a chart, a sign-in), not the agent's
    // work, so it adds no count.
    if (step.type !== "tool" || step.kind === "thinking") continue
    const amount =
      step.kind === "edit" && step.locations && step.locations.length > 0
        ? step.locations.length
        : 1
    counts.set(step.kind, (counts.get(step.kind) ?? 0) + amount)
  }
  const result: ChainCount[] = [...counts].map(([kind, count]) => ({
    kind,
    count,
    label: CHAIN_KIND_WORDS[kind](count),
  }))
  if (questions > 0) {
    result.push({
      kind: "question",
      count: questions,
      label: `asked ${plural(questions, "question", "questions")}`,
    })
  }
  if (sources > 0) {
    result.push({
      kind: "sources",
      count: sources,
      label: `found ${plural(sources, "source", "sources")}`,
    })
  }
  if (failed > 0) {
    result.push({ kind: "failed", count: failed, label: `${failed} failed` })
  }
  return result
}

/**
 * The counts in words, for a header: "read 4 files, edited 1 file, found 6
 * sources, 1 failed".
 */
function summarizeChainSteps(steps: readonly ChainStep[]) {
  return countChainSteps(steps)
    .map((count) => count.label)
    .join(", ")
}

/** A tool name as a kind, from the names agents and SDKs use. */
function inferToolKind(
  name: string,
  kinds?: Readonly<Record<string, ToolCallKind>>
): ToolCallKind {
  const own = kinds?.[name]
  if (own) return own
  if (/^mcp__/.test(name)) return "mcp"
  const bare = name.replace(/^tool-/, "").toLowerCase()
  if (
    /^(bash|shell|exec|exec_command|terminal|run_command|local_shell|command_execution|run_terminal_cmd)$/.test(
      bare
    )
  )
    return "terminal"
  if (/^(read|view_file|read_file|cat|open_file|view|notebookread)$/.test(bare))
    return "read"
  if (
    /^(edit|write|multiedit|apply_patch|write_file|edit_file|str_replace|create_file|notebookedit|file_change|replace)$/.test(
      bare
    )
  )
    return "edit"
  if (
    /^(grep|glob|search|find|ls|list_dir|search_files|codebase_search|file_search|grep_search)$/.test(
      bare
    )
  )
    return "search"
  if (/^(websearch|web_search|google_search|search_web)$/.test(bare))
    return "web"
  if (/^(webfetch|web_fetch|fetch|http|request|curl|read_url)$/.test(bare))
    return "request"
  if (
    /^(task|agent|spawn_agent|subagent|collab_tool_call|dispatch_agent)$/.test(
      bare
    )
  )
    return "agent"
  return "custom"
}

/** An MCP tool name split into its server and its tool. */
function getMcpToolName(name: string) {
  const match = /^mcp__(.+?)__(.+)$/.exec(name)
  if (!match) return undefined
  return { server: match[1]!, tool: match[2]! }
}

function readString(input: unknown, keys: readonly string[]) {
  if (!input || typeof input !== "object") return undefined
  for (const key of keys) {
    const value = (input as Record<string, unknown>)[key]
    if (typeof value === "string" && value.trim()) return value.trim()
    if (Array.isArray(value) && typeof value[0] === "string")
      return value.join(" ")
  }
  return undefined
}

const basename = (path: string) =>
  path.split(/[\\/]/).filter(Boolean).pop() ?? path

/**
 * What a tool step touched, for its title: a file's name, a command, a
 * query or a URL's host.
 */
function getToolStepTarget(step: ChainToolStep) {
  const location = step.locations?.[0]
  switch (step.kind) {
    case "read":
    case "edit": {
      const path =
        location ??
        readString(step.input, [
          "file_path",
          "path",
          "filePath",
          "file",
          "target_file",
        ])
      return path ? basename(path) : undefined
    }
    case "terminal":
      return readString(step.input, ["command", "cmd", "script"])
    case "search":
    case "web":
      return readString(step.input, [
        "query",
        "pattern",
        "q",
        "search",
        "regex",
      ])
    case "request": {
      const url = readString(step.input, ["url", "href", "uri"])
      if (!url) return undefined
      try {
        return new URL(url).host
      } catch {
        return url
      }
    }
    case "agent":
      return readString(step.input, [
        "description",
        "subagent_type",
        "prompt",
        "task",
      ])
    default:
      return undefined
  }
}

const LIVE_VERBS: Readonly<Record<ToolCallKind, string>> = {
  terminal: "Running",
  request: "Fetching",
  read: "Reading",
  edit: "Editing",
  search: "Searching for",
  web: "Searching the web for",
  agent: "Asking an agent to",
  mcp: "Calling",
  thinking: "Thinking",
  custom: "Using",
}

const DONE_VERBS: Readonly<Record<ToolCallKind, string>> = {
  terminal: "Ran",
  request: "Fetched",
  read: "Read",
  edit: "Edited",
  search: "Searched for",
  web: "Searched the web for",
  agent: "Asked an agent to",
  mcp: "Called",
  thinking: "Thought",
  custom: "Used",
}

/** The bare verb, for a call that waits for approval or was denied. */
const BASE_VERBS: Readonly<Record<ToolCallKind, string>> = {
  terminal: "run",
  request: "fetch",
  read: "read",
  edit: "edit",
  search: "search for",
  web: "search the web for",
  agent: "ask an agent to",
  mcp: "call",
  thinking: "think",
  custom: "use",
}

/**
 * A tool step's work in words, in the tense of its status: "Reading
 * chat-input.tsx", "Ran bun test". The step's own `phrase` wins.
 */
function getToolStepTitle(step: ChainToolStep) {
  if (step.phrase) return step.phrase
  const verbs = isStepLive(step) ? LIVE_VERBS : DONE_VERBS
  const found = getToolStepTarget(step)
  // What was searched for reads as a quote: Searched for “setDraft(”.
  const target =
    found && (step.kind === "search" || step.kind === "web")
      ? `“${found}”`
      : found
  const mcp = getMcpToolName(step.name)
  // Without a target, an app's own tool goes by its name ("Fetched
  // getForecast"); a provider's generic tool (Read, Bash) adds nothing.
  const object =
    target ??
    (step.kind === "mcp"
      ? (mcp?.tool ?? step.name)
      : step.kind === "custom" ||
          (step.kind !== "web" &&
            step.kind !== "agent" &&
            step.kind !== "thinking" &&
            inferToolKind(step.name) !== step.kind)
        ? step.name
        : undefined)
  // A call that waits for approval hasn't run yet, and a denied one never
  // did: "Wants to run bun test", "Didn't run bun test".
  const asking = step.approval === "requested"
  const denied = step.approval === "denied"
  if (asking || denied) {
    const verb =
      !object && (step.kind === "web" || step.kind === "agent")
        ? step.kind === "web"
          ? "search the web"
          : "run an agent"
        : BASE_VERBS[step.kind]
    const phrase = object ? `${verb} ${object}` : verb
    return asking ? `Wants to ${phrase}` : `Didn't ${phrase}`
  }
  if (step.kind === "web" && !object) {
    return isStepLive(step) ? "Searching the web" : "Searched the web"
  }
  if (step.kind === "agent" && !object) {
    return isStepLive(step) ? "Running an agent" : "Ran an agent"
  }
  return object ? `${verbs[step.kind]} ${object}` : verbs[step.kind]
}

type ChainHeaderTone = "default" | "warning" | "destructive"

type ChainHeader = {
  title: string
  /** Counts and failures beside the title. */
  description?: string
  /** The same counts, one by one, for icons: set whenever `description` is. */
  counts?: ChainCount[]
  /** Colours the words, never alone: the title says it too. */
  tone: ChainHeaderTone
  /** The mark in the icon's place. */
  status: AgentStatus
  isLive: boolean
  /** When an automatic retry fires, for the countdown. */
  retryAt?: number
}

function hasTools(steps: readonly ChainStep[]) {
  return steps.some(
    (step) =>
      (step.type === "tool" && step.kind !== "thinking") ||
      step.type === "sources" ||
      step.type === "data" ||
      step.type === "plan" ||
      step.type === "media"
  )
}

function lastOf<T>(items: readonly T[], match: (item: T) => boolean) {
  for (let index = items.length - 1; index >= 0; index -= 1) {
    if (match(items[index]!)) return items[index]
  }
  return undefined
}

/** "Retrying in 12s", whole seconds, never below 1. */
function formatCountdown(retryAt: number, now: number) {
  const seconds = Math.max(1, Math.ceil((retryAt - now) / 1000))
  return formatAgentDuration(seconds * 1000)
}

/**
 * The header's story. Live: what the agent is doing now, from the newest
 * running step ("Reading chat-input.tsx", the reasoning summary's title),
 * "Waiting for your approval" while a request is open, a retry countdown, or
 * "Thinking" before the first step. Settled: how long it worked and what it
 * did ("Worked for 2m 14s" · "read 4 files, edited 1 file"), "Thought for 8s"
 * when it only thought, or how it ended: failed, stopped or declined.
 */
function getChainHeader(run: ChainRun, now?: number): ChainHeader {
  const steps = run.steps
  const all = countChainSteps(steps)
  const description = all.map((count) => count.label).join(", ") || undefined
  const counts = description ? all : undefined
  const hasFailure = steps.some(
    (step) => step.status === "error" && step.type !== "notice"
  )

  if (isChainRunLive(run.status)) {
    const request = flattenSteps(steps).find(isChainRequest)
    if (request) {
      return {
        title:
          request.approval === "requested"
            ? "Waiting for your approval"
            : "Waiting for your answer",
        description,
        counts,
        tone: "warning",
        status: "pending",
        isLive: false,
      }
    }
    const retry = lastOf(
      steps,
      (step) =>
        step.type === "notice" &&
        step.retryAt !== undefined &&
        (now === undefined || step.retryAt > now)
    ) as ChainNoticeStep | undefined
    if (retry?.retryAt !== undefined && retry === steps.at(-1)) {
      return {
        title:
          now === undefined
            ? "Retrying"
            : `Retrying in ${formatCountdown(retry.retryAt, now)}`,
        description,
        counts,
        tone: "warning",
        status: "running",
        isLive: true,
        retryAt: retry.retryAt,
      }
    }
    const live = lastOf(steps, isStepLive)
    let title = "Working"
    if (!live && steps.length === 0) title = "Thinking"
    else if (live?.type === "reasoning") {
      title =
        live.visibility === "hidden"
          ? "Thinking"
          : (getReasoningSummaryTitle(live.summaries?.at(-1) ?? live.text) ??
            "Thinking")
    } else if (live?.type === "tool") title = getToolStepTitle(live)
    else if (live?.type === "notice" && live.code === "compaction") {
      title = "Compacting context"
    } else if (live?.type === "message") {
      title = live.phase === "commentary" ? "Working" : "Writing"
    } else if (!live && steps.at(-1)?.type === "reasoning") title = "Thinking"
    return {
      title,
      description: hasFailure ? description : undefined,
      counts: hasFailure ? counts : undefined,
      tone: "default",
      status: "running",
      isLive: true,
    }
  }

  const elapsed =
    run.startedAt !== undefined && run.endedAt !== undefined
      ? formatAgentDuration(Math.max(0, run.endedAt - run.startedAt))
      : undefined
  if (run.stopReason === "refusal") {
    return {
      title: "Declined",
      description,
      counts,
      tone: "warning",
      status: "warning",
      isLive: false,
    }
  }
  if (run.status === "error") {
    return {
      title: elapsed ? `Failed after ${elapsed}` : "Failed",
      description,
      counts,
      tone: "destructive",
      status: "error",
      isLive: false,
    }
  }
  if (run.status === "cancelled") {
    return {
      title: elapsed ? `Stopped after ${elapsed}` : "Stopped",
      description,
      counts,
      tone: "default",
      status: "cancelled",
      isLive: false,
    }
  }
  const worked = hasTools(steps)
  const verb = worked ? "Worked" : "Thought"
  return {
    title: elapsed ? `${verb} for ${elapsed}` : verb,
    description,
    counts,
    tone: "default",
    status: hasFailure ? "warning" : "success",
    isLive: false,
  }
}

// Beyond this many cells the diff skips the table and shows the old lines
// removed and the new ones added, so a huge write never stalls a frame.
const DIFF_CELL_LIMIT = 250_000

/**
 * A step's diff as File Diff's lines. A patch is parsed as it is; old and
 * new text (an Edit's strings, a Write's content) are compared by line,
 * after the shared head and tail are set aside, and numbered from the
 * snippet's first line.
 */
function getChainDiffLines(diff: ChainDiff): FileDiffLine[] | undefined {
  if (diff.patch !== undefined) {
    try {
      return parsePatch(diff.patch).flatMap((file) => file.lines)
    } catch {
      return undefined
    }
  }
  if (diff.oldText === undefined && diff.newText === undefined) return undefined
  const before = diff.oldText ? diff.oldText.split("\n") : []
  const after = diff.newText ? diff.newText.split("\n") : []
  let head = 0
  while (
    head < before.length &&
    head < after.length &&
    before[head] === after[head]
  )
    head += 1
  let tail = 0
  while (
    tail < before.length - head &&
    tail < after.length - head &&
    before[before.length - 1 - tail] === after[after.length - 1 - tail]
  ) {
    tail += 1
  }
  const context = (content: string): FileDiffLine => ({
    kind: "context",
    content,
  })
  const removed = before.slice(head, before.length - tail)
  const added = after.slice(head, after.length - tail)
  const middle: FileDiffLine[] = []
  if (removed.length * added.length > DIFF_CELL_LIMIT) {
    for (const content of removed) middle.push({ kind: "removed", content })
    for (const content of added) middle.push({ kind: "added", content })
  } else {
    // Longest common subsequence, walked from the start.
    const rows = removed.length + 1
    const columns = added.length + 1
    const table = new Uint32Array(rows * columns)
    for (let row = removed.length - 1; row >= 0; row -= 1) {
      for (let column = added.length - 1; column >= 0; column -= 1) {
        table[row * columns + column] =
          removed[row] === added[column]
            ? table[(row + 1) * columns + column + 1]! + 1
            : Math.max(
                table[(row + 1) * columns + column]!,
                table[row * columns + column + 1]!
              )
      }
    }
    let row = 0
    let column = 0
    while (row < removed.length || column < added.length) {
      if (
        row < removed.length &&
        column < added.length &&
        removed[row] === added[column]
      ) {
        middle.push(context(removed[row]!))
        row += 1
        column += 1
      } else if (
        row < removed.length &&
        (column === added.length ||
          table[(row + 1) * columns + column]! >=
            table[row * columns + column + 1]!)
      ) {
        // Removed lines come before added ones, as a unified diff reads.
        middle.push({ kind: "removed", content: removed[row]! })
        row += 1
      } else {
        middle.push({ kind: "added", content: added[column]! })
        column += 1
      }
    }
  }
  const lines = [
    ...before.slice(0, head).map(context),
    ...middle,
    ...after.slice(after.length - tail).map(context),
  ]
  let oldNumber = 0
  let newNumber = 0
  return lines.map((line) => {
    if (line.kind === "added") return { ...line, newNumber: ++newNumber }
    if (line.kind === "removed") return { ...line, oldNumber: ++oldNumber }
    return { ...line, oldNumber: ++oldNumber, newNumber: ++newNumber }
  })
}

/**
 * How many of a running chain's older steps wait behind "N earlier steps",
 * so a long run keeps the reply's height steady: Tool Call Group's window.
 */
function getChainWindow(options: {
  total: number
  liveEdge?: number
  isRunning: boolean
  isExpanded: boolean
}) {
  return getToolCallGroupWindow(options)
}

/** Whether a run has nothing to show: no steps and not started. */
function isChainEmpty(run: ChainRun) {
  return run.steps.length === 0 && !isChainRunLive(run.status)
}

/**
 * The steps that are work, not the reply: everything but its text. A run
 * with none, once its text starts, has nothing for a chain to show.
 */
function getChainWork(run: ChainRun) {
  return run.steps.filter(
    (step) => !(step.type === "message" && step.phase !== "commentary")
  )
}

/**
 * A run whose only step is reasoning: it renders as that Reasoning line,
 * not a chain around it.
 */
function getOnlyReasoning(run: ChainRun) {
  const work = getChainWork(run)
  return work.length === 1 && work[0]!.type === "reasoning"
    ? (work[0] as ChainReasoningStep)
    : undefined
}

/** A run's status as the mark and fold of a Trace collapsible read it. */
function getChainAgentStatus(run: ChainRun): AgentStatus {
  switch (run.status) {
    case "pending":
    case "running":
      return "running"
    case "awaiting":
      return "pending"
    default:
      return run.status
  }
}

export {
  applyChainEvent,
  applyChainEvents,
  createChainRun,
  findStep,
  flattenSteps,
  getChainAgentStatus,
  getChainDiffLines,
  getChainHeader,
  getChainWindow,
  getMcpToolName,
  getChainWork,
  getOnlyReasoning,
  getToolStepTarget,
  getToolStepTitle,
  inferToolKind,
  isChainEmpty,
  isChainRequest,
  isChainRunLive,
  splitChainTurn,
  countChainSteps,
  summarizeChainSteps,
  withChainTiming,
  type ChainCount,
  type ChainDataStep,
  type ChainDiff,
  type ChainEvent,
  type ChainHeader,
  type ChainHeaderTone,
  type ChainMediaStep,
  type ChainMessageStep,
  type ChainNarration,
  type ChainNoticeSeverity,
  type ChainNoticeStep,
  type ChainPlanStep,
  type ChainQuestion,
  type ChainReasoningStep,
  type ChainRun,
  type ChainRunStatus,
  type ChainSegment,
  type ChainSourcesStep,
  type ChainStep,
  type ChainStepInput,
  type ChainToolStep,
  type ChainTurn,
  type ChainUsage,
}
