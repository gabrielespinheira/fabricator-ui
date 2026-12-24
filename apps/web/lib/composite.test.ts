import { existsSync, readFileSync } from "node:fs"
import ts from "@typescript/typescript6"
import { describe, expect, it } from "vitest"

import {
  compositePackage,
  compositeRoot,
  compositeSections,
  getCompositePath,
  getCompositeSource,
  getDrawerSource,
  resolveLesson,
} from "./composite"
import { drawerSteps, lessons } from "./composite-lessons"
describe("Composite", () => {
  it("selects only a valid lesson within each category", () => {
    expect(resolveLesson(compositeSections[1], "sort")).toBe("sort")
    expect(resolveLesson(compositeSections[1], "button")).toBe("float")
  })
  it("copies the selected controls with consumer imports", () => {
    const source =
      'import { Surface } from "@/styles/base-fabricator/lib/composite"\nexport function Card({ level = 2 }: { level?: number } = {}) {\n  return <Surface level={level} />\n}'
    const result = getCompositeSource(source, { level: 5 })
    expect(result).toContain('from "@fab-js/react/composite"')
    expect(result).toContain("level = 5")
  })
  it("lists every reference once and gives only Examples a section page", () => {
    const pages = new Set()
    for (const section of compositeSections) {
      const meta = JSON.parse(
        readFileSync(
          "content/docs/composite/" + section.id + "/meta.json",
          "utf8"
        )
      )
      const hasIndex = section.id === "examples"
      expect(existsSync(`content/docs/composite/${section.id}/index.mdx`)).toBe(
        hasIndex
      )
      expect(meta.pages).toEqual(
        hasIndex ? ["index", ...section.items] : section.items
      )
      for (const id of section.items) {
        const url = getCompositePath(id)
        expect(url).toBe("/composite/docs/" + section.id + "/" + id)
        expect(
          readFileSync(
            "content/docs/composite/" + section.id + "/" + id + ".mdx",
            "utf8"
          )
        ).toContain("<CompositeLesson")
        pages.add(url)
      }
    }
    expect(pages.size).toBe(25)
  })
})

describe("Composite source", () => {
  it("only updates the demo parameters and the imports", () => {
    const source = `import { StarIcon } from "@fabricator-ui/icons"
import { Surface } from "@/styles/base-fabricator/lib/composite"
export function Demo({ level = 1 }: { level?: number } = {}) {
  const caption = "level = 1 "
  return <Surface level={level}>{caption}</Surface>
}`
    const code = getCompositeSource(source, { level: 4 })
    expect(code).toContain('from "@fab-js/icons"')
    expect(code).toContain(`from "${compositePackage}"`)
    expect(code).toContain("level = 4")
    expect(code).toContain('caption = "level = 1 "')
  })

  it.each([...compositeSections[0].items, ...compositeSections[1].items])(
    "teaches %s with a playground, a short usage snippet and another working example",
    (id) => {
      const doc = readFileSync(
        "content/docs/composite" +
          getCompositePath(id).slice(compositeRoot.length) +
          ".mdx",
        "utf8"
      )
      expect(doc).toContain(`<CompositeLesson id="${id}" />`)
      expect(doc).toContain(`<CompositeLesson id="${id}" example />`)
      expect(doc).toContain("```tsx")
      const source = readFileSync(
        `examples/base/composite-${id}-example.tsx`,
        "utf8"
      )
      const code = getCompositeSource(source, {})
      expect(code).toContain(`from "${compositePackage}"`)
      expect(code).not.toContain("@/styles/")
      expect(code).toContain("export function")
    }
  )

  it("copies one drawer stage without later Traits", () => {
    const file = readFileSync("examples/base/composite-drawer.tsx", "utf8")
    drawerSteps.forEach(({ title }, index) => {
      const source = getDrawerSource(file, title)
      expect(source.match(/export function/g)).toHaveLength(1)
      expect(source.includes("useTerms")).toBe(index > 0)
      for (const [offset, trait] of [
        "Float",
        "Fade",
        "Resize",
        "Motion",
      ].entries()) {
        expect(source.includes("<" + trait)).toBe(index >= offset + 2)
      }
    })
  })
  it("binds every lesson control to a typed default in its actual source", () => {
    for (const group of compositeSections) {
      for (const id of group.items) {
        const file = readFileSync(
          "examples/base/composite-" + id + ".tsx",
          "utf8"
        )
        const code = id === "drawer" ? getDrawerSource(file) : file
        for (const [key, options] of Object.entries(lessons[id].controls)) {
          expect(code, id).toContain(key + " = " + JSON.stringify(options[0]))
          for (const value of options) {
            expect(getCompositeSource(code, { [key]: value }), id).toContain(
              key + " = " + JSON.stringify(value)
            )
          }
        }
      }
    }
  })
  it("keeps Group and all eight studies inside the public Composite API", () => {
    const names = new Set(
      compositeSections
        .slice(0, 2)
        .flatMap((section) => [...section.items])
        .map((slug) =>
          slug
            .split("-")
            .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
            .join("")
        )
    )
    const seen = new Set<string>()
    for (const id of ["group", ...compositeSections[2].items]) {
      const path = "examples/base/composite-" + id + ".tsx"
      const source = ts.createSourceFile(
        path,
        readFileSync(path, "utf8"),
        ts.ScriptTarget.Latest
      )
      const allowed = new Set<string>()
      for (const statement of source.statements) {
        if (ts.isFunctionDeclaration(statement)) continue
        if (
          ts.isExpressionStatement(statement) &&
          statement.expression.getText(source) === '"use client"'
        )
          continue
        if (
          !ts.isImportDeclaration(statement) ||
          !ts.isStringLiteral(statement.moduleSpecifier)
        )
          throw new Error("Unexpected declaration in " + path)
        const specifier = statement.moduleSpecifier.text
        if (specifier === "react") continue
        expect([
          "@fabricator-ui/icons",
          "@/styles/base-fabricator/lib/composite",
        ]).toContain(specifier)
        const bindings = statement.importClause?.namedBindings
        if (
          !bindings ||
          !ts.isNamedImports(bindings) ||
          statement.importClause?.name
        )
          throw new Error("Use named imports in " + path)
        for (const item of bindings.elements) {
          const name = item.name.text
          expect(item.propertyName).toBeUndefined()
          if (specifier === "@fabricator-ui/icons") {
            expect(name).toMatch(/Icon$/)
            continue
          }
          expect(names.has(name), name).toBe(true)
          allowed.add(name)
        }
      }
      function visit(node: ts.Node) {
        if (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) {
          const name = node.tagName.getText(source)
          expect(allowed.has(name), name).toBe(true)
          seen.add(name)
        }
        if (ts.isCallExpression(node))
          expect(["import", "require", "React.createElement"]).not.toContain(
            node.expression.getText(source)
          )
        ts.forEachChild(node, visit)
      }
      visit(source)
    }
    expect(seen).toEqual(names)
  })
})

it("copies multiple selected effects", () => {
  const code = getCompositeSource(
    'export function Demo({ effect = "rise" } = {}) {}',
    { effect: ["rise", "blur"] }
  )
  expect(code).toContain('effect = ["rise","blur"]')
})

it("shows automatic strokes and squircle corners before the first edit", () => {
  expect(lessons.icon.controls.strokeWidth[0]).toBe("auto")
  for (const id of ["surface", "search-input", "avatar"] as const) {
    expect(lessons[id].controls.shape[0]).toBe("squircle")
  }
})
