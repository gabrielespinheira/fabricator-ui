import { describe, expect, it } from "vitest"

import { BLOCK_SCREENS, getPageBlock, PENDING_BLOCKS } from "./block-screens"
import { DEMO_BLOCKS } from "./catalog"

const names = DEMO_BLOCKS.map(({ name }) => name)

describe("block screens", () => {
  it("runs every gallery block, or lists it as pending, never both", () => {
    for (const name of names) {
      const isRun = Object.hasOwn(BLOCK_SCREENS, name)
      const isPending = PENDING_BLOCKS.includes(name)
      expect({ name, covered: isRun !== isPending }).toEqual({
        name,
        covered: true,
      })
    }
  })

  it("has no screen or pending entry for a block the gallery doesn't list", () => {
    const extra = [...Object.keys(BLOCK_SCREENS), ...PENDING_BLOCKS].filter(
      (name) => !names.includes(name)
    )
    expect(extra).toEqual([])
  })

  it("opens the sample app's pages that are blocks, and only screens it has", () => {
    for (const href of ["/settings", "/settings/members", "/settings/billing"])
      expect(BLOCK_SCREENS).toHaveProperty(getPageBlock(href) ?? "")
    expect(getPageBlock("/projects")).toBeUndefined()
  })
})
