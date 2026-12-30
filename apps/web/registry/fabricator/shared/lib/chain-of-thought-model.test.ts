import { describe, expect, it } from "vitest"

import {
  applyChainEvent,
  applyChainEvents,
  type ChainEvent,
  type ChainRun,
  type ChainStep,
  type ChainToolStep,
  countChainSteps,
  createChainRun,
  getAgentActivity,
  getAgentName,
  getAgentTask,
  getChainAnswerOutput,
  getChainChanges,
  getChainDiffLines,
  getChainFailure,
  getChainHeader,
  getChainLines,
  getChainLineTitle,
  getChainTail,
  getChainTurnTitle,
  getChainWindow,
  getChainWork,
  getLineSources,
  getOnlyReasoning,
  getOnlyTool,
  getToolEntry,
  getToolStepPhrase,
  getToolStepResult,
  getToolStepTitle,
  inferToolKind,
  isChainEmpty,
  splitChainTurn,
  summarizeChainSteps,
  withChainTiming,
} from "./chain-of-thought-model"

const tool = (
  id: string,
  kind: ChainToolStep["kind"],
  extra: Partial<ChainToolStep> = {}
): ChainToolStep => ({
  id,
  type: "tool",
  name: kind,
  kind,
  status: "success",
  ...extra,
})

const run = (steps: ChainStep[], extra: Partial<ChainRun> = {}): ChainRun => ({
  status: "running",
  steps,
  ...extra,
})

// One coding turn: think, read four files, edit one, run the tests, search
// the web with six sources, ask to push, answer.
const TURN: ChainEvent[] = [
  { type: "run-start", at: 0 },
  {
    type: "step-start",
    step: { id: "r1", type: "reasoning", visibility: "full" },
    at: 0,
  },
  { type: "step-delta", id: "r1", text: "Plan the fix", at: 500 },
  { type: "step-end", id: "r1", at: 2_000 },
  {
    type: "step-start",
    step: {
      id: "t1",
      type: "tool",
      name: "Read",
      kind: "read",
      input: { file_path: "src/chat-input.tsx" },
    },
    at: 2_000,
  },
]

describe("applyChainEvent", () => {
  it("starts the run on its first event and stamps times", () => {
    const next = applyChainEvents(createChainRun(), TURN, 99)
    expect(next.status).toBe("running")
    expect(next.startedAt).toBe(0)
    expect(next.steps[0]).toMatchObject({
      type: "reasoning",
      text: "Plan the fix",
      status: "success",
      startedAt: 0,
      endedAt: 2_000,
    })
    expect(next.steps[1]).toMatchObject({ status: "running", startedAt: 2_000 })
  })

  it("stamps `now` when an event has no time", () => {
    const next = applyChainEvent(
      createChainRun(),
      { type: "step-start", step: { id: "m", type: "message", text: "" } },
      42
    )
    expect(next.startedAt).toBe(42)
    expect(next.steps[0]?.startedAt).toBe(42)
  })

  it("appends deltas to text and to a tool's output", () => {
    let next = applyChainEvents(
      createChainRun(),
      [
        { type: "step-start", step: { id: "a", type: "message", text: "Hel" } },
        { type: "step-delta", id: "a", text: "lo" },
        {
          type: "step-start",
          step: { id: "b", type: "tool", name: "Bash", kind: "terminal" },
        },
        { type: "step-delta", id: "b", output: "line 1\n" },
        { type: "step-delta", id: "b", output: "line 2" },
      ],
      0
    )
    expect(next.steps[0]).toMatchObject({ text: "Hello" })
    expect(next.steps[1]).toMatchObject({ output: "line 1\nline 2" })
    next = applyChainEvent(
      next,
      { type: "step-delta", id: "missing", text: "x" },
      0
    )
    expect(next.steps).toHaveLength(2)
  })

  it("ignores updates for steps it never saw", () => {
    const start = applyChainEvents(createChainRun(), TURN, 0)
    expect(
      applyChainEvent(
        start,
        { type: "step-update", id: "nope", patch: { status: "error" } },
        0
      )
    ).toBe(start)
    expect(applyChainEvent(start, { type: "step-end", id: "nope" }, 0)).toBe(
      start
    )
  })

  it("treats a second start for one id as an update", () => {
    const next = applyChainEvents(
      createChainRun(),
      [
        {
          type: "step-start",
          step: { id: "t", type: "tool", name: "Read", kind: "read" },
          at: 1,
        },
        {
          type: "step-start",
          step: {
            id: "t",
            type: "tool",
            name: "Read",
            kind: "read",
            input: { path: "a.ts" },
          },
          at: 5,
        },
      ],
      0
    )
    expect(next.steps).toHaveLength(1)
    expect(next.steps[0]).toMatchObject({
      input: { path: "a.ts" },
      startedAt: 1,
    })
  })

  it("waits on the person while an approval is open", () => {
    let next = applyChainEvents(createChainRun(), TURN, 0)
    next = applyChainEvent(
      next,
      {
        type: "step-update",
        id: "t1",
        patch: { approval: "requested", status: "pending" },
      },
      3_000
    )
    expect(next.status).toBe("awaiting")
    next = applyChainEvent(
      next,
      {
        type: "step-update",
        id: "t1",
        patch: { approval: "approved", status: "running" },
      },
      4_000
    )
    expect(next.status).toBe("running")
  })

  it("settles a step's end time when an update settles it", () => {
    const next = applyChainEvent(
      applyChainEvents(createChainRun(), TURN, 0),
      {
        type: "step-update",
        id: "t1",
        patch: { status: "error", error: "ENOENT" },
      },
      3_000
    )
    expect(next.steps[1]).toMatchObject({ status: "error", endedAt: 3_000 })
  })

  it("nests a sub-agent's steps under its tool", () => {
    const next = applyChainEvents(
      createChainRun(),
      [
        {
          type: "step-start",
          step: { id: "task", type: "tool", name: "Task", kind: "agent" },
        },
        {
          type: "step-start",
          parentId: "task",
          step: { id: "inner", type: "tool", name: "Read", kind: "read" },
        },
        { type: "step-end", id: "inner" },
      ],
      0
    )
    const task = next.steps[0] as ChainToolStep
    expect(next.steps).toHaveLength(1)
    expect(task.steps?.[0]).toMatchObject({ id: "inner", status: "success" })
    expect(task.status).toBe("running")
  })

  it("finishes the run: what still runs finishes too", () => {
    const next = applyChainEvent(
      applyChainEvents(createChainRun(), TURN, 0),
      {
        type: "run-end",
        stopReason: "end_turn",
        usage: { outputTokens: 10 },
        at: 9_000,
      },
      0
    )
    expect(next).toMatchObject({
      status: "success",
      endedAt: 9_000,
      stopReason: "end_turn",
    })
    expect(next.steps[1]).toMatchObject({ status: "success", endedAt: 9_000 })
    expect(next.usage?.outputTokens).toBe(10)
  })

  it("stops the run: what still runs is cancelled", () => {
    const next = applyChainEvent(
      applyChainEvents(createChainRun(), TURN, 0),
      { type: "run-end", status: "cancelled", at: 42_000 },
      0
    )
    expect(next.status).toBe("cancelled")
    expect(next.steps[1]).toMatchObject({
      status: "cancelled",
      endedAt: 42_000,
    })
  })

  it("fails the run with a notice that says why", () => {
    const next = applyChainEvent(
      applyChainEvents(createChainRun(), TURN, 0),
      {
        type: "run-error",
        error: { message: "Rate limited", code: "rate_limit" },
        at: 42_000,
      },
      0
    )
    expect(next.status).toBe("error")
    expect(next.error?.message).toBe("Rate limited")
    expect(next.steps.at(-1)).toMatchObject({
      type: "notice",
      severity: "error",
      message: "Rate limited",
    })
    expect(next.steps[1]?.status).toBe("cancelled")
  })
})

describe("withChainTiming", () => {
  const snapshot = (
    steps: ChainStep[],
    status: ChainRun["status"] = "running"
  ) => run(steps, { status })

  it("starts live steps now and keeps their start across snapshots", () => {
    const first = withChainTiming(
      undefined,
      snapshot([tool("a", "read", { status: "running" })]),
      100
    )
    expect(first.startedAt).toBe(100)
    expect(first.steps[0]?.startedAt).toBe(100)
    const second = withChainTiming(
      first,
      snapshot([tool("a", "read", { status: "running" })]),
      400
    )
    expect(second.steps[0]?.startedAt).toBe(100)
    expect(second.startedAt).toBe(100)
  })

  it("ends a step that settled since the last snapshot", () => {
    const first = withChainTiming(
      undefined,
      snapshot([tool("a", "read", { status: "running" })]),
      100
    )
    const second = withChainTiming(
      first,
      snapshot([tool("a", "read", { status: "success" })], "success"),
      900
    )
    expect(second.steps[0]).toMatchObject({ startedAt: 100, endedAt: 900 })
    expect(second).toMatchObject({ startedAt: 100, endedAt: 900 })
  })

  it("lets stored times win", () => {
    const next = withChainTiming(
      undefined,
      snapshot([tool("a", "read", { status: "running", startedAt: 5 })]),
      100
    )
    expect(next.steps[0]?.startedAt).toBe(5)
  })

  it("stamps nothing on a run loaded settled", () => {
    const next = withChainTiming(
      undefined,
      snapshot([tool("a", "read")], "success"),
      100
    )
    expect(next.startedAt).toBeUndefined()
    expect(next.endedAt).toBeUndefined()
    expect(next.steps[0]?.startedAt).toBeUndefined()
    expect(getChainHeader(next).title).toBe("Worked")
  })
})

describe("splitChainTurn", () => {
  const steps: ChainStep[] = [
    {
      id: "r",
      type: "reasoning",
      status: "success",
      visibility: "full",
      text: "…",
    },
    { id: "n", type: "message", status: "success", text: "Let me read it." },
    tool("t", "read"),
    { id: "a", type: "message", status: "running", text: "The fix is" },
  ]

  it("keeps text before a closing notice as the answer", () => {
    const turn = splitChainTurn(
      run(
        [
          tool("read", "read"),
          {
            id: "text",
            type: "message",
            status: "success",
            text: "Yes. On Team you can add",
          },
          {
            id: "failed",
            type: "notice",
            severity: "error",
            status: "success",
            message: "The connection closed",
          },
        ],
        { status: "error" }
      )
    )
    expect(turn.answer).toBe("Yes. On Team you can add")
    expect(turn.work.map((step) => step.id)).toEqual(["read", "failed"])
  })

  it("puts narration on the rail and the last text in the answer", () => {
    const turn = splitChainTurn(run(steps))
    expect(turn.work.map((step) => step.id)).toEqual(["r", "n", "t"])
    expect(turn.answer).toBe("The fix is")
    expect(turn.answering).toBe(true)
  })

  it("follows the provider's phase over position", () => {
    const turn = splitChainTurn(
      run([
        {
          id: "a",
          type: "message",
          status: "success",
          text: "Answer first",
          phase: "answer",
        },
        tool("t", "read"),
        {
          id: "c",
          type: "message",
          status: "running",
          text: "Checking more",
          phase: "commentary",
        },
      ])
    )
    expect(turn.answer).toBe("Answer first")
    expect(turn.work.map((step) => step.id)).toEqual(["t", "c"])
  })

  it("alternates text and work when interleaved", () => {
    const turn = splitChainTurn(run(steps), { narration: "interleaved" })
    expect(turn.segments?.map((segment) => segment.type)).toEqual([
      "work",
      "text",
      "work",
      "text",
    ])
    expect(turn.answer).toBe("The fix is")
  })

  it("pins media, and leaves a plan where it was made", () => {
    const planned: ChainStep[] = [
      { id: "p1", type: "plan", status: "success", entries: [] },
      { id: "p2", type: "plan", status: "success", entries: [] },
      {
        id: "img",
        type: "media",
        status: "success",
        mediaType: "image/png",
        url: "/a.png",
      },
    ]
    const live = splitChainTurn(run(planned))
    expect(live.pinned.map((step) => step.id)).toEqual(["img"])
    expect(live.work.map((step) => step.id)).toEqual(["p1", "p2"])
    const done = splitChainTurn(run(planned, { status: "success" }))
    expect(done.pinned.map((step) => step.id)).toEqual(["img"])
  })

  it("pins what the app asks for", () => {
    const turn = splitChainTurn(
      run([
        { id: "d", type: "data", status: "success", name: "poster", data: {} },
      ]),
      { isPinned: (step) => step.type === "data" }
    )
    expect(turn.pinned).toHaveLength(1)
    expect(turn.work).toHaveLength(0)
  })

  it("keeps a pinned call's line on the rail", () => {
    const turn = splitChainTurn(
      run([tool("poster", "custom", { status: "running" })]),
      {
        isPinned: (step) => step.id === "poster",
      }
    )
    expect(turn.pinned.map((step) => step.id)).toEqual(["poster"])
    expect(turn.work.map((step) => step.id)).toEqual(["poster"])
  })

  it("collects open requests, nested ones too, and holds the answer", () => {
    const turn = splitChainTurn(
      run([
        tool("task", "agent", {
          status: "running",
          steps: [
            tool("push", "terminal", {
              status: "pending",
              approval: "requested",
            }),
          ],
        }),
        { id: "a", type: "message", status: "running", text: "Pushing" },
      ])
    )
    expect(turn.requests.map((step) => step.id)).toEqual(["push"])
    expect(turn.answering).toBe(false)
  })
})

describe("getChainHeader", () => {
  it("says Thinking before the first step", () => {
    expect(getChainHeader(createChainRun({ status: "running" }))).toMatchObject(
      {
        title: "Thinking",
        isLive: true,
      }
    )
  })

  it("narrates the turn, then summarises it", () => {
    const events: ChainEvent[] = [
      { type: "run-start", at: 0 },
      {
        type: "step-start",
        step: { id: "r", type: "reasoning", visibility: "full" },
        at: 0,
      },
    ]
    let state = applyChainEvents(createChainRun(), events, 0)
    expect(getChainHeader(state).title).toBe("Thinking")

    state = applyChainEvents(
      state,
      [
        { type: "step-end", id: "r", at: 1_000 },
        {
          type: "step-start",
          step: {
            id: "read1",
            type: "tool",
            name: "Read",
            kind: "read",
            input: { file_path: "src/chat-input.tsx" },
          },
          at: 1_000,
        },
      ],
      0
    )
    expect(getChainHeader(state).title).toBe("Reading chat-input.tsx")

    state = applyChainEvents(
      state,
      [
        { type: "step-end", id: "read1", at: 2_000 },
        ...["a", "b", "c"].map((id): ChainEvent => ({
          type: "step-start",
          step: {
            id,
            type: "tool",
            name: "Read",
            kind: "read",
            status: "success",
          },
          at: 2_000,
        })),
        {
          type: "step-start",
          step: {
            id: "edit",
            type: "tool",
            name: "Edit",
            kind: "edit",
            locations: ["src/chat-input.tsx"],
            status: "success",
          },
          at: 3_000,
        },
        {
          type: "step-start",
          step: {
            id: "test",
            type: "tool",
            name: "Bash",
            kind: "terminal",
            input: { command: "bun test" },
            status: "success",
          },
          at: 4_000,
        },
        {
          type: "step-start",
          step: {
            id: "src",
            type: "sources",
            status: "success",
            sources: Array.from({ length: 6 }, (_, index) => ({
              id: `s${index}`,
              title: `Source ${index}`,
            })),
          },
          at: 5_000,
        },
        {
          type: "step-start",
          step: {
            id: "push",
            type: "tool",
            name: "Bash",
            kind: "terminal",
            status: "pending",
            approval: "requested",
          },
          at: 6_000,
        },
      ],
      0
    )
    expect(getChainHeader(state)).toMatchObject({
      title: "Waiting for your approval",
      tone: "warning",
    })

    state = applyChainEvents(
      state,
      [
        {
          type: "step-update",
          id: "push",
          patch: { approval: "approved", status: "success" },
          at: 7_000,
        },
        { type: "run-end", at: 134_000 },
      ],
      0
    )
    expect(getChainHeader(state)).toMatchObject({
      title: "Worked for 2m 14s",
      description:
        "read 4 files, edited 1 file, ran 2 commands, found 6 sources",
      counts: [
        { kind: "read", count: 4, label: "read 4 files" },
        { kind: "edit", count: 1, label: "edited 1 file" },
        { kind: "terminal", count: 2, label: "ran 2 commands" },
        { kind: "sources", count: 6, label: "found 6 sources" },
      ],
      tone: "default",
      isLive: false,
    })
  })

  it("follows the reasoning summary's title", () => {
    const header = getChainHeader(
      run([
        {
          id: "r",
          type: "reasoning",
          status: "running",
          visibility: "summary",
          text: "**Reading the composer**\n\nIt owns its chips.\n\n**Planning the fix**",
        },
      ])
    )
    expect(header.title).toBe("Planning the fix")
  })

  it("asks for an answer to a question", () => {
    expect(
      getChainHeader(
        run([
          tool("q", "custom", {
            status: "pending",
            question: { prompt: "Which format?" },
          }),
        ])
      ).title
    ).toBe("Waiting for your answer")
  })

  it("counts a retry down on the clock it's given", () => {
    const state = run([
      tool("t", "read"),
      {
        id: "n",
        type: "notice",
        status: "running",
        severity: "warning",
        message: "Overloaded",
        code: "retry",
        retryAt: 12_000,
      },
    ])
    expect(getChainHeader(state, 0).title).toBe("Retrying in 12s")
    expect(getChainHeader(state, 11_200).title).toBe("Retrying in 1s")
    expect(getChainHeader(state, 13_000).title).not.toMatch(/Retrying/)
  })

  it("says it's compacting", () => {
    expect(
      getChainHeader(
        run([
          {
            id: "c",
            type: "notice",
            status: "running",
            severity: "info",
            message: "Compacting",
            code: "compaction",
          },
        ])
      ).title
    ).toBe("Compacting the conversation")
  })

  it("adds failed steps while live and settled", () => {
    const state = run([
      tool("a", "terminal", { status: "error" }),
      tool("b", "read", { status: "running" }),
    ])
    expect(getChainHeader(state).description).toBe(
      "ran 1 command, read 1 file, 1 failed"
    )
  })

  it("names how a run ended", () => {
    expect(
      getChainHeader(
        run([tool("a", "read")], {
          status: "error",
          startedAt: 0,
          endedAt: 42_000,
        })
      )
    ).toMatchObject({
      title: "Failed after 42s",
      tone: "destructive",
      status: "error",
    })
    expect(
      getChainHeader(
        run([], { status: "cancelled", startedAt: 0, endedAt: 42_000 })
      ).title
    ).toBe("Stopped after 42s")
    expect(
      getChainHeader(run([], { status: "success", stopReason: "refusal" }))
        .title
    ).toBe("Declined")
    expect(
      getChainHeader(
        run(
          [
            {
              id: "r",
              type: "reasoning",
              status: "success",
              visibility: "full",
            },
          ],
          {
            status: "success",
            startedAt: 0,
            endedAt: 8_000,
          }
        )
      ).title
    ).toBe("Thought for 8s")
    expect(getChainHeader(run([], { status: "error" })).title).toBe("Failed")
  })
})

describe("countChainSteps", () => {
  it("counts each kind, then sources and failures, with their words", () => {
    expect(
      countChainSteps([
        tool("1", "read"),
        tool("2", "read", { status: "error" }),
        tool("3", "web"),
        tool("4", "thinking"),
        {
          id: "s",
          type: "sources",
          status: "success",
          sources: [
            { id: "a", title: "A" },
            { id: "b", title: "B" },
          ],
        },
      ])
    ).toEqual([
      { kind: "read", count: 2, label: "read 2 files" },
      { kind: "web", count: 1, label: "searched the web" },
      { kind: "sources", count: 2, label: "found 2 sources" },
      { kind: "failed", count: 1, label: "1 failed" },
    ])
    expect(countChainSteps([])).toEqual([])
  })

  it("counts a question as asking, not as a tool", () => {
    expect(
      countChainSteps([
        tool("1", "read"),
        tool("2", "custom", { question: { prompt: "Which shape?" } }),
      ])
    ).toEqual([
      { kind: "read", count: 1, label: "read 1 file" },
      { kind: "question", count: 1, label: "asked 1 question" },
    ])
  })

  it("leaves a live header's counts out, as its words are", () => {
    expect(
      getChainHeader(run([tool("1", "read", { status: "running" })])).counts
    ).toBeUndefined()
  })
})

describe("summarizeChainSteps", () => {
  it("names every kind in the order it was first used", () => {
    expect(
      summarizeChainSteps([
        tool("1", "terminal"),
        tool("2", "request"),
        tool("3", "read"),
        tool("4", "edit", { locations: ["a.ts", "b.ts"] }),
        tool("5", "search"),
        tool("6", "web"),
        tool("7", "web"),
        tool("8", "agent", { steps: [tool("x", "read")] }),
        tool("9", "mcp"),
        tool("10", "custom"),
        tool("11", "thinking"),
        { id: "d", type: "data", status: "success", name: "chart", data: {} },
        {
          id: "s",
          type: "sources",
          status: "success",
          sources: [{ id: "a", title: "A" }],
        },
      ])
    ).toBe(
      "ran 1 command, made 1 request, read 1 file, edited 2 files, ran 1 search, searched the web 2 times, started 1 agent, called 1 tool, used 1 tool, found 1 source"
    )
    expect(summarizeChainSteps([])).toBe("")
    expect(summarizeChainSteps([tool("a", "web")])).toBe("searched the web")
  })
})

describe("inferToolKind", () => {
  it.each([
    ["Bash", "terminal"],
    ["shell", "terminal"],
    ["exec_command", "terminal"],
    ["Read", "read"],
    ["view_file", "read"],
    ["Edit", "edit"],
    ["Write", "edit"],
    ["apply_patch", "edit"],
    ["Grep", "search"],
    ["Glob", "search"],
    ["WebSearch", "web"],
    ["web_search", "web"],
    ["WebFetch", "request"],
    ["fetch", "request"],
    ["Task", "agent"],
    ["spawn_agent", "agent"],
    ["mcp__github__create_issue", "mcp"],
    ["getWeather", "custom"],
  ] as const)("reads %s as %s", (name, kind) => {
    expect(inferToolKind(name)).toBe(kind)
  })

  it("lets the app's own kinds win", () => {
    expect(inferToolKind("Bash", { Bash: "custom" })).toBe("custom")
    expect(inferToolKind("deploy", { deploy: "terminal" })).toBe("terminal")
  })
})

describe("getToolStepTitle", () => {
  it("writes the work in the tense of its status", () => {
    expect(
      getToolStepTitle(
        tool("a", "terminal", {
          status: "running",
          input: { command: "bun test chat-input" },
        })
      )
    ).toBe("Running bun test chat-input")
    expect(
      getToolStepTitle(
        tool("a", "read", { input: { file_path: "/repo/src/a.ts" } })
      )
    ).toBe("Read a.ts")
    expect(
      getToolStepTitle(
        tool("a", "request", { input: { url: "https://example.com/x" } })
      )
    ).toBe("Fetched example.com")
    expect(
      getToolStepTitle(
        tool("a", "mcp", {
          name: "mcp__github__create_issue",
          status: "running",
        })
      )
    ).toBe("Calling create_issue")
    expect(getToolStepTitle(tool("a", "web", { status: "running" }))).toBe(
      "Searching the web"
    )
    expect(
      getToolStepTitle(tool("a", "search", { input: { pattern: "setDraft(" } }))
    ).toBe("Searched for “setDraft(”")
    expect(
      getToolStepTitle(tool("a", "read", { phrase: "Skimmed the docs" }))
    ).toBe("Skimmed the docs")
  })

  it("says a call waiting for approval hasn't run, and a denied one didn't", () => {
    const command = { input: { command: "bunx convex deploy" } }
    expect(
      getToolStepTitle(
        tool("a", "terminal", {
          ...command,
          status: "running",
          approval: "requested",
        })
      )
    ).toBe("Wants to run bunx convex deploy")
    expect(
      getToolStepTitle(
        tool("a", "terminal", {
          ...command,
          status: "cancelled",
          approval: "denied",
        })
      )
    ).toBe("You denied bunx convex deploy")
    expect(
      getToolStepTitle(
        tool("a", "web", { status: "running", approval: "requested" })
      )
    ).toBe("Wants to search the web")
  })
})

describe("getToolStepPhrase and getToolStepResult", () => {
  it("sets a command apart, as one line", () => {
    expect(
      getToolStepPhrase(
        tool("t", "terminal", { input: { command: "bun test\n--watch" } })
      )
    ).toEqual({ verb: "Ran", target: "bun test", isCode: true })
  })

  it("starts what's left running, and says who stopped the rest", () => {
    const server = tool("t", "terminal", {
      input: { command: "bun run dev" },
      background: true,
    })
    expect(getToolStepTitle(server)).toBe("Started bun run dev")
    expect(getToolStepTitle({ ...server, status: "running" })).toBe(
      "Starting bun run dev"
    )
    expect(
      getToolStepTitle(
        tool("t", "read", { status: "cancelled", input: { path: "src/a.ts" } })
      )
    ).toBe("You stopped reading a.ts")
    expect(
      getToolStepTitle(
        tool("t", "edit", {
          approval: "denied",
          status: "cancelled",
          input: { path: "src/a.ts" },
        })
      )
    ).toBe("You denied editing a.ts")
  })

  it("reads a question as itself and its answer", () => {
    const asked = tool("q", "custom", {
      status: "running",
      question: { prompt: "Where should I start?" },
    })
    expect(getToolStepTitle(asked)).toBe("Where should I start?")
    expect(
      getToolStepTitle({ ...asked, status: "success", output: "The API" })
    ).toBe("Where should I start? The API")
  })

  it("follows the line with progress, a result, or the reason it was denied", () => {
    const step = tool("t", "terminal")
    expect(
      getToolStepResult({ ...step, status: "running", progress: "4 of 10" })
    ).toBe("4 of 10")
    expect(getToolStepResult({ ...step, result: "10 passed" })).toBe(
      "10 passed"
    )
    expect(getToolStepResult({ ...step, status: "error" })).toBe("failed")
    expect(
      getToolStepResult({
        ...step,
        status: "cancelled",
        approval: "denied",
        approvalReason: "Push after the tests pass.",
      })
    ).toBe("“Push after the tests pass.”")
  })
})

describe("getChainLines", () => {
  const lines = (steps: ChainStep[]) =>
    getChainLines(splitChainTurn(run(steps)).flow)
  const titles = (steps: ChainStep[]) =>
    lines(steps).map((line) =>
      line.type === "step" ? line.id : getChainLineTitle(line)
    )

  it("merges neighbours that look around, and keeps the rest apart", () => {
    expect(
      titles([
        tool("a", "read", { input: { path: "src/a.ts" } }),
        tool("b", "read", { input: { path: "src/b.ts" } }),
        tool("b2", "read", { input: { path: "src/b.ts" } }),
        tool("s", "search", { input: { pattern: "x" } }),
        tool("run", "terminal", { input: { command: "bun test" } }),
        tool("c", "read", { input: { path: "src/c.ts" } }),
      ])
    ).toEqual(["Explored 2 files, 1 search", "Ran bun test", "Read c.ts"])
  })

  it("merges a run of commands, and of calls to one tool", () => {
    const command = (id: string, patch = {}) =>
      tool(id, "terminal", { input: { command: `echo ${id}` }, ...patch })
    const call = (id: string, name: string) => tool(id, "mcp", { name })
    expect(
      titles([
        command("a"),
        command("b"),
        command("c"),
        call("d", "mcp__linear__get_issue"),
        call("e", "mcp__linear__get_issue"),
        call("f", "mcp__linear__list_issues"),
      ])
    ).toEqual([
      "Ran 3 commands",
      "Called get_issue ×2",
      getToolStepTitle(call("f", "mcp__linear__list_issues") as ChainToolStep),
    ])
    // What failed, or says its own words, stays apart.
    expect(
      titles([
        command("a"),
        command("b", { status: "error", exitCode: 1 }),
        command("c", { result: "6 passed" }),
        command("d", { background: true }),
        command("e", { phrase: "Checked the types" }),
      ])
    ).toEqual(["Ran echo a", "b", "c", "d", "e"])
  })

  it("grows a run of six commands by one line at most", () => {
    const steps: ChainStep[] = []
    for (let index = 0; index < 6; index += 1) {
      const input = { command: `echo ${index}` }
      const live = tool(`${index}`, "terminal", { input, status: "running" })
      expect(lines([...steps, live]).length).toBeLessThanOrEqual(2)
      steps.push(tool(`${index}`, "terminal", { input }))
      expect(lines(steps).map((line) => line.id)).toEqual(["commands-0"])
    }
  })

  it("says what a command exited with", () => {
    const step = (patch: Partial<ChainToolStep>) =>
      getToolStepResult(tool("a", "terminal", patch))
    expect(step({ status: "error", exitCode: 1 })).toBe("exit 1")
    expect(step({ exitCode: 2 })).toBe("exit 2")
    expect(step({ exitCode: 0 })).toBeUndefined()
    expect(step({ status: "error", exitCode: 1, result: "2 failed" })).toBe(
      "2 failed"
    )
  })

  it("draws a run that failed before its first step", () => {
    expect(isChainEmpty({ ...run([]), status: "error" })).toBe(false)
    expect(isChainEmpty({ ...run([]), status: "success" })).toBe(true)
  })

  it("asks several questions and reads their answers", () => {
    const step = tool("q", "custom", {
      questions: [
        {
          prompt: "Which database?",
          options: [{ id: "pg", label: "Postgres" }],
        },
        { prompt: "Which regions?", multiple: true },
      ],
    }) as ChainToolStep
    const output = getChainAnswerOutput(step, [
      { optionIds: ["pg"] },
      { optionIds: ["eu", "us"], text: " and Asia " },
    ])
    expect(output.answers).toEqual([
      { question: "Which database?", selected: ["Postgres"] },
      { question: "Which regions?", selected: ["eu", "us"], text: "and Asia" },
    ])
    expect(getToolStepTitle(step)).toContain("Asked 2 questions")
    expect(getToolStepTitle({ ...step, output })).toStartWith(
      "Asked 2 questions: Postgres"
    )
  })

  it("names what became of a plan, not the tool that sent it", () => {
    const plan = (state: Partial<ChainToolStep>) =>
      getToolStepTitle({
        ...(tool("p", "custom", {
          name: "ExitPlanMode",
          ...state,
        }) as ChainToolStep),
        request: { plan: "1. Read" },
      })
    expect(plan({ approval: "requested" })).toBe(
      "Wants to go ahead with a plan"
    )
    expect(plan({ approval: "approved" })).toBe("Approved the plan")
    expect(plan({ approval: "denied" })).toBe("You turned down the plan")
  })

  it("counts a web search and its sources once", () => {
    expect(
      titles([
        tool("w", "web", { input: { query: "anchor" } }),
        { id: "src", type: "sources", status: "success", sources: [] },
      ])
    ).toEqual(["Searched the web for “anchor”"])
  })

  it("joins what a search in the app's words found to its line", () => {
    const steps: ChainStep[] = [
      tool("run", "terminal", { phrase: "Ran Python" }),
      tool("w", "web", { phrase: "Searched the web" }),
      {
        id: "src",
        type: "sources",
        status: "success",
        sources: [
          { id: "a", title: "A" },
          { id: "b", title: "B" },
        ],
      },
    ]
    expect(titles(steps)).toEqual(["run", "Searched the web"])
    expect(getOnlyTool(steps.slice(1))?.id).toBe("w")
    expect(getLineSources(steps)).toBe("2 sources")
    expect(getLineSources(steps.slice(0, 2))).toBeUndefined()
  })

  it("keeps a failure, a question and a denied call on their own lines", () => {
    expect(
      titles([
        tool("a", "read"),
        tool("bad", "read", { status: "error" }),
        tool("no", "read", { status: "cancelled", approval: "denied" }),
        tool("q", "custom", { question: { prompt: "Which?" } }),
        tool("b", "read"),
      ])
    ).toEqual(["Read", "bad", "no", "q", "Read"])
  })

  it("leaves out thinking that was over in a moment", () => {
    const thought = (id: string, endedAt: number): ChainStep => ({
      id,
      type: "reasoning",
      status: "success",
      visibility: "full",
      startedAt: 0,
      endedAt,
    })
    expect(
      titles([
        tool("a", "read", { input: { path: "a.ts" } }),
        thought("short", 1_200),
        tool("b", "read", { input: { path: "b.ts" } }),
        thought("long", 4_000),
      ])
    ).toEqual(["Explored 2 files", "long"])
  })

  it("gives side-by-side agents one line, named by their type", () => {
    const agent = (id: string, status: ChainStep["status"]) =>
      tool(id, "agent", {
        status,
        input: { subagent_type: "code-reviewer", description: "review it" },
        steps: [
          tool(`${id}-r`, "read", { status, input: { path: "src/a.ts" } }),
        ],
      })
    expect(titles([agent("a", "running"), agent("b", "success")])).toEqual([
      "2 agents working",
    ])
    expect(titles([agent("a", "success"), agent("b", "success")])).toEqual([
      "2 agents finished",
    ])
    expect(getAgentName(agent("a", "running"))).toBe("Code reviewer")
    expect(getAgentTask(agent("a", "running"))).toBe("review it")
    expect(getAgentActivity(agent("a", "running"))).toBe("Reading a.ts")
  })

  it("names an agent with no type after its task, word for word", () => {
    const agent = tool("a", "agent", {
      input: {
        subagent_type: "general-purpose",
        description: "FAB-212 review",
      },
    })
    expect(getAgentName(agent)).toBe("FAB-212 review")
    expect(getAgentTask(agent)).toBeUndefined()
  })

  it("keeps one line for a plan, where it was first made", () => {
    const plan = (id: string, content: string): ChainStep => ({
      id,
      type: "plan",
      status: "success",
      entries: [{ content, status: "pending" }],
    })
    const steps = [plan("p1", "First"), tool("a", "read"), plan("p2", "Second")]
    const [line, ...rest] = lines(steps)
    expect(line).toMatchObject({ id: "p1", step: { id: "p2" } })
    expect(rest).toHaveLength(1)
    expect(
      getChainLines(splitChainTurn(run(steps)).flow, { hidePlan: true })
    ).toHaveLength(1)
  })

  it("draws a request where it's asked until work follows it", () => {
    const ask = tool("ask", "terminal", {
      status: "pending",
      approval: "requested",
      input: { command: "bun test" },
    })
    expect(titles([tool("a", "read"), ask])).toEqual(["Read"])
    expect(titles([ask, tool("a", "read")])).toEqual(["ask", "Read"])
  })
})

describe("a turn as it streams", () => {
  // Two reads at once, a passing thought, a third read, narration, an edit, an
  // approval, then the answer: every way a line can arrive, settle or merge.
  const read = (id: string, at: number): ChainEvent => ({
    type: "step-start",
    step: {
      id,
      type: "tool",
      name: "Read",
      kind: "read",
      input: { path: `src/${id}.ts` },
    },
    at,
  })
  const events: ChainEvent[] = [
    { type: "run-start", at: 0 },
    read("a", 100),
    read("b", 200),
    { type: "step-end", id: "b", at: 300 },
    { type: "step-end", id: "a", at: 400 },
    {
      type: "step-start",
      step: { id: "r", type: "reasoning", visibility: "full" },
      at: 500,
    },
    { type: "step-end", id: "r", at: 1_500 },
    read("c", 1_600),
    { type: "step-end", id: "c", at: 1_700 },
    {
      type: "step-start",
      step: { id: "n", type: "message", text: "", phase: "commentary" },
      at: 1_800,
    },
    { type: "step-delta", id: "n", text: "I'll keep the draft.", at: 1_900 },
    { type: "step-end", id: "n", at: 2_000 },
    {
      type: "step-start",
      step: {
        id: "e",
        type: "tool",
        name: "Edit",
        kind: "edit",
        input: { path: "src/a.ts" },
      },
      at: 2_100,
    },
    { type: "step-end", id: "e", at: 2_200 },
    {
      type: "step-start",
      step: {
        id: "t",
        type: "tool",
        name: "Bash",
        kind: "terminal",
        status: "pending",
        approval: "requested",
        input: { command: "bun test" },
      },
      at: 2_300,
    },
    {
      type: "step-update",
      id: "t",
      patch: { approval: "approved", status: "running" },
      at: 2_400,
    },
    { type: "step-end", id: "t", at: 2_500 },
    { type: "step-start", step: { id: "x", type: "message", text: "" } },
    { type: "step-delta", id: "x", text: "Fixed.", at: 2_600 },
  ]

  it("only adds rows at the end, and never takes one away", () => {
    let current = createChainRun()
    let before: { ids: string[]; rows: number } = { ids: [], rows: 0 }
    for (const event of events) {
      current = applyChainEvent(current, event, 0)
      const turn = splitChainTurn(current)
      const lines = getChainLines(turn.flow)
      const tail = getChainTail(current, turn, lines)
      const settled = lines
        .filter((line) =>
          line.type === "step"
            ? line.step.status !== "running" && line.step.status !== "pending"
            : !line.isLive
        )
        .map((line) => line.id)
      const label = JSON.stringify(event)
      // A finished line keeps its place: the ones before it stay before it.
      expect(settled.slice(0, before.ids.length), label).toEqual(before.ids)
      // The answer's first words take the row the tail held.
      const rows = lines.length + (tail || turn.answering ? 1 : 0)
      expect(rows, label).toBeGreaterThanOrEqual(before.rows)
      before = { ids: settled, rows }
    }
    expect(before.ids).toEqual(["explore-a", "n", "edit-e", "commands-t"])
  })
})

describe("getChainTurnTitle", () => {
  const worked = (extra: Partial<ChainRun>) =>
    run([tool("t", "read")], { startedAt: 0, ...extra })

  it("stops on the second its clock showed", () => {
    expect(getChainTurnTitle(worked({}), 15_800)).toBe("Working for 15s")
    expect(
      getChainTurnTitle(worked({ status: "success", endedAt: 15_800 }))
    ).toBe("Worked for 15s")
  })

  it("says how a turn ended", () => {
    const at = { endedAt: 42_000 }
    expect(getChainTurnTitle(worked({ status: "error", ...at }))).toBe(
      "Failed after 42s"
    )
    expect(getChainTurnTitle(worked({ status: "cancelled", ...at }))).toBe(
      "You stopped it after 42s"
    )
    expect(getChainTurnTitle(run([], { status: "success" }))).toBe("Thought")
    expect(
      getChainTurnTitle(run([tool("t", "read")], { status: "success" }))
    ).toBe("Worked")
  })
})

describe("getChainFailure", () => {
  const notice: ChainStep = {
    id: "n",
    type: "notice",
    status: "success",
    severity: "error",
    code: "rate_limit",
    message: "Usage limit reached. It resets at 4 pm.",
  }

  it("takes the failed run's own notice, which its card replaces", () => {
    expect(getChainFailure(run([notice], { status: "error" }))).toEqual({
      failure: "Usage limit reached. It resets at 4 pm.",
      isRefused: false,
      noticeId: "n",
    })
    // The run went on after it: the notice stays a line among the work.
    expect(getChainFailure(run([notice], { status: "running" }))).toEqual({
      isRefused: false,
    })
  })

  it("falls back to the run's error, then to plain words", () => {
    expect(
      getChainFailure(
        run([], { status: "error", error: { message: "Connection lost" } })
      ).failure
    ).toBe("Connection lost")
    expect(getChainFailure(run([], { status: "error" })).failure).toBe(
      "Something went wrong"
    )
  })

  it("knows a refusal from a failure", () => {
    expect(
      getChainFailure(run([], { status: "success", stopReason: "refusal" }))
    ).toEqual({ isRefused: true })
  })
})

describe("getChainChanges", () => {
  it("counts each file once, and only edits that landed", () => {
    const edit = (
      id: string,
      path: string,
      status: ChainStep["status"] = "success"
    ) =>
      tool(id, "edit", {
        status,
        diffs: [{ path, oldText: "a\nb", newText: "a\nc\nd" }],
      })
    expect(
      getChainChanges([
        edit("1", "a.ts"),
        edit("2", "a.ts"),
        edit("3", "b.ts", "error"),
        tool("task", "agent", { steps: [edit("4", "c.ts")] }),
      ])
    ).toMatchObject({
      files: [
        { path: "a.ts", added: 4, removed: 2 },
        { path: "c.ts", added: 2, removed: 1 },
      ],
      added: 6,
      removed: 3,
    })
  })
})

describe("getChainWindow", () => {
  it("keeps the newest steps of a running chain", () => {
    expect(
      getChainWindow({
        total: 12,
        liveEdge: 3,
        isRunning: true,
        isExpanded: false,
      })
    ).toEqual({ hidden: 9 })
    expect(
      getChainWindow({
        total: 12,
        liveEdge: 3,
        isRunning: false,
        isExpanded: false,
      })
    ).toEqual({ hidden: 0 })
    expect(
      getChainWindow({
        total: 12,
        liveEdge: 3,
        isRunning: true,
        isExpanded: true,
      })
    ).toEqual({ hidden: 0 })
  })
})

describe("getChainWork, getOnlyReasoning and isChainEmpty", () => {
  it("finds a run that only thought", () => {
    const reasoning: ChainStep = {
      id: "r",
      type: "reasoning",
      status: "success",
      visibility: "full",
    }
    expect(
      getOnlyReasoning(
        run([
          reasoning,
          { id: "a", type: "message", status: "success", text: "Hi" },
        ])
      )
    ).toBe(reasoning)
    expect(
      getOnlyReasoning(run([reasoning, tool("t", "read")]))
    ).toBeUndefined()
  })

  it("counts narration as work and the reply's text as not", () => {
    const answer: ChainStep = {
      id: "a",
      type: "message",
      status: "success",
      text: "Hi",
    }
    const narration: ChainStep = {
      id: "n",
      type: "message",
      status: "success",
      text: "Looking",
      phase: "commentary",
    }
    expect(getChainWork(run([answer]))).toEqual([])
    expect(getChainWork(run([narration, answer]))).toEqual([narration])
  })

  it("is empty with no steps once settled", () => {
    expect(isChainEmpty(run([], { status: "success" }))).toBe(true)
    expect(isChainEmpty(run([], { status: "running" }))).toBe(false)
  })
})

describe("getChainDiffLines", () => {
  it("diffs an edit's strings by line, keeping the shared head and tail", () => {
    expect(
      getChainDiffLines({
        path: "a.ts",
        oldText: 'const a = 1\nsetDraft("")\nsend()',
        newText: 'const a = 1\nif (ok) setDraft("")\nsend()',
      })
    ).toEqual([
      { kind: "context", content: "const a = 1", oldNumber: 1, newNumber: 1 },
      { kind: "removed", content: 'setDraft("")', oldNumber: 2 },
      { kind: "added", content: 'if (ok) setDraft("")', newNumber: 2 },
      { kind: "context", content: "send()", oldNumber: 3, newNumber: 3 },
    ])
  })

  it("keeps lines both sides share inside a change", () => {
    const lines = getChainDiffLines({
      path: "a",
      oldText: "a\nb\nc\nd",
      newText: "a\nx\nc\ny",
    })
    expect(lines?.map((line) => `${line.kind[0]}${line.content}`)).toEqual([
      "ca",
      "rb",
      "ax",
      "cc",
      "rd",
      "ay",
    ])
  })

  it("adds every line of a new file", () => {
    expect(getChainDiffLines({ path: "a", newText: "one\ntwo" })).toEqual([
      { kind: "added", content: "one", newNumber: 1 },
      { kind: "added", content: "two", newNumber: 2 },
    ])
  })

  it("parses a patch, and has nothing without text", () => {
    expect(
      getChainDiffLines({
        path: "a",
        patch: "--- a/a\n+++ b/a\n@@ -1 +1 @@\n-x\n+y\n",
      })?.filter((line) => line.kind !== "hunk")
    ).toMatchObject([
      { kind: "removed", content: "x" },
      { kind: "added", content: "y" },
    ])
    expect(getChainDiffLines({ path: "a" })).toBeUndefined()
  })
})

describe("getToolEntry", () => {
  it("prefers the name, then the server, then the kind", () => {
    const tools = { mcp__linear__get: 1, "mcp__linear__*": 2, mcp: 3 }
    const pick = (name: string) => getToolEntry(tools, { name, kind: "mcp" })
    expect(pick("mcp__linear__get")).toBe(1)
    expect(pick("mcp__linear__list")).toBe(2)
    expect(pick("mcp__sentry__list")).toBe(3)
    expect(getToolEntry(tools, { name: "toString", kind: "read" })).toBe(
      undefined
    )
  })
})
