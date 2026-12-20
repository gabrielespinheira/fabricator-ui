import { describe, expect, it } from "vitest"

import {
  getComponentImport,
  getExampleJsx,
  getInstallCommand,
  toDistribution,
} from "./example-code"

const EXAMPLE = `"use client"

import { cn } from "@/lib/utils"
import { useIsMobile } from "@/hooks/use-mobile"
import {
  Tabs,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs"
import { PlusIcon } from "@fabricator-ui/icons"

function Helper() {
  return <span />
}

export function TabsDemo() {
  const isMobile = useIsMobile()

  return (
    <Tabs defaultValue="a" className={cn(isMobile && "w-full")}>
      <TabsList>
        <TabsTrigger value="a">A</TabsTrigger>
      </TabsList>
    </Tabs>
  )
}
`

describe("toDistribution", () => {
  it("imports components, hooks and helpers from the package", () => {
    const code = toDistribution(EXAMPLE, "package")
    expect(code).toContain('from "@fabricator-ui/react/lib/utils"')
    expect(code).toContain('from "@fabricator-ui/react/hooks/use-mobile"')
    expect(code).toContain('} from "@fabricator-ui/react/tabs"')
    expect(code).toContain('from "@fabricator-ui/icons"')
  })

  it("keeps copy-in code as the CLI writes it", () => {
    expect(toDistribution(EXAMPLE, "source")).toBe(EXAMPLE)
  })
})

describe("getExampleJsx", () => {
  it("takes the exported function's JSX out, dedented", () => {
    expect(getExampleJsx(EXAMPLE)).toBe(
      [
        '<Tabs defaultValue="a" className={cn(isMobile && "w-full")}>',
        "  <TabsList>",
        '    <TabsTrigger value="a">A</TabsTrigger>',
        "  </TabsList>",
        "</Tabs>",
      ].join("\n")
    )
  })

  it("reads a one-line return and a default export", () => {
    expect(
      getExampleJsx("export default function Demo() {\n  return <Badge />\n}\n")
    ).toBe("<Badge />")
  })

  it("is undefined when the function returns nothing to paste", () => {
    expect(getExampleJsx("export function Demo() {\n  run()\n}\n")).toBe(
      undefined
    )
    expect(getExampleJsx("const a = 1\n")).toBe(undefined)
  })
})

describe("getComponentImport", () => {
  it("joins the component's import onto one line", () => {
    expect(getComponentImport(toDistribution(EXAMPLE, "package"), "tabs")).toBe(
      'import { Tabs, TabsList, TabsTrigger } from "@fabricator-ui/react/tabs"'
    )
  })

  it("falls back to the first component import", () => {
    expect(getComponentImport(EXAMPLE, "tabs-demo")).toBe(
      'import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"'
    )
  })
})

describe("getInstallCommand", () => {
  it("installs the package, or copies the component in", () => {
    expect(getInstallCommand("bun", "package", "tabs")).toBe(
      "bun add @fabricator-ui/react"
    )
    expect(getInstallCommand("npm", "source", "tabs")).toBe(
      "npx fabricator-ui@latest add tabs"
    )
  })
})
