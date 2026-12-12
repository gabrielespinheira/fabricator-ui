import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

import { adaptShowcase, getNativeShowcase } from "./native-showcase"

describe("native docs showcase", () => {
  it.each([
    ["badge", "badge-demo"],
    ["card", "card-overview"],
    ["input", "input-types"],
    ["dialog", "dialog-demo"],
  ])("uses the first React preview for %s", (slug, demo) => {
    const source = readFileSync(`content/docs/components/${slug}.mdx`, "utf8")
    expect(getNativeShowcase(source)?.name).toBe(demo)
  })
  it("keeps the explorer for native-only components", () => {
    expect(
      getNativeShowcase(
        readFileSync("content/docs/components/density.mdx", "utf8")
      )
    ).toBeUndefined()
  })
})

it("uses native press events without changing HTML controls", () => {
  const result = adaptShowcase(
    "export function Sample(){return <><Button onClick={save}/><button onClick={reset}/></>}"
  )
  expect(result).toContain("<Button onPress={save}")
  expect(result).toContain("<button onClick={reset}")
})

it("uses a pressable for a native navigation slot", () => {
  const result = adaptShowcase(
    "export function Sample(){return <AppNav renderLink={item=><a href={item.href} onClick={select}/>}/>}"
  )
  expect(result).toContain("<Pressable onPress={select}")
})

it("preserves the layout specified by the web page", () => {
  expect(
    getNativeShowcase(
      '<ComponentPreview name="card-overview" previewClassName="h-[26rem]" />'
    )
  ).toEqual({ name: "card-overview", className: "h-[26rem]" })
})

it("labels native controls from the matching visible label", () => {
  const result = adaptShowcase(
    '<><Switch id="airplane"/><Label htmlFor="airplane">Airplane Mode</Label></>'
  )
  expect(result).toContain('accessibilityLabel="Airplane Mode"')
})

it("mounts a native toast host and wires the Undo action", () => {
  const result = adaptShowcase(
    readFileSync("examples/base/toast-demo.tsx", "utf8")
  )
  expect(result).toContain("<Toaster")
  expect(result).toContain("onPress()")
})
