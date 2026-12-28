import { readFileSync } from "node:fs"
import path from "node:path"
import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import {
  ChatInput,
  ChatInputActions,
  ChatInputFooter,
  ChatInputSubmit,
  ChatInputTextarea,
  useChatInput,
  useChatInputState,
} from "@/registry/fabricator/shared/ui/chat-input"

// The web app's folder, so the test runs from any working directory.
const WEB = path.resolve(import.meta.dirname, "../../..")

const render = (element: React.ReactElement) => renderToStaticMarkup(element)

function StateProbe() {
  const state = useChatInputState()
  return (
    <output data-keys={Object.keys(state).sort().join(",")}>
      {state.layout}:{state.status}:{state.sendAction}
    </output>
  )
}

function DraftProbe() {
  return <output>{useChatInput().value}</output>
}

describe("ChatInput", () => {
  it("gives parts of your own the state without the draft", () => {
    const html = render(
      <ChatInput layout="large" status="streaming" defaultValue="Hello">
        <StateProbe />
      </ChatInput>
    )
    expect(html).toContain("large:streaming:busy")
    expect(html).not.toMatch(/data-keys="[^"]*\bvalue\b/)
  })

  it("still gives useChatInput the draft", () => {
    const html = render(
      <ChatInput defaultValue="Hello">
        <DraftProbe />
      </ChatInput>
    )
    expect(html).toContain("<output>Hello</output>")
  })

  it("renders a pill with no tools: no + and the field first", () => {
    const html = render(
      <ChatInput apiRef={React.createRef()} onAttach={() => {}}>
        <ChatInputTextarea />
        <ChatInputFooter>
          <ChatInputActions>
            <ChatInputSubmit />
          </ChatInputActions>
        </ChatInputFooter>
      </ChatInput>
    )
    expect(html).not.toContain('data-slot="chat-input-tools"')
    expect(html).toContain('data-slot="chat-input-textarea"')
  })

  it("throws a clear error for useChatInputState outside ChatInput", () => {
    expect(() => render(<StateProbe />)).toThrow(
      "<useChatInputState> must be inside <ChatInput>."
    )
  })
})

describe("Chat Input corners", () => {
  const css = readFileSync(
    path.join(WEB, "registry/styles/fabricator/chat-input.css"),
    "utf8"
  )
  const rule = (name: string) =>
    css.match(new RegExp(`\\.${name} \\{\\s*@apply ([^;]*);`))?.[1] ?? ""

  it("puts the controls a step past a Button, at most half their height", () => {
    const card = rule("cn-chat-input")
    expect(card).toContain(
      "[--chat-input-control-radius:min(var(--radius-wrap),calc(var(--radius-control)*1.5),var(--density-36)/2)]"
    )
    expect(card).toContain(
      "data-[layout=large]:[--chat-input-control-radius:min(var(--radius-wrap),calc(var(--radius-control)*1.5),var(--density-32)/2)]"
    )
  })

  it("keeps the card concentric: the controls' corner plus their inset", () => {
    const card = rule("cn-chat-input")
    expect(card).toContain(
      "[--chat-input-radius:calc(var(--chat-input-control-radius)+var(--chat-input-inset))]"
    )
    expect(card).toContain("rounded-(--chat-input-radius)")
    expect(card).toContain("[--chat-input-inset:var(--density-8)]")
    expect(card).toContain(
      "data-[layout=large]:[--chat-input-inset:var(--density-10)]"
    )
    for (const part of ["cn-chat-input-button", "cn-chat-input-submit"])
      expect(rule(part)).toContain(
        "rounded-[var(--chat-input-control-radius,var(--radius-control))]!"
      )
  })
})
