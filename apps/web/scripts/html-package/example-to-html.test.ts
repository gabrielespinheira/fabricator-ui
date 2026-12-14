import { describe, expect, it } from "vitest"

import {
  convertExample,
  normalizeJsxText,
  type ImportResolver,
} from "./example-to-html"

const resolve: ImportResolver = (specifier, name) => {
  if (specifier === "lucide-react" && name.endsWith("Icon"))
    return { kind: "icon", name: name.slice(0, -4).toLowerCase() }
  if (!specifier.startsWith("@/styles/")) return undefined
  return {
    kind: "component",
    tag: `fab-${name.replace(/([a-z])([A-Z])/g, "$1-$2").toLowerCase()}`,
  }
}

function convert(source: string) {
  return convertExample(source, "example.tsx", resolve)
}

describe("convertExample", () => {
  it("converts a dialog with render props, fragments of text and host elements", () => {
    const result = convert(`
import { Button } from "@/styles/base-fabricator/ui/button"
import { Dialog, DialogTrigger, DialogContent } from "@/styles/base-fabricator/ui/dialog"
import { Input } from "@/styles/base-fabricator/ui/input"

export function DialogDemo() {
  return (
    <Dialog>
      <form>
        <DialogTrigger render={<Button variant="outline" />}>
          Open Dialog
        </DialogTrigger>
        <DialogContent className="sm:max-w-sm">
          <label htmlFor="name-1">Name</label>
          <Input id="name-1" defaultValue="Pedro Duarte" disabled />
          you&apos;re done
        </DialogContent>
      </form>
    </Dialog>
  )
}
`)
    expect(result).toMatchObject({ ok: true })
    if (!result.ok) return
    expect(result.html).toBe(`<fab-dialog>
  <form>
    <fab-dialog-trigger>
      <fab-button slot="render" variant="outline"></fab-button>
      Open Dialog
    </fab-dialog-trigger>
    <fab-dialog-content class="sm:max-w-sm">
      <label for="name-1">Name</label>
      <fab-input id="name-1" default-value="Pedro Duarte" disabled></fab-input>
      you're done
    </fab-dialog-content>
  </form>
</fab-dialog>
`)
    expect([...result.tags].sort()).toEqual([
      "fab-button",
      "fab-dialog",
      "fab-dialog-content",
      "fab-dialog-trigger",
      "fab-input",
    ])
    expect(result.tagsWithChildren.has("fab-input")).toBe(false)
    expect(result.tagsWithChildren.has("fab-dialog-trigger")).toBe(true)
  })

  it("unrolls .map over literal data and writes JSON props", () => {
    const result = convert(`
import { Badge } from "@/styles/base-fabricator/ui/badge"
import { BarChart } from "@/styles/base-fabricator/ui/bar-chart"
import { StarIcon } from "lucide-react"

const items = [
  { id: 1, label: "One", tone: "secondary" },
  { id: 2, label: "Two", tone: "outline" },
] as const

export function Demo() {
  const data = [{ month: "Jan", visitors: 186 }]
  return (
    <div style={{ maxWidth: 320, opacity: 0.5 }}>
      {items.map((item) => (
        <Badge key={item.id} variant={item.tone}>
          <StarIcon className="size-3" /> {item.label}
        </Badge>
      ))}
      <BarChart data={data} height={240} animated={false} />
    </div>
  )
}
`)
    expect(result.ok && result.html)
      .toBe(`<div style="max-width: 320px; opacity: 0.5">
  <fab-badge variant="secondary">
    <fab-icon name="star" class="size-3"></fab-icon>
    One
  </fab-badge>
  <fab-badge variant="outline">
    <fab-icon name="star" class="size-3"></fab-icon>
    Two
  </fab-badge>
  <fab-bar-chart data='[{"month":"Jan","visitors":186}]' height="240" animated="false"></fab-bar-chart>
</div>
`)
  })

  it.each([
    [
      "state",
      `import { useState } from "react"
export function Demo() { const [open] = useState(false); return <div /> }`,
      "uses state, hooks or logic",
    ],
    [
      "handlers",
      `import { Button } from "@/styles/base-fabricator/ui/button"
export function Demo() { return <Button onClick={() => {}}>Go</Button> }`,
      "has an event handler",
    ],
    [
      "site components",
      `import { Thing } from "@/components/thing"
export function Demo() { return <Thing /> }`,
      "uses <Thing>, which isn't a registry component",
    ],
    [
      "conditionals",
      `const isOpen = true
export function Demo() { return <div>{isOpen && <span />}</div> }`,
      "computes a value (BinaryExpression)",
    ],
  ])("refuses %s", (_, source, reason) => {
    expect(convert(source)).toEqual({ ok: false, reason })
  })
})

describe("normalizeJsxText", () => {
  it("follows JSX whitespace", () => {
    expect(normalizeJsxText("\n   Open\n   Dialog\n  ")).toBe("Open Dialog")
    expect(normalizeJsxText(" inline ")).toBe(" inline ")
  })
})
