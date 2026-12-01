import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"

vi.mock("@/app/(create)/components/icon-placeholder", () => ({
  IconPlaceholder: () => <svg data-icon-placeholder="" />,
}))

// The docs prerender every card example; React Aria collections throw on the
// server when a Table is built with the HTML table's structure.
const EXAMPLES = "../../../examples/"
const examples = import.meta.glob<Record<string, React.ComponentType>>(
  "../../../examples/{base,radix,aria}/card-*.tsx"
)

describe("card examples", () => {
  it.each(Object.keys(examples).map((path) => [path.replace(EXAMPLES, "")]))(
    "%s renders on the server",
    async (path) => {
      const load = examples[`${EXAMPLES}${path}`]
      if (!load) throw new Error(`Missing example ${path}`)
      const [Example] = Object.values(await load())
      if (!Example) throw new Error(`${path} exports no component`)
      expect(() => renderToStaticMarkup(<Example />)).not.toThrow()
    }
  )
})
