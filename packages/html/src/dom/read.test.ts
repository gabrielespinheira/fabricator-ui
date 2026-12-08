import { describe, expect, it } from "vitest"

import type { SourceNode } from "../convert/node-to-element"
import { hasComponentId } from "./read"

const element = (
  tag: string,
  attributes: [string, string][] = [],
  children: SourceNode[] = []
): SourceNode => ({ type: "element", tag, attributes, children })

describe("hasComponentId", () => {
  it("finds an id on a component anywhere in the subtree", () => {
    expect(
      hasComponentId(
        element(
          "fab-field",
          [],
          [element("div", [], [element("fab-checkbox", [["id", "terms"]])])]
        )
      )
    ).toBe(true)
  })

  it("ignores ids on plain HTML", () => {
    expect(
      hasComponentId(element("fab-card", [], [element("div", [["id", "x"]])]))
    ).toBe(false)
  })
})
