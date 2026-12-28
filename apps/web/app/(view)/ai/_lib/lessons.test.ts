import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"

import { getComponentGroup } from "@/lib/component-groups"

import { ANATOMY, readAnatomy, SCENARIOS } from "./anatomy"
import {
  getChangedLines,
  getComposerCode,
  getModelCode,
  getRequestCode,
  getWorkCode,
} from "./lesson-code"
import { COMPONENT_LAYERS, LESSONS } from "./lessons"

describe("getChangedLines", () => {
  it("marks nothing without a previous version", () => {
    expect(getChangedLines(undefined, "a\nb")).toEqual([])
    expect(getChangedLines("a\nb", "a\nb")).toEqual([])
  })

  it("groups added and changed lines into ranges", () => {
    expect(getChangedLines("a\nb\nc", "a\nx\ny\nc\nz")).toEqual([
      [2, 3],
      [5, 5],
    ])
  })
})

describe("lesson code", () => {
  it("renders every lesson's defaults", () => {
    for (const lesson of LESSONS) {
      const files = (lesson.code as (options: object) => unknown)(
        lesson.defaults
      )
      const list = Array.isArray(files) ? files : [files]
      expect(list.length, lesson.id).toBeGreaterThan(0)
      for (const file of list) expect(file.code.length).toBeGreaterThan(0)
    }
  })

  it("adds askUser only for a question", () => {
    const question = getRequestCode({
      request: "question",
      approvals: "inline",
    })
    const approval = getRequestCode({
      request: "approval",
      approvals: "composer",
    })
    expect(question.code).toContain("askUser.render(null)")
    expect(approval.code).not.toContain("askUser")
    expect(approval.code).toContain(`approvals="composer"`)
    expect(question.code).not.toContain("approvals=")
  })

  it("shows the narration option it was given", () => {
    const work = { reads: true, edits: true, commands: true, plan: true }
    expect(getWorkCode({ ...work, narration: "inside" }).code).not.toContain(
      "interleaved"
    )
    expect(getWorkCode({ ...work, narration: "interleaved" }).code).toContain(
      `narration: "interleaved"`
    )
  })

  it("awaits the AI SDK's async message conversion", () => {
    const route = getModelCode({ backend: "ai-sdk" }).find((file) =>
      file.filename.endsWith("route.ts")
    )
    expect(route?.code).toContain("await convertToModelMessages(")
  })
})

describe("component map", () => {
  it("places every component the sidebar files under AI", () => {
    const placed = new Set(
      COMPONENT_LAYERS.flatMap((layer) =>
        layer.parts.map((part) => part.href.split("#")[0].split("/").at(-1))
      )
    )
    const source = readFileSync(
      fileURLToPath(
        new URL("../../../../lib/component-groups.ts", import.meta.url)
      ),
      "utf8"
    )
    const ai = [...source.matchAll(/^\s*"?([a-z-]+)"?: "AI",$/gm)].map(
      (match) => match[1]
    )
    expect(ai.length).toBeGreaterThan(20)
    for (const name of ai) {
      expect(getComponentGroup(name)).toBe("AI")
      expect(placed, name).toContain(name)
    }
  })
})

// A stand-in for the page's elements: enough DOM for readAnatomy.
class FakeElement {
  parent: FakeElement | null = null
  constructor(
    readonly slot: string | null,
    readonly children: FakeElement[] = [],
    readonly textContent = ""
  ) {
    for (const child of children) child.parent = this
  }
  getAttribute(name: string) {
    return name === "data-slot" ? this.slot : null
  }
  matches() {
    return this.slot !== null && this.slot in ANATOMY
  }
  contains(other: FakeElement): boolean {
    return (
      other === this || this.children.some((child) => child.contains(other))
    )
  }
  querySelectorAll(): FakeElement[] {
    return this.children.flatMap((child) => [
      ...(child.matches() ? [child] : []),
      ...child.querySelectorAll(),
    ])
  }
}

describe("readAnatomy", () => {
  it("nests listed parts as the page does and skips the rest", () => {
    const panel = new FakeElement("app-shell-panel", [
      new FakeElement("chat-input"),
    ])
    const root = new FakeElement("thread", [
      new FakeElement("message-scroller", [
        new FakeElement(
          "thread-user-message",
          [new FakeElement("message-bubble")],
          "Fix the museum day"
        ),
        new FakeElement("thread-assistant-message", [
          new FakeElement("div", [new FakeElement("chain-of-thought")]),
          new FakeElement("message-response"),
        ]),
      ]),
      new FakeElement("thread-composer", [new FakeElement("chat-input")]),
      panel,
    ])
    const tree = readAnatomy(
      root as unknown as Element,
      panel as unknown as Element
    )
    const names = (nodes: typeof tree): unknown[] =>
      nodes.map((node) =>
        node.children.length > 0
          ? [node.part.name, names(node.children)]
          : node.part.name
      )
    expect(names(tree)).toEqual([
      [
        "Thread",
        [
          [
            "ThreadViewport",
            [
              "ThreadUserMessage",
              ["ThreadAssistantMessage", ["ChainOfThought", "MessageResponse"]],
            ],
          ],
          ["ThreadComposer", ["ChatInput"]],
          "AppShellPanel",
        ],
      ],
    ])
    expect(tree[0].children[0].children[0].hint).toBe("Fix the museum day")
  })
})

describe("anatomy", () => {
  it("points every part and chat at a lesson and its docs", () => {
    const lessons = new Set<string>(LESSONS.map((lesson) => lesson.id))
    for (const [slot, part] of Object.entries(ANATOMY)) {
      expect(lessons, slot).toContain(part.lesson)
      expect(part.href, slot).toMatch(/^\/docs\//)
    }
    for (const scenario of SCENARIOS) {
      expect(lessons, scenario.id).toContain(scenario.lesson)
    }
  })
})

describe("composer code", () => {
  const custom = {
    composer: "custom" as const,
    attach: false,
    search: false,
    dictation: true,
    model: true,
    context: true,
  }

  it("writes dictation through the composer's API, with its icon", () => {
    const { code } = getComposerCode(custom)
    expect(code).toContain("composer.apiRef.current?.setValue(text)")
    expect(code).toContain(`import { MicIcon } from "@fabricator-ui/icons"`)
    expect(code).toContain("<ModelMenu />")
    expect(code).toContain("<ChatInputContextMeter")
  })

  it("leaves out what's switched off", () => {
    const { code } = getComposerCode({
      ...custom,
      dictation: false,
      model: false,
      context: false,
    })
    expect(code).not.toMatch(/Dictat|MicIcon|ModelMenu|ContextMeter/)
  })
})
