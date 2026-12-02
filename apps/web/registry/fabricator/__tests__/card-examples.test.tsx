import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"

vi.mock("@/app/(create)/components/icon-placeholder", () => ({
  IconPlaceholder: () => <svg data-icon-placeholder="" />,
}))

// The docs prerender every card example; React Aria collections throw on the
// server when a Table is built with the HTML table's structure. Loaded eagerly
// so the imports don't count against each render's timeout.
const EXAMPLES = "../../../examples/"
const examples = import.meta.glob<Record<string, React.ComponentType>>(
  "../../../examples/{base,radix,aria}/card-*.tsx",
  { eager: true }
)

describe("card examples", () => {
  it.each(
    Object.entries(examples).map(([path, module]) => [
      path.replace(EXAMPLES, ""),
      module,
    ])
  )("%s renders on the server", (path, module) => {
    const [Example] = Object.values(module)
    if (!Example) throw new Error(`${path} exports no component`)
    expect(() => renderToStaticMarkup(<Example />)).not.toThrow()
  })
})
