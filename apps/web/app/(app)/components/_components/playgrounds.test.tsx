import fs from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

import { getDefaultValues, type PlaygroundValues } from "../_lib/playground"
import {
  getPlaygroundCode,
  OPTION_EXCEPTIONS,
  PLAYGROUNDS,
} from "./playgrounds"

const WEB = path.resolve(__dirname, "../../../..")
const UI = path.join(WEB, "styles/base-fabricator/ui")
const PACKAGE_EXPORTS = Object.keys(
  JSON.parse(
    fs.readFileSync(path.join(WEB, "../../packages/react/package.json"), "utf8")
  ).exports as Record<string, unknown>
)

/**
 * The values a prop takes in a component's source: its cva variant keys, or
 * the string union it's typed with. Undefined when the source names neither.
 */
function getSourceOptions(source: string, prop: string) {
  // Only a key of a cva `variants` block, not any object that shares the
  // prop's name (a render state's `state: { … }`).
  const variants = [
    ...source.matchAll(/\n( +)variants: \{\n([\s\S]*?)\n\1\},/g),
  ]
    .map(
      ([, indent, block]) =>
        new RegExp(
          `(?:^|\\n)${indent}  ${prop}: \\{\\n([\\s\\S]*?)\\n${indent}  \\},`
        ).exec(block)?.[1]
    )
    .find(Boolean)
  if (variants) {
    return [...variants.matchAll(/^\s+"?([\w-]+)"?:(?:\s|$)/gm)].map(
      ([, key]) => key
    )
  }
  const union = new RegExp(`\\b${prop}\\?: ((?:"[^"]+"(?: \\| )?)+)`).exec(
    source
  )?.[1]
  return union?.match(/"[^"]+"/g)?.map((option) => option.slice(1, -1))
}

/** Each control at every option, one change at a time. */
function getValueSets(slug: string): PlaygroundValues[] {
  const playground = PLAYGROUNDS[slug]
  if (!playground) return []
  const defaults = getDefaultValues(playground.controls)
  return [
    defaults,
    ...playground.controls.flatMap((control) => {
      switch (control.type) {
        case "select":
          return control.options.map((option) => ({
            ...defaults,
            [control.name]: option,
          }))
        case "boolean":
          return [{ ...defaults, [control.name]: !control.defaultValue }]
        case "number":
          return [
            { ...defaults, [control.name]: control.min },
            { ...defaults, [control.name]: control.max },
          ]
        case "text":
          return [{ ...defaults, [control.name]: "Changed" }]
      }
    }),
  ]
}

describe.each(Object.keys(PLAYGROUNDS))("the %s playground", (slug) => {
  it("writes code for every value, importing what the package exports", () => {
    for (const values of getValueSets(slug)) {
      const playground = PLAYGROUNDS[slug]
      if (!playground) throw new Error(`No playground for ${slug}`)
      const { file, jsx } = getPlaygroundCode(
        slug,
        playground,
        values,
        "package"
      )
      expect(jsx).not.toBe("")
      const modules = [
        ...file.matchAll(/from "@fabricator-ui\/react\/([^"]+)"/g),
      ]
      for (const [, subpath] of modules) {
        expect(PACKAGE_EXPORTS).toContain(`./${subpath}`)
      }
    }
  })

  it("offers every value of each prop its component takes", () => {
    const playground = PLAYGROUNDS[slug]
    const file = path.join(UI, `${slug}.tsx`)
    if (!playground || !fs.existsSync(file)) return
    const source = fs.readFileSync(file, "utf8")
    const exceptions = OPTION_EXCEPTIONS[slug] ?? {}
    for (const control of playground.controls) {
      if (control.type !== "select") continue
      const options = getSourceOptions(source, control.name)
      if (!options) continue
      const skipped = exceptions[control.name] ?? []
      expect(
        [
          ...control.options.filter((option) => !skipped.includes(option)),
        ].sort(),
        `${slug} ${control.name}`
      ).toEqual(options.filter((option) => !skipped.includes(option)).sort())
    }
  })

  // A value at its default is left out of the example, so a switch that starts
  // on has to be the component's own default, or always written.
  it("shows what a switch that starts on turns on", () => {
    const playground = PLAYGROUNDS[slug]
    const file = path.join(UI, `${slug}.tsx`)
    if (!playground || !fs.existsSync(file)) return
    const source = fs.readFileSync(file, "utf8")
    for (const control of playground.controls) {
      if (control.type !== "boolean" || !control.defaultValue) continue
      if (control.isAlwaysWritten) continue
      if (!source.includes(`${control.name}?: boolean`)) continue
      expect(source, `${slug} ${control.name}`).toContain(
        `${control.name} = true`
      )
    }
  })
})

describe("playground code", () => {
  it("leaves default props out", () => {
    const tabs = PLAYGROUNDS.tabs
    if (!tabs) throw new Error("No tabs playground")
    expect(
      getPlaygroundCode(
        "tabs",
        tabs,
        getDefaultValues(tabs.controls),
        "package"
      ).jsx
    ).toBe(
      [
        '<Tabs defaultValue="overview">',
        "  <TabsList>",
        '    <TabsTrigger value="overview">Overview</TabsTrigger>',
        '    <TabsTrigger value="analytics">Analytics</TabsTrigger>',
        '    <TabsTrigger value="reports">Reports</TabsTrigger>',
        "  </TabsList>",
        "</Tabs>",
      ].join("\n")
    )
  })

  it("writes a whole file for either distribution", () => {
    const tabs = PLAYGROUNDS.tabs
    if (!tabs) throw new Error("No tabs playground")
    const values = { ...getDefaultValues(tabs.controls), variant: "subtle" }
    expect(getPlaygroundCode("tabs", tabs, values, "source").file).toContain(
      'import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"\n\nexport function TabsExample() {'
    )
    expect(getPlaygroundCode("tabs", tabs, values, "package").file).toContain(
      '<TabsList variant="subtle">'
    )
  })
})
