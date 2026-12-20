import { describe, expect, it } from "vitest"
import { z } from "zod"

import type { ChainDataStep, ChainToolStep } from "./chain-of-thought-model"
import {
  askUser,
  defineChatComponent,
  getChainQuestion,
  getChatComponentFallback,
  getChatComponentGuide,
  getChatComponentState,
  getMcpProgress,
  getSafeUrl,
  matchChatComponent,
  parseChatReferences,
  toAiSdkTools,
  toChatReferenceText,
  toMcpTools,
  validateChatInput,
  joinChatReferences,
  splitChatReferences,
  getChatReferenceId,
  markChatQuestions,
} from "./chat-component-model"

const poster = defineChatComponent({
  name: "generate_poster",
  title: "Poster",
  description: "Make poster takes.",
  input: z.object({
    prompt: z.string(),
    count: z.number().min(1).max(4).default(4),
    aspect: z.enum(["1:1", "3:4", "16:9"]).default("3:4"),
  }),
  output: z.object({
    takes: z.array(z.object({ id: z.string(), url: z.string() })),
  }),
  artifact: ({ input }) => input.prompt && `poster:${input.prompt}`,
  size: ({ input }) => ({ aspectRatio: input.aspect?.replace(":", " / ") }),
  text: ({ input, output }) =>
    output
      ? `${output.takes.length} posters for "${input.prompt}"`
      : `Poster: ${input.prompt ?? ""}`,
  modelOutput: ({ output }) =>
    `Made takes ${output.takes.map((take) => take.id).join(", ")}.`,
})

const tool = (patch: Partial<ChainToolStep>): ChainToolStep => ({
  id: "call-1",
  type: "tool",
  name: "generate_poster",
  kind: "custom",
  status: "running",
  ...patch,
})

describe("defineChatComponent", () => {
  it("defaults to show, pinned and inline, and keeps ask in the composer", () => {
    expect(poster).toMatchObject({
      mode: "show",
      placement: "pinned",
      displays: ["inline"],
    })
    expect(askUser).toMatchObject({ mode: "ask", placement: "composer" })
    expect(() =>
      defineChatComponent({ name: "x", placement: "composer" })
    ).toThrow(/only an ask component/)
  })

  it("pairs a definition with its renderer", () => {
    const Renderer = () => null
    expect(poster.render(Renderer)).toEqual({
      definition: poster,
      renderer: Renderer,
    })
  })
})

describe("matchChatComponent", () => {
  const film = defineChatComponent({ name: "make_film", server: "studio" })
  const weather = defineChatComponent({ name: "weather" })
  const components = [
    poster.render("poster"),
    film.render("film"),
    weather.render("weather"),
  ]

  it("matches plain tool names, MCP-prefixed names and data parts", () => {
    expect(matchChatComponent(tool({}), components)?.renderer).toBe("poster")
    expect(
      matchChatComponent(tool({ name: "mcp__studio__make_film" }), components)
        ?.renderer
    ).toBe("film")
    expect(
      matchChatComponent(tool({ name: "mcp__other__make_film" }), components)
    ).toBeUndefined()
    expect(
      matchChatComponent(
        tool({ name: "mcp__any__generate_poster" }),
        components
      )?.renderer
    ).toBe("poster")
    const data: ChainDataStep = {
      id: "d",
      type: "data",
      name: "weather",
      data: {},
      status: "success",
    }
    expect(matchChatComponent(data, components)?.renderer).toBe("weather")
    expect(
      matchChatComponent(tool({ name: "Bash" }), components)
    ).toBeUndefined()
  })

  it("matches by a predicate instead of a name when the definition has one", () => {
    const app = defineChatComponent({
      name: "mcp-app",
      match: (step) =>
        step.type === "tool" && step.name?.startsWith("mcp__maps__") === true,
    })
    const entries = [app.render("app"), poster.render("poster")]
    expect(
      matchChatComponent(tool({ name: "mcp__maps__show_route" }), entries)
        ?.renderer
    ).toBe("app")
    expect(
      matchChatComponent(tool({ name: "mcp-app" }), entries)
    ).toBeUndefined()
    expect(matchChatComponent(tool({}), entries)?.renderer).toBe("poster")
  })
})

describe("getChatComponentState", () => {
  it("never validates a partial input", () => {
    const state = getChatComponentState(
      tool({ status: "pending", input: { prompt: "Lau" } }),
      poster
    )
    expect(state).toMatchObject({
      inputComplete: false,
      input: { prompt: "Lau" },
      text: "Poster: Lau",
    })
    expect(state.invalid).toBeUndefined()
  })

  it("says what's wrong with a complete input", () => {
    const state = getChatComponentState(
      tool({ status: "running", input: { count: 9 } }),
      poster
    )
    expect(state.invalid).toBe("prompt is missing")
    expect(getChatComponentFallback(state, poster).title).toBe(
      "Couldn't show Poster: prompt is missing"
    )
    const wrong = getChatComponentState(
      tool({ status: "running", input: { prompt: "A", count: 9 } }),
      poster
    )
    expect(wrong.invalid).toMatch(/^count: /)
  })

  it("reads each status: running with progress, preliminary output, done, failed, denied", () => {
    expect(
      getChatComponentState(
        tool({
          input: { prompt: "A" },
          progress: { position: 2, label: "Queued" },
        }),
        poster
      )
    ).toMatchObject({
      status: "running",
      progress: { position: 2, label: "Queued" },
    })

    const preliminary = getChatComponentState(
      tool({
        input: { prompt: "A" },
        progress: { takes: [{ id: "1", url: "https://x" }] },
        preliminary: true,
      }),
      poster
    )
    expect(preliminary.output).toEqual({
      takes: [{ id: "1", url: "https://x" }],
    })
    expect(preliminary.progress).toBeUndefined()

    const done = getChatComponentState(
      tool({
        status: "success",
        input: { prompt: "A", aspect: "16:9" },
        output: { takes: [{ id: "1", url: "https://x" }] },
      }),
      poster
    )
    expect(done).toMatchObject({
      status: "success",
      text: '1 posters for "A"',
      size: { aspectRatio: "16 / 9" },
    })

    expect(
      getChatComponentState(
        tool({
          status: "error",
          input: { prompt: "A" },
          error: "Out of credits",
        }),
        poster
      ).error
    ).toEqual({
      message: "Out of credits",
    })
    expect(
      getChatComponentState(
        tool({
          status: "cancelled",
          input: { prompt: "A" },
          approval: "denied",
        }),
        poster
      )
    ).toMatchObject({ status: "cancelled", approval: "denied" })
  })

  it("treats a call waiting for approval as having its whole input", () => {
    const state = getChatComponentState(
      tool({
        status: "pending",
        approval: "requested",
        input: { prompt: "A" },
      }),
      poster
    )
    expect(state).toMatchObject({ inputComplete: true, approval: "requested" })
  })
})

describe("validateChatInput", () => {
  it("passes plain JSON Schema and no schema, and reports Standard Schema issues", () => {
    expect(validateChatInput(undefined, {})).toEqual({ ok: true })
    expect(validateChatInput({ type: "object" }, 42)).toEqual({ ok: true })
    expect(validateChatInput(z.object({ a: z.string() }), { a: "x" })).toEqual({
      ok: true,
    })
    expect(validateChatInput(z.object({ a: z.string() }), {})).toMatchObject({
      ok: false,
    })
  })
})

describe("references", () => {
  it("writes and reads them back", () => {
    const text = toChatReferenceText({
      label: "Launch film v1",
      key: "film:launch",
      version: 1,
      at: 4,
    })
    expect(text).toBe("[Launch film v1 at 0:04](artifact:film%3Alaunch@1)")
    expect(
      parseChatReferences(
        `See ${text} and [Poster · take 2](artifact:poster%3Ax@3)`
      )
    ).toEqual([
      { label: "Launch film v1", key: "film:launch", version: 1, at: 4 },
      { label: "Poster", key: "poster:x", version: 3, take: "2" },
    ])
  })
})

describe("exporters", () => {
  const vary = defineChatComponent({
    name: "pick_plan",
    description: "Ask which plan.",
    input: z.object({ plans: z.array(z.string()) }),
    mode: "ask",
  })

  it("gives show components execute and ask components none, with toModelOutput", async () => {
    const execute = async () => ({ takes: [] })
    const tools = toAiSdkTools([poster, vary], {
      execute: { generate_poster: execute },
    })
    expect(tools.generate_poster).toMatchObject({
      description: "Make poster takes.",
      execute,
    })
    expect(tools.generate_poster!.inputSchema).toBe(poster.input)
    expect(tools.pick_plan!.execute).toBeUndefined()
    const toModelOutput = tools.generate_poster!.toModelOutput as (
      options: unknown
    ) => unknown
    expect(
      toModelOutput({
        toolCallId: "1",
        input: {},
        output: { takes: [{ id: "a", url: "" }] },
      })
    ).toEqual({
      type: "text",
      value: "Made takes a.",
    })
    expect(() => toAiSdkTools([poster])).toThrow(/execute handler/)
  })

  it("wraps plain JSON Schema with the SDK's helper", () => {
    const wrapped = { wrapped: true }
    const tools = toAiSdkTools([askUser], { jsonSchema: () => wrapped })
    expect(tools.askUser!.inputSchema).toBe(wrapped)
    expect(() => toAiSdkTools([askUser])).toThrow(/jsonSchema/)
  })

  it("carries the same JSON Schema to MCP, with content and structured content", () => {
    const [mcp] = toMcpTools([poster])
    expect(mcp!.config.inputSchema).toMatchObject({
      type: "object",
      properties: { prompt: { type: "string" } },
    })
    expect(mcp!.config.outputSchema).toMatchObject({ type: "object" })
    const output = { takes: [{ id: "a", url: "https://x" }] }
    expect(mcp!.toResult({ prompt: "A" }, output)).toEqual({
      content: [{ type: "text", text: "Made takes a." }],
      structuredContent: output,
    })
    expect(toMcpTools([askUser])[0]!.config.inputSchema).toBe(askUser.input)
  })

  it("writes a guide for the system prompt", () => {
    const guide = getChatComponentGuide([poster, askUser])
    expect(guide).toContain("`generate_poster`: Make poster takes.")
    expect(guide).toContain("`askUser`")
    expect(guide).toContain("artifact:")
  })
})

describe("askUser and URLs", () => {
  it("turns an askUser call into the composer's question", () => {
    const step = tool({
      name: "askUser",
      input: {
        question: "Which plan?",
        options: [{ label: "Team" }, { id: "biz", label: "Business" }],
      },
      awaiting: true,
      status: "pending",
    })
    expect(getChainQuestion(step)).toEqual({
      prompt: "Which plan?",
      options: [
        { id: "0", label: "Team" },
        { id: "biz", label: "Business" },
      ],
    })
    expect(getChainQuestion(tool({ name: "Bash" }))).toBeUndefined()
  })

  it("marks calls to an asking component as questions, answered or not", () => {
    const components = [{ definition: askUser }, { definition: poster }]
    const asked = tool({
      id: "ask",
      name: "askUser",
      input: { question: "Which shape?" },
      output: "Portrait",
      status: "success",
    })
    const shown = tool({ id: "show" })
    const marked = markChatQuestions([asked, shown], components)
    expect(marked[0]).toMatchObject({ question: { prompt: "Which shape?" } })
    expect(marked[1]).toBe(shown)
    const plain = [shown]
    expect(markChatQuestions(plain, components)).toBe(plain)
    expect(markChatQuestions(plain, undefined)).toBe(plain)
  })

  it("lets only https, blob and data images through", () => {
    expect(getSafeUrl("https://example.com/a.png")).toBe(
      "https://example.com/a.png"
    )
    expect(getSafeUrl("data:image/png;base64,AA")).toBeDefined()
    expect(getSafeUrl("javascript:alert(1)")).toBeUndefined()
    expect(getSafeUrl("http://example.com")).toBeUndefined()
    expect(getSafeUrl("data:text/html,<b>")).toBeUndefined()
  })
})

describe("getMcpProgress", () => {
  // notifications/progress params, as the MCP spec documents them.
  it("turns progress of a total into a value, and the message into words", () => {
    expect(
      getMcpProgress({ progress: 2, total: 5, message: "Rendering" })
    ).toEqual({
      value: 0.4,
      label: "Rendering",
    })
    expect(getMcpProgress({ progress: 7, total: 5 })).toEqual({ value: 1 })
    expect(getMcpProgress({ progress: 3, message: "Uploading" })).toEqual({
      label: "Uploading",
    })
  })

  it("shows on the component once patched onto a running call", () => {
    const state = getChatComponentState(
      {
        id: "call",
        type: "tool",
        name: "make_film",
        status: "running",
        input: {},
        progress: getMcpProgress({
          progress: 1,
          total: 4,
          message: "Rendering",
        }),
      },
      defineChatComponent({ name: "make_film" })
    )
    expect(state.progress).toEqual({ value: 0.25, label: "Rendering" })
  })
})

describe("references in messages", () => {
  const film = {
    label: "Launch film v1",
    key: "film:launch",
    version: 1,
    at: 4,
  }
  it("turns chips into links and back", () => {
    const id = getChatReferenceId(film)
    const text = joinChatReferences(
      [
        { type: "mention", id, label: "Launch film v1 at 0:04" },
        { type: "text", text: " the logo lands late" },
      ],
      new Map([[id, film]])
    )
    expect(text).toBe(
      "[Launch film v1 at 0:04](artifact:film%3Alaunch@1) the logo lands late"
    )
    expect(splitChatReferences(text)).toEqual([
      {
        type: "mention",
        kind: "artifact",
        id,
        label: "Launch film v1 at 0:04",
      },
      { type: "text", text: " the logo lands late" },
    ])
  })

  it("leaves text without references alone, and unknown chips as their label", () => {
    expect(splitChatReferences("plain [link](https://a.b)")).toEqual([
      { type: "text", text: "plain [link](https://a.b)" },
    ])
    expect(
      joinChatReferences(
        [{ type: "mention", id: "x", label: "@file.ts" }],
        new Map()
      )
    ).toBe("@file.ts")
  })
})
