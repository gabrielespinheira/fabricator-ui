import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import * as BaseTabs from "@/registry/bases/base/ui/tabs"

const BASES = [["base", BaseTabs]] as const

type TabsModule = (typeof BASES)[number][1]

function renderTabs(
  { Tabs, TabsList, TabsTrigger }: TabsModule,
  variant: "default" | "subtle" | "line"
) {
  return renderToStaticMarkup(
    <Tabs defaultValue="home">
      <TabsList variant={variant}>
        <TabsTrigger value="home">
          <svg data-icon="home" />
          Home
        </TabsTrigger>
        <TabsTrigger value="files">
          <svg data-icon="files" />
          Files {2}
        </TabsTrigger>
      </TabsList>
    </Tabs>
  )
}

function getLabels(html: string) {
  return Array.from(
    html.matchAll(/<span data-slot="tabs-trigger-label"[^>]*>([^<]*)<\/span>/g),
    (match) => match[1]
  )
}

describe.each(BASES)("%s tabs", (_, tabs) => {
  it("wraps each trigger's text in a label, after its icon", () => {
    const html = renderTabs(tabs, "subtle")
    expect(getLabels(html)).toEqual(["Home", "Files 2"])
    expect(html).toMatch(/data-icon="home"[^]*?tabs-trigger-label/)
  })

  it("marks the list subtle", () => {
    expect(renderTabs(tabs, "subtle")).toContain('data-variant="subtle"')
  })

  it("renders the retired line variant as the default", () => {
    const html = renderTabs(tabs, "line")
    expect(html).toContain('data-variant="default"')
    expect(html).not.toContain('data-variant="line"')
  })
})
