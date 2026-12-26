import { readFileSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

import { applyDataVariants, resolveDataVariants } from "./data-variants"

// The web app's folder, so the test runs from any working directory.
const WEB = path.resolve(import.meta.dirname, "../../..")

describe("applyDataVariants", () => {
  it("keeps the class of a variant whose attribute matches", () => {
    expect(
      applyDataVariants(
        "text-foreground data-[selected-single=true]:text-primary-foreground",
        { "data-selected-single": true }
      )
    ).toBe("text-foreground text-primary-foreground")
  })

  it("drops a variant whose attribute differs or is absent", () => {
    expect(
      applyDataVariants(
        "text-foreground data-[outside=true]:text-muted-foreground data-[state=open]:font-medium",
        { "data-state": "closed" }
      )
    ).toBe("text-foreground")
  })

  it("matches a false attribute, as the stylesheet does", () => {
    expect(
      applyDataVariants("data-[outside=false]:text-foreground", {
        "data-outside": false,
      })
    ).toBe("text-foreground")
  })

  it("keeps the other variants stacked on a data variant", () => {
    expect(
      applyDataVariants("dark:data-[active=true]:text-foreground", {
        "data-active": true,
      })
    ).toBe("dark:text-foreground")
  })

  it("needs every data variant in a stack to match", () => {
    expect(
      applyDataVariants("data-[a=true]:data-[b=true]:text-foreground", {
        "data-a": true,
        "data-b": false,
      })
    ).toBe("")
  })

  it("leaves classes without a data variant alone", () => {
    expect(
      applyDataVariants("active:text-foreground dark:bg-card", {
        "data-active": true,
      })
    ).toBe("active:text-foreground dark:bg-card")
  })
})

describe("resolveDataVariants", () => {
  it("leaves a class alone when there are no data attributes", () => {
    const className = "text-muted-foreground data-[status=error]:text-error"
    expect(resolveDataVariants(className, { children: null })).toBe(className)
  })

  it("applies the variants for the data attributes it is given", () => {
    expect(
      resolveDataVariants(
        "text-muted-foreground data-[status=error]:text-destructive",
        { "data-status": "error", children: null }
      )
    ).toBe("text-muted-foreground text-destructive")
  })
})

// A wrapper that only passes text classes down (TextStyle) has no element to
// match `data-[…]:` against, so it resolves them from its own data props.
describe("the agent status icon's colour", () => {
  const css = readFileSync(
    path.join(WEB, "registry/styles/native/agent-status.css"),
    "utf8"
  )
  const placeholder = css.match(
    /\.cn-agent-status-icon-text\s*\{\s*@apply ([^;]*);/
  )?.[1]

  it.each([
    ["pending", "text-muted-foreground"],
    ["running", "text-muted-foreground"],
    ["success", "text-success-mark"],
    ["warning", "text-warning-mark"],
    ["error", "text-destructive-mark"],
    ["cancelled", "text-muted-foreground"],
    ["skipped", "text-muted-foreground"],
  ])("is %s's colour", (status, colour) => {
    const resolved = resolveDataVariants(placeholder ?? "", {
      "data-status": status,
    })
    const colours = resolved.split(" ").filter((token) => /^text-/.test(token))
    expect(colours.at(-1)).toBe(colour)
  })
})
