import { describe, expect, it } from "vitest"

import {
  prepareRegistryFileForPublish,
  resolveMediaUrls,
} from "./registry-component-source"

describe("published registry component files", () => {
  it("removes line, block, JSDoc and JSX comments from copy-in source", () => {
    const file = {
      path: "ui/example.tsx",
      type: "registry:ui" as const,
      content: [
        '"use client"',
        "",
        "/** An implementation detail. */",
        "export function Example() {",
        "  // Explain the markup.",
        "  return (",
        '    <div title={/* An inline note. */ "https://example.com"}>',
        "      {/* Explain the child. */}",
        "      <span>{`/* displayed text */`}</span>",
        "    </div>",
        "  ) // End of markup.",
        "}",
        "",
      ].join("\n"),
    }

    expect(prepareRegistryFileForPublish(file)).toEqual({
      ...file,
      content: [
        '"use client"',
        "",
        "export function Example() {",
        "  return (",
        '    <div title={ "https://example.com"}>',
        "      <span>{`/* displayed text */`}</span>",
        "    </div>",
        "  )",
        "}",
        "",
      ].join("\n"),
    })
  })

  it("preserves regexes, JSX text and the line break in a return statement", () => {
    const file = {
      path: "components/example.tsx",
      type: "registry:component" as const,
      content: [
        "const pattern = /[/*]/",
        "const label = <span>one{/* Split the text. */}two // label</span>",
        "function read() { return/* A line break",
        "is meaningful here. */ label }",
      ].join("\n"),
    }

    expect(prepareRegistryFileForPublish(file).content).toBe(
      [
        "const pattern = /[/*]/",
        "const label = <span>one{}two // label</span>",
        "function read() { return",
        " label }",
      ].join("\n")
    )
  })

  it("keeps documentation in support modules", () => {
    const file = {
      path: "lib/example.ts",
      type: "registry:lib" as const,
      content: "// Shared support module.\nexport const value = 2\n",
    }

    expect(prepareRegistryFileForPublish(file)).toEqual(file)
  })
})

describe("published block pictures and pages", () => {
  it("points the website's own at the website, and nothing else", () => {
    const file = {
      path: "blocks/landing-03/lib/detour-data.ts",
      type: "registry:lib" as const,
      content:
        'const a = "/media/landing/cafe.webp"\nconst b = "/r/media/x"\nconst c = "/view/base-fabricator/mail-01"',
    }
    expect(resolveMediaUrls(file, "https://example.com").content).toBe(
      'const a = "https://example.com/media/landing/cafe.webp"\nconst b = "/r/media/x"\nconst c = "https://example.com/view/base-fabricator/mail-01"'
    )
  })
})
