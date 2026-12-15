import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { expect, it, vi } from "vitest"

import { TimeInput } from "@/registry/bases/base/ui/time-input"

vi.mock("@/app/(create)/components/icon-placeholder", () => ({
  IconPlaceholder: () => <svg />,
}))

it("exposes the time wheel as a dialog controlled by the editable combobox", () => {
  const html = renderToStaticMarkup(<TimeInput aria-label="Start time" />)
  const field = html.match(/<input[^>]*aria-haspopup="dialog"[^>]*>/)?.[0]
  expect(field).toContain('role="combobox"')
  expect(field).toContain('aria-expanded="false"')
})

it("marks the root disabled so the clock stops inviting a click", () => {
  const html = renderToStaticMarkup(
    <TimeInput aria-label="Start time" disabled />
  )
  expect(html).toMatch(/data-slot="time-input"[^>]*data-disabled=""/)
  expect(renderToStaticMarkup(<TimeInput aria-label="End" />)).not.toContain(
    "data-disabled"
  )
})
