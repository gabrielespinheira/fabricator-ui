import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import {
  Stepper,
  StepperContent,
  StepperIndicator,
  StepperItem,
  StepperSeparator,
  StepperTitle,
  StepperTrigger,
} from "@/registry/fabricator/shared/ui/stepper"

const render = (element: React.ReactElement) => renderToStaticMarkup(element)

function getItems(markup: string) {
  return markup.match(/<li[^>]*>/g) ?? []
}

describe("Stepper", () => {
  it("lays out horizontally unless told otherwise", () => {
    expect(render(<Stepper value={1} />)).toContain(
      'data-orientation="horizontal"'
    )
    expect(render(<Stepper value={1} orientation="vertical" />)).toContain(
      'data-orientation="vertical"'
    )
  })

  it("draws no track by default, so progress reads from the marks", () => {
    const markup = render(
      <Stepper value={2}>
        <StepperItem step={1} />
        <StepperItem step={2} />
      </Stepper>
    )
    expect(markup).not.toContain('data-slot="stepper-track"')
    expect(markup).not.toContain("data-track")
  })

  it("draws a progress track in every step with track, hidden from screen readers", () => {
    const markup = render(
      <Stepper value={2} track>
        <StepperItem step={1} />
        <StepperItem step={2} />
      </Stepper>
    )
    expect(markup).toContain('data-track=""')
    expect(
      markup.match(/data-slot="stepper-track"[^>]*aria-hidden/g)
    ).toHaveLength(2)
  })

  it("marks an invalid step and says so after its number", () => {
    const markup = render(
      <Stepper value={2}>
        <StepperItem step={1} invalid>
          <StepperIndicator />
        </StepperItem>
      </Stepper>
    )
    expect(getItems(markup)[0]).toContain('data-invalid=""')
    expect(markup).toContain('data-mark="error"')
    expect(markup).toContain(", has an error")
    expect(markup).not.toContain(", done")
  })

  it("marks a disabled step", () => {
    const markup = render(
      <Stepper value={1}>
        <StepperItem step={2} disabled />
      </Stepper>
    )
    expect(getItems(markup)[0]).toContain('data-disabled=""')
  })

  it("keeps the separator's slot but draws nothing between steps", () => {
    const markup = render(
      <Stepper value={1}>
        <StepperItem step={1}>
          <StepperSeparator />
        </StepperItem>
      </Stepper>
    )
    expect(markup).toMatch(/data-slot="stepper-separator"[^>]*aria-hidden/)
  })
})

describe("StepperTrigger", () => {
  it("is a button naming the current step", () => {
    const markup = render(
      <Stepper value={2} onValueChange={() => undefined}>
        <StepperItem step={1}>
          <StepperTrigger>
            <StepperIndicator />
            <StepperContent>
              <StepperTitle>Cart</StepperTitle>
            </StepperContent>
          </StepperTrigger>
        </StepperItem>
        <StepperItem step={2}>
          <StepperTrigger>Shipping</StepperTrigger>
        </StepperItem>
      </Stepper>
    )
    const buttons = markup.match(/<button[^>]*>/g) ?? []
    expect(buttons).toHaveLength(2)
    expect(buttons[0]).toContain('type="button"')
    expect(buttons[0]).toContain('data-slot="stepper-trigger"')
    expect(buttons[0]).not.toContain("aria-current")
    expect(buttons[1]).toContain('aria-current="step"')
  })

  it("is disabled with its step", () => {
    const markup = render(
      <Stepper value={1} onValueChange={() => undefined}>
        <StepperItem step={3} disabled>
          <StepperTrigger>Review</StepperTrigger>
        </StepperItem>
      </Stepper>
    )
    expect(markup).toMatch(/<button[^>]*disabled=""/)
  })
})
