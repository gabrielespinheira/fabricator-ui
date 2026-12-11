import { describe, expect, it } from "vitest"

import { isWideDocsPage } from "@/lib/docs-wide-pages"

describe("isWideDocsPage", () => {
  it("is true for a wide component's page", () => {
    expect(isWideDocsPage("/docs/components/event-calendar")).toBe(true)
    expect(isWideDocsPage("/docs/components/kanban")).toBe(true)
  })

  it("is false for other pages", () => {
    expect(isWideDocsPage("/docs/components/calendar")).toBe(false)
    expect(isWideDocsPage("/docs/components/event-calendar/extra")).toBe(false)
    expect(isWideDocsPage("/docs")).toBe(false)
  })
})
