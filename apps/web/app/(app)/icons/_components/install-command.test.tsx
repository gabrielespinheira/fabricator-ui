import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { expect, it } from "vitest"

import { InstallCommand } from "./install-command"

it("offers the four install commands as tabs with bun initially selected", () => {
  const html = renderToStaticMarkup(
    <InstallCommand packages={["@fabricator-ui/icons"]} />
  )
  expect(html).toContain('role="tablist"')
  expect(html).toContain('aria-label="Package manager"')
  expect(html.match(/role="tab"/g)).toHaveLength(4)
  expect(html).toContain('role="tabpanel"')
  expect(html).toContain("bun add @fabricator-ui/icons")
})
