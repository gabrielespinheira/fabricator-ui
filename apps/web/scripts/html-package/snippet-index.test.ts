import { describe, expect, it } from "vitest"

import { groupSnippetsByItem } from "./snippet-index"

describe("groupSnippetsByItem", () => {
  it("gives each example to the longest item name it starts with", () => {
    expect(
      groupSnippetsByItem(
        [
          "button-demo",
          "button-group-split",
          "button",
          "card-plan",
          "sidebar-07",
        ],
        ["button", "button-group", "card"]
      )
    ).toEqual({
      button: ["button", "button-demo"],
      "button-group": ["button-group-split"],
      card: ["card-plan"],
    })
  })
})
