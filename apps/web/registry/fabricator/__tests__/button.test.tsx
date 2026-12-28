import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { Button } from "@/registry/bases/base/ui/button"

const render = (element: React.ReactElement) => renderToStaticMarkup(element)
const getTag = (markup: string) => markup.match(/<button[^>]*>/)?.[0] ?? ""

describe("Button loading", () => {
  it("keeps the label in the button and adds the spinner after it", () => {
    const idle = render(<Button>Save changes</Button>)
    const loading = render(<Button loading>Save changes</Button>)
    expect(idle).toMatch(/>Save changes<\/button>/)
    expect(loading).toMatch(/>Save changes<svg[^>]*data-slot="button-spinner"/)
  })

  it("says it is busy and stays focusable, so a keyboard keeps its place", () => {
    const tag = getTag(render(<Button loading>Save changes</Button>))
    expect(tag).toContain('aria-busy="true"')
    expect(tag).toContain('aria-disabled="true"')
    expect(tag).toContain('data-loading="true"')
    expect(tag).not.toMatch(/ disabled=""/)
  })

  it("is an ordinary button once loading is false", () => {
    expect(render(<Button loading={false}>Save changes</Button>)).toBe(
      render(<Button>Save changes</Button>)
    )
  })

  it("leaves a disabled button disabled", () => {
    const tag = getTag(render(<Button disabled>Save changes</Button>))
    expect(tag).toMatch(/ disabled=""/)
    expect(tag).not.toContain("aria-busy")
  })
})
