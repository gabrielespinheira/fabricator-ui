import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { expect, it } from "vitest"

import { ComponentPreviewTabs } from "./component-preview-tabs"

it("opens the preview panel and defers the code until selected", () => {
  const html = renderToStaticMarkup(
    <ComponentPreviewTabs component="Demo" source="Source" />
  )
  expect(html).toContain('role="tabpanel"')
  expect(html).toContain("Demo")
  expect(html).not.toContain("Source")
})

it("renders a standalone preview when code is hidden", () => {
  const html = renderToStaticMarkup(
    <ComponentPreviewTabs hideCode component="Demo" source="Source" />
  )
  expect(html).toContain("Demo")
  expect(html).not.toContain('role="tab')
})
