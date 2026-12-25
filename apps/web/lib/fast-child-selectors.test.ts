import postcss from "postcss"
import { describe, expect, it } from "vitest"

import {
  fastChildSelectors,
  unwrapChildSelector,
  unwrapChildSelectors,
} from "./fast-child-selectors.mjs"

describe("unwrapChildSelector", () => {
  it("unwraps the child and descendant variants Tailwind writes", () => {
    expect(unwrapChildSelector(":is(.\\*\\:shrink-0 > *)")).toBe(
      ".\\*\\:shrink-0 > *"
    )
    expect(unwrapChildSelector(":is(.\\*\\*\\:size-4 *)")).toBe(
      ".\\*\\*\\:size-4 *"
    )
    // Nested, as `@apply` leaves it, and minified.
    expect(unwrapChildSelector(":is(& > *)")).toBe("& > *")
    expect(unwrapChildSelector(":is(.a>*)")).toBe(".a>*")
  })

  it("keeps what follows on the same subject", () => {
    expect(unwrapChildSelector(':is(.a > *)[data-slot="x"]')).toBe(
      '.a > *[data-slot="x"]'
    )
    expect(unwrapChildSelector(":is(.a > *):not(:first-child)")).toBe(
      ".a > *:not(:first-child)"
    )
    expect(unwrapChildSelector(":is(.a > *)::before")).toBe(".a > *::before")
    expect(unwrapChildSelector(":is(.a > *):is(a)")).toBe(".a > *:is(a)")
    expect(unwrapChildSelector(":is(.a > *) .b")).toBe(".a > * .b")
  })

  it("leaves every other :is() alone", () => {
    for (const selector of [
      // More than one argument, or a subject other than `*`.
      ":is(.a > *, .b > *)",
      ":is(.a > .b)",
      // `\*` belongs to a class name.
      ":is(.a\\*)",
      // Not at the start: it would bind differently unwrapped.
      ".x :is(.a > *)",
      "&:is(.dark *)",
      // `:where()` has no specificity; unwrapping would add some.
      ":where(.a > *)",
    ])
      expect(unwrapChildSelector(selector)).toBe(selector)
  })

  it("unwraps each selector of a list", () => {
    expect(unwrapChildSelectors(":is(.a > *),.b,:is(.c *)")).toBe(
      ".a > *,.b,.c *"
    )
    expect(unwrapChildSelectors('.a[title=",:is(.b > *)"]')).toBe(
      '.a[title=",:is(.b > *)"]'
    )
  })
})

it("rewrites compiled rules in place", async () => {
  const css = `.a{color:red}:is(.b > *)[data-slot=x]{color:blue}@media (hover:hover){:is(.c > *):hover{color:green}}@keyframes k{from{opacity:0}}`
  const { css: output } = await postcss([fastChildSelectors()]).process(css, {
    from: undefined,
  })
  expect(output).toBe(
    `.a{color:red}.b > *[data-slot=x]{color:blue}@media (hover:hover){.c > *:hover{color:green}}@keyframes k{from{opacity:0}}`
  )
})
