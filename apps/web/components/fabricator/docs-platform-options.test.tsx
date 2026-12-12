import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { expect, it } from "vitest"

import { DocsPlatformOptionsFallback } from "./docs-platform-options"

it("serves both platform panels and a named tab list before the URL resolves", () => {
  const html = renderToStaticMarkup(
    <DocsPlatformOptionsFallback
      platforms={["react", "react-native"]}
      reactContent={<p>Web instructions</p>}
      nativeContent={<p>Native instructions</p>}
    />
  )
  expect(html).toContain('role="tablist"')
  expect(html).toContain('aria-label="Platform"')
  expect(html.match(/role="tab"/g)).toHaveLength(2)
  expect(html.match(/role="tabpanel"/g)).toHaveLength(2)
  expect(html).toContain("Web instructions")
  expect(html).toContain("Native instructions")
})

it("disables the unavailable platform and shows the only panel", () => {
  const html = renderToStaticMarkup(
    <DocsPlatformOptionsFallback
      platforms={["react-native"]}
      nativeContent={<p>Native instructions</p>}
    />
  )
  expect(html).toMatch(
    /<button[^>]*disabled[^>]*>[^<]*<span[^>]*>React<\/span>/
  )
  expect(html.match(/role="tabpanel"/g)).toHaveLength(1)
  expect(html).toContain("Native instructions")
  expect(html).toContain("Not on React yet.")
})
