// A turn's work as data: the steps an agent took (thinking, narration, tools,
// sources, plans, media, notices, the app's own data), the run they belong to,
// and what Chain of Thought reads from them: the turn's own line ("Worked for
// 2m 14s"), one line per piece of work ("Explored 2 files, 1 search", "Edited
// composer.tsx"), what each line says, which steps stay when the work folds,
// which wait for the person, and the answer. Lines are only ever added at the
// end or updated in place, so nothing already read moves. Adapters turn a
// provider's stream into these steps; everything here is pure, so React web
// and React Native read the same turn.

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
import type { ToolContentBlock } from "./tool-content-model"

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
  /** A word or two that names it, such as "Database". */
  header?: string
  options?: readonly {
    id: string
    label: string
    description?: string
    /** What the option looks like. */
    preview?: { src: string; alt: string }
  }[]
  /** Several options can be picked. */
  multiple?: boolean
}

/** One question's answer: the options picked, and what was typed. */
type ChainAnswer = { optionIds: readonly string[]; text?: string }

/** A question step's output: each question with its answer in words. */
type ChainAnswerOutput = {
  answers: readonly { question: string; selected: string[]; text?: string }[]
  skipped?: boolean
}

/** What an approval asks for, beyond the call itself. */
type ChainApprovalRequest = {
  /** The question over the call: "Run outside the sandbox?" */
  title?: string
  /** Why the agent, or its reviewer, asks. */
  reason?: string
  risk?: "low" | "medium" | "high"
  /**
   * Whether "Allow all" may answer it with the others that wait. By default
   * everything but a high risk may; say `false` for a command.
   */
  allowsTogether?: boolean
  /** Where "always" can apply. "In this chat" by default; empty for none. */
  scopes?: readonly { id: string; label: string }[]
  /**
   * Whether the agent reads why it was denied. With `false`, words typed
   * while it waits are a message, not a denial.
   */
  takesNote?: boolean
  /** The plan that waits for approval, as Markdown. */
  plan?: string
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
  /** What its approval asks for. */
  request?: ChainApprovalRequest
  question?: ChainQuestion
  /** Several questions asked at once, or one that takes several answers. */
  questions?: readonly ChainQuestion[]
  /** The person may skip its questions. */
  canSkip?: boolean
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
  /**
   * What a long call reports while it runs, from a preliminary output. Text
   * ("4 of 10") shows after its line and updates in place.
   */
  progress?: unknown
  /** What came of it, in a few words after its line: "6 passed". */
  result?: string
  /** What a command exited with. */
  exitCode?: number
  /** A result in parts, in order: an MCP call's text, pictures and files. */
  content?: readonly ToolContentBlock[]
  /** A result as data, such as an MCP call's `structuredContent`. */
  data?: unknown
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
  /** A few quiet words after it: "2 of 10". */
  detail?: string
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
    (getStepQuestions(step).length > 0 || step.awaiting === true) &&
    !isAgentStatusSettled(step.status)
  )
}

/** The questions a step asks, one or several; empty for any other step. */
function getStepQuestions(step: ChainStep): readonly ChainQuestion[] {
  if (step.type !== "tool") return []
  if (step.questions?.length) return step.questions
  return step.question ? [step.question] : []
}

/** Answers as the agent reads them: labels instead of option ids. */
function getChainAnswerOutput(
  step: ChainStep | undefined,
  answers: readonly ChainAnswer[],
  skipped = false
): ChainAnswerOutput {
  const questions = step ? getStepQuestions(step) : []
  return {
    answers: questions.map((question, index) => {
      const answer = answers[index]
      const text = answer?.text?.trim()
      return {
        question: question.prompt,
        selected: (answer?.optionIds ?? []).map(
          (id) =>
            question.options?.find((option) => option.id === id)?.label ?? id
        ),
        ...(text ? { text } : {}),
      }
    }),
    ...(skipped ? { skipped: true } : {}),
  }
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

/** An approval still asked when its step ends was never answered. */
function dropOpenApproval(step: ChainStep): ChainStep {
  return step.type === "tool" && step.approval === "requested"
    ? { ...step, approval: undefined }
    : step
}

/** A step cut off by a stop or a failure, with what it asked. */
function cancelStep(step: ChainStep, at: number) {
  return settle({ ...dropOpenApproval(step), status: "cancelled" }, at)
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
              ...dropOpenApproval(step),
              status:
                event.status ?? (step.status === "error" ? "error" : "success"),
            },
            at
          )
        )
      )
    case "run-end": {
      const status = event.status ?? "success"
      // Stopped: what was running is cancelled. Done: it finished.
      const steps = mapSteps(run.steps, (step) => {
        if (!isStepLive(step)) return step
        return status === "cancelled"
          ? cancelStep(step, at)
          : settle({ ...step, status: "success" }, at)
      })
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
        isStepLive(step) ? cancelStep(step, at) : step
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

/**
 * How text between steps sits against the work. It reads in order either way;
 * `inside` folds with the work, `interleaved` stays when the work folds.
 */
type ChainNarration = "inside" | "interleaved"

/** A step in the order it happened, and whether it stays when the work folds. */
type ChainFlowItem = { step: ChainStep; isKept: boolean }

type ChainSegment =
  | { type: "work"; id: string; steps: readonly ChainStep[] }
  | { type: "text"; id: string; text: string; status: AgentStatus }

type ChainTurn = {
  /** Everything but the answer, in the order it happened. */
  flow: readonly ChainFlowItem[]
  /** The steps that fold with the work. */
  work: readonly ChainStep[]
  /** Steps that stay when the work folds: media, and what the app pins. */
  pinned: readonly ChainStep[]
  /** Approvals and questions waiting for the person, oldest first. */
  requests: readonly ChainToolStep[]
  /** The reply's answer, from its last text. */
  answer: string
  /** Whether the answer has started. */
  answering: boolean
  /** With `interleaved`, text and work in the order they came. */
  segments?: readonly ChainSegment[]
}

/**
 * Where each step of a turn goes. Text that more work follows is narration,
 * and the text after the last step is the answer; a provider's own `phase`
 * wins over position. Media is always pinned, and `isPinned` pins the app's
 * own steps. `flow` holds all of it in order, for a chain that draws pinned
 * steps where they happened; `work` and `pinned` hold the two apart, and
 * there a pinned tool call also keeps its line among the work.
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

  const flow: ChainFlowItem[] = []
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
        else flow.push({ step, isKept: true })
        return
      }
      if (isAnswer(step, index)) {
        answerParts.push(step.text)
        return
      }
    }
    const pin = step.type === "media" || (isPinned?.(step) ?? false)
    flow.push({ step, isKept: pin })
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
    flow,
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
    const asked = getStepQuestions(step).length
    if (asked > 0) {
      questions += asked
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

const PATH_KEYS = [
  "file_path",
  "path",
  "filePath",
  "file",
  "target_file",
] as const

const URL_KEYS = ["url", "href", "uri"] as const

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
      const path = location ?? readString(step.input, PATH_KEYS)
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
      const url = readString(step.input, URL_KEYS)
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

/**
 * What a call that asks first would run or reach, in full. Its line shortens
 * a path to its file and an address to its host, too little to say yes to.
 */
function getToolRequestTarget(step: ChainToolStep) {
  switch (step.kind) {
    case "read":
    case "edit":
      return step.locations?.length
        ? step.locations.join("\n")
        : readString(step.input, PATH_KEYS)
    case "request":
      return readString(step.input, URL_KEYS)
    default:
      return getToolStepTarget(step)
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

/** The bare verb, for a call that waits for approval. */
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

/** A step's line as its parts, so a command can be set in monospace. */
type ChainPhrase = {
  /** The work, in the tense of its status: "Reading", "Read", "You denied". */
  verb: string
  /** What it acted on: a file's name, a command, a quoted search. */
  target?: string
  /** The target is a command or a name from code. */
  isCode: boolean
}

/** What the person answered, from a question's output. */
function getQuestionAnswer(step: ChainToolStep) {
  if (isStepLive(step)) return undefined
  if (typeof step.output === "string") return step.output.trim() || undefined
  const output = step.output as Partial<ChainAnswerOutput> | undefined
  if (!Array.isArray(output?.answers)) return undefined
  if (output.skipped) return "Skipped"
  return (
    (output as ChainAnswerOutput).answers
      .map(({ selected, text }) =>
        [...selected, text].filter(Boolean).join(", ")
      )
      .filter(Boolean)
      .join(" · ") || undefined
  )
}

/** A command as one line: its first, without the shell's prompt. */
const firstLine = (text: string) => text.trim().split("\n")[0]!.trim()

/**
 * A tool step's work in words, in the tense of its status: "Reading
 * chat-input.tsx", "Ran bun test", "You denied git push". The step's own
 * `phrase` wins; a question reads as itself and its answer.
 */
function getToolStepPhrase(step: ChainToolStep): ChainPhrase {
  const questions = getStepQuestions(step)
  if (questions.length > 0) {
    const answer = getQuestionAnswer(step)
    const asked = `${isStepLive(step) ? "Asking" : "Asked"} ${questions.length} questions`
    return {
      verb:
        questions.length === 1
          ? questions[0]!.prompt
          : `${asked}${answer ? ":" : ""}`,
      target: answer,
      isCode: false,
    }
  }
  if (step.phrase) return { verb: step.phrase, isCode: false }
  if (step.request?.plan) {
    return {
      verb:
        step.approval === "requested"
          ? "Wants to go ahead with a plan"
          : step.approval === "denied"
            ? "You turned down the plan"
            : "Approved the plan",
      isCode: false,
    }
  }
  const isLive = isStepLive(step)
  const found = getToolStepTarget(step)
  const isCode = step.kind === "terminal"
  // What was searched for reads as a quote: Searched for “setDraft(”.
  const target =
    found && (step.kind === "search" || step.kind === "web")
      ? `“${found}”`
      : found && isCode
        ? firstLine(found)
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
  const phrase = (verb: string): ChainPhrase => ({
    verb,
    ...(object ? { target: object } : {}),
    isCode: isCode && object !== undefined,
  })
  const bare = (verb: string): ChainPhrase => ({ verb, isCode: false })
  const noun =
    step.kind === "web"
      ? "the web"
      : step.kind === "agent"
        ? "an agent"
        : undefined

  // A call that waits for approval hasn't run yet, and a denied one never
  // did: "Wants to run bun test", "You denied bun test".
  if (step.approval === "requested") {
    if (!object && noun) {
      return bare(`Wants to ${step.kind === "web" ? "search" : "run"} ${noun}`)
    }
    return phrase(`Wants to ${BASE_VERBS[step.kind]}`)
  }
  const isDenied = step.approval === "denied"
  if (isDenied || step.status === "cancelled" || step.status === "skipped") {
    const lead = isDenied
      ? step.autoApproved
        ? "Blocked"
        : "You denied"
      : step.status === "skipped"
        ? "Skipped"
        : "You stopped"
    // A denied command says itself: "You denied git push".
    if (isDenied && isCode && object) return phrase(lead)
    if (!object && noun) {
      return bare(
        `${lead} ${step.kind === "web" ? "searching" : "running"} ${noun}`
      )
    }
    return phrase(`${lead} ${LIVE_VERBS[step.kind].toLowerCase()}`)
  }
  if (!object && noun) {
    if (step.kind === "web") {
      return bare(isLive ? "Searching the web" : "Searched the web")
    }
    return bare(isLive ? "Running an agent" : "Ran an agent")
  }
  // A command left running was started, not run.
  if (step.background && step.kind === "terminal") {
    return phrase(isLive ? "Starting" : "Started")
  }
  return phrase((isLive ? LIVE_VERBS : DONE_VERBS)[step.kind])
}

/** The same words as one string, for a title or a screen reader. */
function getToolStepTitle(step: ChainToolStep) {
  const { verb, target } = getToolStepPhrase(step)
  return target ? `${verb} ${target}` : verb
}

/** The few words after a step's line: progress while it runs, then its result. */
function getToolStepResult(step: ChainToolStep) {
  if (isStepLive(step)) {
    return typeof step.progress === "string" && step.progress
      ? step.progress
      : undefined
  }
  // A command can exit with a code and still count as done.
  const exit = step.exitCode ? `exit ${step.exitCode}` : undefined
  if (step.status === "error") return step.result ?? exit ?? "failed"
  if (step.approval === "denied") {
    return step.approvalReason ? `“${step.approvalReason}”` : undefined
  }
  return step.result ?? exit
}

/** A file the turn changed, with every diff it got, oldest first. */
type ChainFileChange = {
  path: string
  added: number
  removed: number
  diffs: readonly ChainDiff[]
}

type ChainChanges = {
  files: readonly ChainFileChange[]
  added: number
  removed: number
}

/**
 * The files some steps changed, each once, and the lines they gained and
 * lost. Edits that failed, were denied or are still being written don't
 * count; a sub-agent's do.
 */
function getChainChanges(steps: readonly ChainStep[]): ChainChanges {
  const files = new Map<string, ChainFileChange>()
  for (const step of flattenSteps(steps)) {
    if (step.type !== "tool" || step.status !== "success") continue
    for (const diff of step.diffs ?? []) {
      const { added, removed } = countDiffLines(getChainDiffLines(diff) ?? [])
      const before = files.get(diff.path)
      files.set(diff.path, {
        path: diff.path,
        added: (before?.added ?? 0) + added,
        removed: (before?.removed ?? 0) + removed,
        diffs: [...(before?.diffs ?? []), diff],
      })
    }
  }
  const list = [...files.values()]
  return {
    files: list,
    added: list.reduce((sum, file) => sum + file.added, 0),
    removed: list.reduce((sum, file) => sum + file.removed, 0),
  }
}

function countDiffLines(lines: readonly FileDiffLine[]) {
  let added = 0
  let removed = 0
  for (const line of lines) {
    if (line.kind === "added") added += 1
    else if (line.kind === "removed") removed += 1
  }
  return { added, removed }
}

/** The plan as it stands: the newest one with tasks or text. */
function getLatestPlan(steps: readonly ChainStep[]) {
  return lastOf(
    steps,
    (step) =>
      step.type === "plan" &&
      Boolean(step.entries?.length || step.markdown?.trim())
  ) as ChainPlanStep | undefined
}

/** Thinking shorter than this isn't worth a line once it's over. */
const SHORT_THINKING = 2000

/** Thinking with nothing to say: over in a moment, or hidden with no time. */
function isPassingThought(step: ChainStep) {
  if (step.type !== "reasoning" || step.status !== "success") return false
  if (step.startedAt === undefined || step.endedAt === undefined) {
    return (
      step.visibility === "hidden" &&
      !step.text?.trim() &&
      !step.summaries?.length
    )
  }
  return step.endedAt - step.startedAt < SHORT_THINKING
}

/** One line of work. A group's `id` is its first step's, so it keeps its place. */
type ChainLine =
  | { type: "step"; id: string; step: ChainStep; isKept: boolean }
  | {
      /** Looking around, merged: reads, searches, pages. */
      type: "explore"
      id: string
      steps: readonly (ChainToolStep | ChainSourcesStep)[]
      isLive: boolean
    }
  | {
      type: "edit"
      id: string
      steps: readonly ChainToolStep[]
      isLive: boolean
    }
  /** Commands, one after another. */
  | {
      type: "commands"
      id: string
      steps: readonly ChainToolStep[]
      isLive: boolean
    }
  /** Calls to one tool, one after another. */
  | {
      type: "calls"
      id: string
      steps: readonly ChainToolStep[]
      isLive: boolean
    }
  /** Sub-agents working side by side, a row each. */
  | {
      type: "agents"
      id: string
      steps: readonly ChainToolStep[]
      isLive: boolean
    }

type ChainLineGroup = Exclude<ChainLine, { type: "step" }>["type"]

/** Which line a step merges into, or nothing when it keeps its own. */
function getLineGroup(step: ChainStep): ChainLineGroup | undefined {
  if (step.type === "sources") return "explore"
  if (step.type !== "tool" || step.awaiting) return undefined
  if (getStepQuestions(step).length > 0) return undefined
  if (step.kind === "agent") {
    return step.approval === "requested" || step.approval === "denied"
      ? undefined
      : "agents"
  }
  // What went wrong, asks or was refused is worth its own line.
  if (step.phrase || step.background) return undefined
  if (step.approval === "requested" || step.approval === "denied") {
    return undefined
  }
  if (!isStepLive(step) && step.status !== "success") return undefined
  if (step.kind === "edit") return "edit"
  // A result in the app's own words ("6 passed") is worth its line too.
  if (step.kind === "terminal") {
    return step.result || step.exitCode ? undefined : "commands"
  }
  if (step.kind === "mcp" || step.kind === "custom") {
    return step.result ? undefined : "calls"
  }
  if (step.kind === "read" || step.kind === "search" || step.kind === "web") {
    return "explore"
  }
  if (step.kind === "request") {
    const method = readString(step.input, ["method"])
    return !method || method.toUpperCase() === "GET" ? "explore" : undefined
  }
  return undefined
}

/**
 * The work as lines, in the order it happened. Neighbours of a kind share
 * one: reads and searches ("Explored 2 files, 1 search"), edits ("Edited 3
 * files"), commands ("Ran 6 commands"), calls to one tool ("Called get_issue
 * ×3"), agents ("2 agents working"). What is still running sits on a line
 * of its own after the ones that are done, so finishing it adds to the line
 * above and the next piece of work takes its place: the list grows at its
 * end and never shifts. A request the person hasn't answered shows where it
 * is asked, so it has no line until something follows it.
 */
function getChainLines(
  flow: readonly ChainFlowItem[],
  {
    isOwn,
    hidePlan = false,
  }: {
    /** Steps the app draws itself, each on a line of its own. */
    isOwn?: (step: ChainStep) => boolean
    /** The plan shows elsewhere, such as over the composer. */
    hidePlan?: boolean
  } = {}
): ChainLine[] {
  const lines: ChainLine[] = []
  let group: ChainLineGroup | undefined
  let members: ChainStep[] = []
  // A plan is one line where it was first made, holding its latest version.
  const plan = getLatestPlan(flow.map((item) => item.step))
  let hasPlan = false

  const flush = () => {
    if (group === undefined || members.length === 0) return
    const id = members[0]!.id
    const type = group
    const push = (steps: ChainStep[], prefix: string, isLive: boolean) => {
      if (steps.length === 0) return
      lines.push({ type, id: `${prefix}-${id}`, steps, isLive } as ChainLine)
    }
    if (type === "agents") push(members, type, members.some(isStepLive))
    else {
      push(
        members.filter((step) => !isStepLive(step)),
        type,
        false
      )
      push(members.filter(isStepLive), "live", true)
    }
    group = undefined
    members = []
  }

  flow.forEach(({ step, isKept }, index) => {
    if (isPassingThought(step)) return
    if (step.type === "message" && !step.text.trim()) return
    if (step.type === "plan" && plan) {
      const isShownElsewhere = hidePlan && Boolean(plan.entries?.length)
      if (isShownElsewhere || hasPlan) return
      hasPlan = true
      flush()
      lines.push({ type: "step", id: step.id, step: plan, isKept })
      return
    }
    if (step.type === "data" && !isKept && !isOwn?.(step)) {
      // Drawn by the app's `renderStep`, on a line of its own.
      flush()
      lines.push({ type: "step", id: step.id, step, isKept })
      return
    }
    if (isChainRequest(step) && !isKept && index === flow.length - 1) return
    const next = isKept || isOwn?.(step) ? undefined : getLineGroup(step)
    const last = lines.at(-1)
    if (
      step.type === "sources" &&
      members.length === 0 &&
      last?.type === "step" &&
      last.step.type === "tool" &&
      last.step.kind === "web" &&
      last.step.status === "success" &&
      !isOwn?.(last.step)
    ) {
      // What a search in the app's own words found joins that search's line.
      lines.pop()
      members.push(last.step)
    }
    if (next === undefined) {
      flush()
      lines.push({ type: "step", id: step.id, step, isKept })
      return
    }
    const previous = members.at(-1)
    const isOtherTool =
      next === "calls" &&
      previous?.type === "tool" &&
      step.type === "tool" &&
      previous.name !== step.name
    if (next !== group || isOtherTool) flush()
    group = next
    members.push(step)
  })
  flush()
  return lines
}

/**
 * What holds the last row while a run works and no line does: "Thinking"
 * between two pieces of work, or the request it waits on. With it the row
 * under the last finished line is always taken, so the next piece of work
 * replaces it instead of pushing the page.
 */
type ChainTail = "thinking" | "approval" | "question"

function getChainTail(
  run: ChainRun,
  turn: Pick<ChainTurn, "requests" | "answering">,
  lines: readonly ChainLine[]
): ChainTail | undefined {
  if (!isChainRunLive(run.status)) return undefined
  const [request] = turn.requests
  if (request) {
    return request.approval === "requested" ? "approval" : "question"
  }
  if (turn.answering) return undefined
  const last = lines.at(-1)
  if (!last) return "thinking"
  if (last.type !== "step") return last.isLive ? undefined : "thinking"
  const { step } = last
  // A retry counting down is what the run is doing.
  if (step.type === "notice" && step.retryAt !== undefined) return undefined
  return isStepLive(step) ? undefined : "thinking"
}

const capitalize = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1)

/** The files some steps touched, each once. */
function countFiles(steps: readonly ChainToolStep[]) {
  const paths = new Set<string>()
  let unnamed = 0
  for (const step of steps) {
    const own = step.diffs?.length
      ? step.diffs.map((diff) => diff.path)
      : (step.locations ?? [])
    const input = readString(step.input, PATH_KEYS)
    if (own.length > 0) for (const path of own) paths.add(path)
    else if (input) paths.add(input)
    else unnamed += 1
  }
  return paths.size + unnamed
}

/**
 * The one tool call of a line, with what a search found counted as part of
 * the search.
 */
function getOnlyTool(steps: readonly ChainStep[]) {
  const [first, ...rest] = steps
  return first?.type === "tool" && rest.every((step) => step.type === "sources")
    ? first
    : undefined
}

/** How many pages a line's searches found, or nothing when none did. */
function getLineSources(steps: readonly ChainStep[]) {
  const count = steps.reduce(
    (total, step) =>
      step.type === "sources" ? total + step.sources.length : total,
    0
  )
  return count > 0 ? plural(count, "source", "sources") : undefined
}

/** A merged line's words. One step alone says its own. */
function getChainLineTitle(line: Exclude<ChainLine, { type: "step" }>) {
  const { type, steps, isLive } = line
  const only = getOnlyTool(steps)
  if (only) {
    // One edit can still touch several files.
    const files = type === "edit" ? countFiles([only]) : 1
    if (files <= 1) return getToolStepTitle(only)
  }
  if (type === "agents") {
    const count = plural(steps.length, "agent", "agents")
    return isLive ? `${count} working` : `${count} finished`
  }
  if (type === "edit") {
    const files = countFiles(steps)
    return `${isLive ? "Editing" : "Edited"} ${plural(files, "file", "files")}`
  }
  const all: readonly (ChainToolStep | ChainSourcesStep)[] = steps
  const tools = all.filter((step) => step.type === "tool")
  if (type === "commands") {
    return `${isLive ? "Running" : "Ran"} ${plural(steps.length, "command", "commands")}`
  }
  if (type === "calls") {
    const name = getMcpToolName(steps[0]!.name)?.tool ?? steps[0]!.name
    const kind = tools[0]?.kind ?? "mcp"
    return `${(isLive ? LIVE_VERBS : DONE_VERBS)[kind]} ${name} ×${steps.length}`
  }
  const reads = tools.filter((step) => step.kind === "read")
  const searches = tools.filter((step) => step.kind === "search").length
  const requests = tools.filter((step) => step.kind === "request").length
  // A search's sources arrive as a step after it: the same search.
  const web = Math.max(
    tools.filter((step) => step.kind === "web").length,
    steps.filter((step) => step.type === "sources").length
  )
  const parts = [
    reads.length > 0 ? plural(countFiles(reads), "file", "files") : undefined,
    searches > 0 ? plural(searches, "search", "searches") : undefined,
    web > 0 ? plural(web, "web search", "web searches") : undefined,
    requests > 0 ? plural(requests, "page", "pages") : undefined,
  ].filter((part) => part !== undefined)
  if (isLive) {
    return reads.length === steps.length
      ? `Reading ${parts[0]}`
      : `Exploring ${parts.join(", ")}`
  }
  if (parts.length === 1) {
    if (searches > 0) return `Ran ${parts[0]}`
    if (web > 0) {
      return web === 1 ? "Searched the web" : `Searched the web ${web} times`
    }
    if (requests > 0) return `Read ${parts[0]}`
  }
  return `Explored ${parts.join(", ")}`
}

/** What a sub-agent is doing now, or the last thing it said once it's done. */
function getAgentActivity(step: ChainToolStep) {
  const steps = step.steps ?? []
  if (!isStepLive(step)) {
    const said = lastOf(steps, (child) => child.type === "message")
    if (said?.type === "message") return said.text
    return typeof step.output === "string" ? step.output : undefined
  }
  const now =
    lastOf(steps, (child) => isStepLive(child)) ?? steps.at(-1) ?? undefined
  if (now?.type === "tool") return getToolStepTitle(now)
  if (now?.type === "reasoning") return "Thinking"
  return undefined
}

/** The kind of sub-agent, when it says more than "general". */
function getAgentType(step: ChainToolStep) {
  const type = readString(step.input, ["subagent_type", "agent_type", "agent"])
  return type && !/^general\b/.test(type) ? type : undefined
}

/** A sub-agent by name: its type ("code-reviewer" → "Code reviewer"), or its task. */
function getAgentName(step: ChainToolStep) {
  const type = getAgentType(step)
  if (type) return capitalize(type.replaceAll(/[-_]/g, " "))
  const task = getToolStepTarget(step)
  return task ? capitalize(task) : "Agent"
}

/** What a sub-agent named by its type was asked to do. */
function getAgentTask(step: ChainToolStep) {
  return getAgentType(step) ? getToolStepTarget(step) : undefined
}

/** A length in whole seconds, so a clock and the time it stops at agree. */
function formatTurnDuration(milliseconds: number) {
  return formatAgentDuration(
    Math.max(1, Math.floor(Math.max(0, milliseconds) / 1000)) * 1000
  )
}

/**
 * The turn's own line, over its work: "Working for 7s", then "Worked for 7s"
 * in the same place. `now` is the clock while it works; without times it says
 * the word alone.
 */
function getChainTurnTitle(run: ChainRun, now?: number) {
  const isLive = isChainRunLive(run.status)
  const end = isLive ? now : run.endedAt
  const elapsed =
    run.startedAt !== undefined && end !== undefined
      ? formatTurnDuration(end - run.startedAt)
      : undefined
  if (isLive) return elapsed ? `Working for ${elapsed}` : "Working"
  if (run.status === "error") {
    return elapsed ? `Failed after ${elapsed}` : "Failed"
  }
  if (run.status === "cancelled") {
    return elapsed ? `You stopped it after ${elapsed}` : "You stopped it"
  }
  const verb = hasTools(run.steps) ? "Worked" : "Thought"
  return elapsed ? `${verb} for ${elapsed}` : verb
}

/**
 * Why a settled run ended before its answer: the message for a card, whether
 * the model declined, and the notice that said it, which the card replaces.
 */
function getChainFailure(run: ChainRun): {
  failure?: string
  isRefused: boolean
  noticeId?: string
} {
  if (isChainRunLive(run.status)) return { isRefused: false }
  const isRefused = run.stopReason === "refusal"
  if (run.status !== "error" && !isRefused) return { isRefused: false }
  const notice = lastOf(
    run.steps,
    (step) =>
      step.type === "notice" &&
      (isRefused ? step.code === "refusal" : step.severity === "error")
  )
  const message = notice?.type === "notice" ? notice.message : undefined
  return {
    ...(isRefused
      ? {}
      : { failure: message ?? run.error?.message ?? "Something went wrong" }),
    isRefused,
    ...(notice ? { noticeId: notice.id } : {}),
  }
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
 * when it only thought, or how it ended: failed or stopped.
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
      title = "Compacting the conversation"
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

/** The files a call changes that come with their change, not just a path. */
function getShownDiffs(step: Pick<ChainToolStep, "diffs">) {
  return (
    step.diffs?.filter(
      (diff) => diff.patch !== undefined || diff.newText !== undefined
    ) ?? []
  )
}

// Beyond this many cells the diff skips the table and shows the old lines
// removed and the new ones added, so a huge write never stalls a frame.
const DIFF_CELL_LIMIT = 250_000

// A turn's counts read every diff again with each delta, and a diff is a new
// object only when it changes, so its lines are worked out once.
const diffLines = new WeakMap<ChainDiff, FileDiffLine[] | undefined>()

/**
 * A step's diff as File Diff's lines. A patch is parsed as it is; old and
 * new text (an Edit's strings, a Write's content) are compared by line,
 * after the shared head and tail are set aside, and numbered from the
 * snippet's first line.
 */
function getChainDiffLines(diff: ChainDiff): FileDiffLine[] | undefined {
  if (!diffLines.has(diff)) diffLines.set(diff, readDiffLines(diff))
  return diffLines.get(diff)
}

function readDiffLines(diff: ChainDiff): FileDiffLine[] | undefined {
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

/** Whether a run has nothing to show: no steps, not started and not failed. */
function isChainEmpty(run: ChainRun) {
  return (
    run.steps.length === 0 &&
    !isChainRunLive(run.status) &&
    // It failed before its first step: the card says why.
    run.status !== "error"
  )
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

/** An entry for one tool: its `mcp__server__*` or kind can stand for many. */
function getToolEntry<Entry>(
  tools: Readonly<Record<string, Entry>> | undefined,
  { name, kind }: Pick<ChainToolStep, "name" | "kind">
): Entry | undefined {
  if (!tools) return undefined
  const mcp = getMcpToolName(name)
  for (const key of [name, mcp ? `mcp__${mcp.server}__*` : undefined, kind]) {
    if (key !== undefined && Object.hasOwn(tools, key)) return tools[key]
  }
  return undefined
}

export {
  applyChainEvent,
  applyChainEvents,
  createChainRun,
  findStep,
  flattenSteps,
  getAgentActivity,
  getAgentName,
  getAgentTask,
  getChainAgentStatus,
  getChainAnswerOutput,
  getChainChanges,
  getChainDiffLines,
  getShownDiffs,
  getChainFailure,
  getChainHeader,
  getChainLines,
  getChainLineTitle,
  getLineSources,
  getOnlyTool,
  getChainTail,
  getChainTurnTitle,
  getChainWindow,
  getMcpToolName,
  getChainWork,
  getLatestPlan,
  getOnlyReasoning,
  getStepQuestions,
  getToolEntry,
  getToolStepPhrase,
  getToolStepResult,
  getToolRequestTarget,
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
  type ChainAnswer,
  type ChainAnswerOutput,
  type ChainApprovalRequest,
  type ChainChanges,
  type ChainCount,
  type ChainDataStep,
  type ChainDiff,
  type ChainEvent,
  type ChainFileChange,
  type ChainFlowItem,
  type ChainHeader,
  type ChainHeaderTone,
  type ChainLine,
  type ChainMediaStep,
  type ChainMessageStep,
  type ChainNarration,
  type ChainNoticeSeverity,
  type ChainNoticeStep,
  type ChainPhrase,
  type ChainPlanStep,
  type ChainQuestion,
  type ChainReasoningStep,
  type ChainRun,
  type ChainRunStatus,
  type ChainSegment,
  type ChainSourcesStep,
  type ChainStep,
  type ChainStepInput,
  type ChainTail,
  type ChainToolStep,
  type ChainTurn,
  type ChainUsage,
}
