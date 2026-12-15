import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"

import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupTextarea,
} from "@/registry/bases/base/ui/input-group"

vi.mock("@/app/(create)/components/icon-placeholder", () => ({
  IconPlaceholder: () => <svg data-icon-placeholder="" />,
}))

const render = (element: React.ReactElement) => renderToStaticMarkup(element)

const getButtons = (markup: string) => markup.match(/<button[^>]*>/g) ?? []

describe("InputGroupAddon text", () => {
  it("sets bare text as Input Group text, so it lines up with the value", () => {
    const markup = render(
      <InputGroup>
        <InputGroupInput aria-label="Search" />
        <InputGroupAddon align="inline-end">12 results</InputGroupAddon>
      </InputGroup>
    )
    expect(markup).toMatch(
      /data-slot="input-group-text"[^>]*>12 results<\/span>/
    )
  })

  it("leaves elements and whitespace as they are", () => {
    const markup = render(
      <InputGroup>
        <InputGroupInput aria-label="Search" />
        <InputGroupAddon>
          <svg data-icon="" /> <b>Docs</b>
        </InputGroupAddon>
      </InputGroup>
    )
    expect(markup).not.toContain('data-slot="input-group-text"')
    expect(markup).toContain("<svg")
    expect(markup).toContain("<b>Docs</b>")
  })
})

describe("InputGroup disabled", () => {
  it("disables its buttons with the input", () => {
    const markup = render(
      <InputGroup>
        <InputGroupInput aria-label="Link" disabled />
        <InputGroupAddon align="inline-end">
          <InputGroupButton>Copy</InputGroupButton>
          <InputGroupButton size="icon-xs" aria-label="Open" />
        </InputGroupAddon>
      </InputGroup>
    )
    const buttons = getButtons(markup)
    expect(buttons).toHaveLength(2)
    for (const button of buttons) expect(button).toMatch(/disabled=""/)
  })

  it("disables them with a textarea too", () => {
    const markup = render(
      <InputGroup>
        <InputGroupTextarea aria-label="Message" disabled />
        <InputGroupAddon align="block-end">
          <InputGroupButton>Send</InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
    )
    expect(getButtons(markup)[0]).toMatch(/disabled=""/)
  })

  it("keeps a button enabled that says so, or while the input is enabled", () => {
    const markup = render(
      <InputGroup>
        <InputGroupInput aria-label="Link" disabled />
        <InputGroupAddon align="inline-end">
          <InputGroupButton disabled={false}>Copy</InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
    )
    expect(getButtons(markup)[0]).not.toMatch(/disabled=""/)
    const enabled = render(
      <InputGroup>
        <InputGroupInput aria-label="Link" />
        <InputGroupAddon align="inline-end">
          <InputGroupButton>Copy</InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
    )
    expect(getButtons(enabled)[0]).not.toMatch(/disabled=""/)
  })
})
