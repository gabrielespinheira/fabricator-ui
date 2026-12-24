import {
  applyChainEvent,
  type ChainEvent,
  type ChainUsage,
} from "@/registry/bases/__base__/lib/chain-of-thought-model"
import { type LocalThreadRun } from "@/registry/bases/__base__/lib/local-thread"
import { type TodoItem } from "@/registry/bases/__base__/lib/todo-list-model"

// A stand-in for your coding agent, on a clock. The first prompt plays a
// whole turn: a plan, reads and a search, an edit with its diff, a dev server
// left running in the background, the tests (after the person approves them)
// with their output and results, a sub-agent's review, then the answer. The
// follow-up opens a pull request. In your app, run your agent's SDK and turn
// its events into chain events with an adapter instead.

export const TEST_RESULTS_STEP = "test-results"

export type AgentTestSuite = {
  name: string
  file: string
  tests: {
    name: string
    status: "passed" | "running" | "pending"
    duration?: number
  }[]
}

type Wait = (ms: number, signal: AbortSignal) => Promise<void>

/** Resolves after `ms`, or rejects when the run is stopped. */
export const waitFor: Wait = (ms, signal) =>
  new Promise<void>((resolve, reject) => {
    if (signal.aborted) return reject(abortError())
    const timer = setTimeout(resolve, ms)
    signal.addEventListener("abort", () => {
      clearTimeout(timer)
      reject(abortError())
    })
  })

function abortError() {
  const error = new Error("Stopped")
  error.name = "AbortError"
  return error
}

const PLAN: TodoItem[] = [
  {
    id: "find",
    content: "Find where the draft is cleared",
    activeForm: "Finding where the draft is cleared",
    status: "pending",
  },
  {
    id: "keep",
    content: "Keep the draft until the upload succeeds",
    activeForm: "Keeping the draft until the upload succeeds",
    status: "pending",
  },
  {
    id: "test",
    content: "Add a test and run the suite",
    activeForm: "Running the tests",
    status: "pending",
  },
  {
    id: "review",
    content: "Have the change reviewed",
    activeForm: "Reviewing the change",
    status: "pending",
  },
]

const DIFF = {
  path: "src/components/composer.tsx",
  oldText: [
    "async function send(files: File[]) {",
    '  setDraft("")',
    "  await upload(files)",
    "  onSend(draft)",
    "}",
  ].join("\n"),
  newText: [
    "async function send(files: File[]) {",
    "  const kept = draft",
    '  setDraft("")',
    "  try {",
    "    await upload(files)",
    "    onSend(kept)",
    "  } catch (error) {",
    "    setDraft(kept)",
    "    throw error",
    "  }",
    "}",
  ].join("\n"),
}

const TEST_OUTPUT = [
  "$ bun test composer",
  "bun test v1.4.2",
  "",
  "src/components/composer.test.tsx:",
  "✓ sends the draft with its files [18ms]",
  "✓ clears the field once sent [9ms]",
  "✓ keeps the draft when an upload fails [27ms]",
  "✓ restores the caret after a failed upload [14ms]",
  "",
  "src/lib/upload.test.ts:",
  "✓ retries a dropped connection once [41ms]",
  "✓ reports the file that failed [12ms]",
  "",
  " 6 pass",
  " 0 fail",
  "Ran 6 tests across 2 files. [146ms]",
]

export const AGENT_TEST_SUITES: AgentTestSuite[] = [
  {
    name: "Composer",
    file: "src/components/composer.test.tsx",
    tests: [
      {
        name: "sends the draft with its files",
        status: "passed",
        duration: 18,
      },
      { name: "clears the field once sent", status: "passed", duration: 9 },
      {
        name: "keeps the draft when an upload fails",
        status: "passed",
        duration: 27,
      },
      {
        name: "restores the caret after a failed upload",
        status: "passed",
        duration: 14,
      },
    ],
  },
  {
    name: "Upload",
    file: "src/lib/upload.test.ts",
    tests: [
      {
        name: "retries a dropped connection once",
        status: "passed",
        duration: 41,
      },
      { name: "reports the file that failed", status: "passed", duration: 12 },
    ],
  },
]

/** The suites with the first `done` tests finished and the next one running. */
export function getTestSuitesAt(done: number): AgentTestSuite[] {
  let index = 0
  return AGENT_TEST_SUITES.map((suite) => ({
    ...suite,
    tests: suite.tests.map((test) => {
      const position = index++
      if (position < done) return test
      return {
        name: test.name,
        status: position === done ? "running" : "pending",
      }
    }),
  }))
}

const TEST_COUNT = AGENT_TEST_SUITES.reduce(
  (sum, suite) => sum + suite.tests.length,
  0
)

const ANSWER = [
  "Fixed. The composer cleared the draft before the upload finished, so a failed upload lost it. It now keeps what you typed until the files are sent, and puts it back when an upload fails.",
  "",
  "- **`composer.tsx`** holds the draft through the upload and restores it on failure.",
  "- **A new test** covers the failed upload; all 6 tests pass.",
  "- **The review** found nothing to change.",
  "",
  "The dev server is still running if you want to try it.",
].join("\n")

const PR_ANSWER =
  "Opened **#418 Keep the draft when an upload fails** against `main`, with the test run and the review in its description. CI is running."

/** Context used after each stage, so the meter fills as the agent works. */
const CONTEXT_WINDOW = 200_000

function usageAt(used: number, output: number): ChainUsage {
  return {
    inputTokens: used - output,
    cachedInputTokens: Math.round((used - output) * 0.6),
    outputTokens: output,
    reasoningTokens: Math.round(output * 0.3),
    contextUsed: used,
    contextWindow: CONTEXT_WINDOW,
  }
}

type Run = Pick<LocalThreadRun, "update" | "signal" | "waitForResponse">

export function createAgentRun(wait: Wait = waitFor) {
  return async function runAgentReply(context: LocalThreadRun) {
    const { reply, messages } = context
    const prompt = messages.findLast((message) => message.role === "user")
    const text = prompt?.role === "user" ? prompt.text : ""
    const isFollowUp = messages.some(
      (message) => message.role === "assistant" && message.id !== reply.id
    )
    if (isFollowUp && /pull request|\bpr\b/i.test(text)) {
      return openPullRequest(context, wait)
    }
    if (isFollowUp) return answerBriefly(context, wait)
    return fixDrafts(context, wait)
  }
}

export const runAgentReply = createAgentRun()

function emitter({ update }: Pick<Run, "update">) {
  return (event: ChainEvent) =>
    update((run, now) => applyChainEvent(run, event, now))
}

/**
 * Streams a message word by word. Narration is `commentary`, so it stays on
 * the rail: a bare message last in the run reads as the answer starting, and
 * the chain would fold.
 */
async function streamText(
  { update, signal }: Run,
  wait: Wait,
  id: string,
  text: string,
  phase: "commentary" | "answer" = "answer",
  ms = 24
) {
  const emit = emitter({ update })
  emit({ type: "step-start", step: { id, type: "message", text: "", phase } })
  for (const word of text.match(/\S+\s*|\n/g) ?? []) {
    await wait(ms, signal)
    emit({ type: "step-delta", id, text: word })
  }
  emit({ type: "step-end", id })
}

function setUsage({ update }: Pick<Run, "update">, usage: ChainUsage) {
  update((run) => ({ ...run, usage }))
}

async function fixDrafts(context: Run, wait: Wait) {
  const { signal, waitForResponse } = context
  const emit = emitter(context)
  let plan = PLAN
  const advancePlan = (doneIds: string[], activeId?: string) => {
    plan = plan.map((item) => ({
      ...item,
      status: doneIds.includes(item.id!)
        ? "completed"
        : item.id === activeId
          ? "in_progress"
          : item.status,
    }))
    emit({ type: "step-update", id: "plan", patch: { entries: plan } })
  }

  await wait(500, signal)
  emit({
    type: "step-start",
    step: { id: "plan", type: "plan", entries: plan },
  })
  advancePlan([], "find")
  await wait(400, signal)

  for (const [id, path] of [
    ["read-composer", "src/components/composer.tsx"],
    ["read-upload", "src/lib/upload.ts"],
  ] as const) {
    emit({
      type: "step-start",
      step: {
        id,
        type: "tool",
        name: "Read",
        kind: "read",
        input: { file_path: path },
      },
    })
    await wait(650, signal)
    emit({ type: "step-end", id })
  }
  emit({
    type: "step-start",
    step: {
      id: "search",
      type: "tool",
      name: "Grep",
      kind: "search",
      input: { pattern: 'setDraft("")' },
    },
  })
  await wait(600, signal)
  emit({
    type: "step-delta",
    id: "search",
    output: "src/components/composer.tsx:42",
  })
  emit({ type: "step-end", id: "search" })
  setUsage(context, usageAt(38_400, 1_200))
  advancePlan(["find"], "keep")

  await streamText(
    context,
    wait,
    "note-edit",
    "The draft is cleared before the upload finishes. I'll keep it until the files are sent.",
    "commentary"
  )
  emit({
    type: "step-start",
    step: {
      id: "edit",
      type: "tool",
      name: "Edit",
      kind: "edit",
      input: { file_path: DIFF.path },
      diffs: [DIFF],
    },
  })
  await wait(1100, signal)
  emit({ type: "step-end", id: "edit" })
  advancePlan(["find", "keep"], "test")

  // Left running after the turn: the app lists it among background tasks.
  emit({
    type: "step-start",
    step: {
      id: "dev-server",
      type: "tool",
      name: "Bash",
      kind: "terminal",
      input: { command: "bun run dev", description: "Dev server" },
      background: true,
    },
  })
  await wait(700, signal)
  emit({
    type: "step-delta",
    id: "dev-server",
    output: "$ bun run dev\nReady on http://localhost:3000\n",
  })
  emit({ type: "step-end", id: "dev-server" })
  setUsage(context, usageAt(52_900, 2_600))

  emit({
    type: "step-start",
    step: {
      id: "tests",
      type: "tool",
      name: "Bash",
      kind: "terminal",
      input: { command: "bun test composer" },
      approval: "requested",
      status: "pending",
    },
  })
  const response = await waitForResponse("tests")
  if (response.type === "approval" && !response.approved) {
    advancePlan(["find", "keep"])
    await streamText(
      context,
      wait,
      "answer",
      "I left the tests for you to run with `bun test composer`. The fix is in `composer.tsx`: the draft stays until the upload succeeds and comes back when it fails."
    )
    setUsage(context, usageAt(55_100, 3_000))
    return
  }

  for (const line of TEST_OUTPUT) {
    await wait(120, signal)
    emit({ type: "step-delta", id: "tests", output: `${line}\n` })
  }
  emit({ type: "step-end", id: "tests" })

  emit({
    type: "step-start",
    step: {
      id: "results",
      type: "data",
      name: TEST_RESULTS_STEP,
      data: { suites: getTestSuitesAt(0) },
      status: "running",
    },
  })
  for (let done = 1; done <= TEST_COUNT; done++) {
    await wait(260, signal)
    emit({
      type: "step-update",
      id: "results",
      patch: {
        data:
          done < TEST_COUNT
            ? { suites: getTestSuitesAt(done) }
            : { suites: AGENT_TEST_SUITES, duration: 146 },
      },
    })
  }
  emit({ type: "step-end", id: "results" })
  advancePlan(["find", "keep", "test"], "review")
  setUsage(context, usageAt(71_300, 4_100))

  // A sub-agent works on its own rail, nested under its call.
  emit({
    type: "step-start",
    step: {
      id: "review",
      type: "tool",
      name: "Task",
      kind: "agent",
      input: {
        description: "review the change",
        subagent_type: "code-reviewer",
      },
    },
  })
  await wait(500, signal)
  emit({
    type: "step-start",
    parentId: "review",
    step: {
      id: "review-diff",
      type: "tool",
      name: "Bash",
      kind: "terminal",
      input: { command: "git diff" },
    },
  })
  await wait(700, signal)
  emit({ type: "step-end", id: "review-diff" })
  emit({
    type: "step-start",
    parentId: "review",
    step: {
      id: "review-read",
      type: "tool",
      name: "Read",
      kind: "read",
      input: { file_path: "src/components/composer.test.tsx" },
    },
  })
  await wait(700, signal)
  emit({ type: "step-end", id: "review-read" })
  emit({
    type: "step-start",
    parentId: "review",
    step: {
      id: "review-note",
      type: "message",
      phase: "commentary",
      text: "No issues. The draft comes back on both failure paths, and the new test covers the one that lost it.",
    },
  })
  emit({ type: "step-end", id: "review-note" })
  await wait(400, signal)
  emit({ type: "step-end", id: "review" })
  advancePlan(["find", "keep", "test", "review"])

  await streamText(context, wait, "answer", ANSWER)
  setUsage(context, usageAt(84_600, 5_200))
}

async function openPullRequest(context: Run, wait: Wait) {
  const { signal } = context
  const emit = emitter(context)
  await wait(500, signal)
  emit({
    type: "step-start",
    step: {
      id: "push",
      type: "tool",
      name: "Bash",
      kind: "terminal",
      input: { command: "git push -u origin fix/keep-draft-on-upload-error" },
    },
  })
  await wait(900, signal)
  emit({ type: "step-end", id: "push" })
  emit({
    type: "step-start",
    step: {
      id: "pr",
      type: "tool",
      name: "Bash",
      kind: "terminal",
      input: { command: "gh pr create --fill --base main" },
    },
  })
  await wait(1100, signal)
  emit({
    type: "step-delta",
    id: "pr",
    output: "https://github.com/acme/web/pull/418\n",
  })
  emit({ type: "step-end", id: "pr" })
  await streamText(context, wait, "answer", PR_ANSWER)
  setUsage(context, usageAt(88_900, 5_900))
}

async function answerBriefly(context: Run, wait: Wait) {
  const { signal } = context
  const emit = emitter(context)
  await wait(500, signal)
  emit({
    type: "step-start",
    step: {
      id: "read",
      type: "tool",
      name: "Read",
      kind: "read",
      input: { file_path: "src/components/composer.tsx" },
    },
  })
  await wait(700, signal)
  emit({ type: "step-end", id: "read" })
  await streamText(
    context,
    wait,
    "answer",
    "This is a stand-in agent, so it only knows the upload fix. Connect your agent's SDK to `runAgentReply` to answer anything."
  )
}
