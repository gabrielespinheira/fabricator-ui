import { describe, expect, it } from "vitest"

import {
  assembleNativeStyleMap,
  expandCvaPlaceholders,
  expandLeftoverPlaceholders,
  findPlaceholders,
  findUnstyledPlaceholders,
  getNativeSourcePath,
  getPublishedPath,
  rewriteSharedImports,
} from "./native-registry"

describe("getNativeSourcePath", () => {
  it("reads components from the native tree", () => {
    expect(getNativeSourcePath("ui/button.tsx")).toBe(
      "registry/native/ui/button.tsx"
    )
    expect(getNativeSourcePath("lib/motion.ts")).toBe(
      "registry/native/lib/motion.ts"
    )
  })

  it("reads tokens from the modules the website is generated from", () => {
    expect(getNativeSourcePath("lib/fabricator/density-scale.ts")).toBe(
      "registry/fabricator/density.ts"
    )
    expect(getNativeSourcePath("lib/fabricator/look.ts")).toBe(
      "registry/fabricator/look.ts"
    )
  })

  it("reads the models from the shared overlay", () => {
    expect(getNativeSourcePath("lib/app-shell-model.ts")).toBe(
      "registry/fabricator/shared/lib/app-shell-model.ts"
    )
    expect(getNativeSourcePath("lib/date-picker-model.ts")).toBe(
      "registry/fabricator/shared/lib/date-picker-model.ts"
    )
    expect(getNativeSourcePath("lib/event-calendar-model.ts")).toBe(
      "registry/fabricator/shared/lib/event-calendar-model.ts"
    )
  })

  it("reads the shared hooks from the shared overlay", () => {
    expect(getNativeSourcePath("hooks/use-event-calendar.ts")).toBe(
      "registry/fabricator/shared/hooks/use-event-calendar.ts"
    )
    expect(getNativeSourcePath("hooks/use-mobile.ts")).toBe(
      "registry/native/hooks/use-mobile.ts"
    )
  })
})

describe("rewriteSharedImports", () => {
  it("points shared imports at their installed copies", () => {
    expect(
      rewriteSharedImports(
        'import { DENSITIES } from "@/registry/fabricator/density"\nimport { x } from "@/registry/fabricator/shared/lib/app-shell-model"\nimport { y } from "@/registry/native/ui/text"'
      )
    ).toBe(
      'import { DENSITIES } from "@/registry/native/lib/fabricator/density-scale"\nimport { x } from "@/registry/native/lib/app-shell-model"\nimport { y } from "@/registry/native/ui/text"'
    )
  })

  it("points a shared module's relative imports at the installed copies", () => {
    expect(
      rewriteSharedImports(
        'import { a } from "./editor-model"\nimport type { b } from "./not-shared"'
      )
    ).toBe(
      'import { a } from "@/registry/native/lib/editor-model"\nimport type { b } from "./not-shared"'
    )
  })

  it("points shared hooks and their per-base imports at the installed copies", () => {
    expect(
      rewriteSharedImports(
        'import { a } from "@/registry/fabricator/shared/hooks/use-event-calendar"\nimport { b } from "@/registry/bases/__base__/lib/event-calendar-model"'
      )
    ).toBe(
      'import { a } from "@/registry/native/hooks/use-event-calendar"\nimport { b } from "@/registry/native/lib/event-calendar-model"'
    )
  })
})

describe("findPlaceholders", () => {
  it("finds what the style map didn't replace", () => {
    expect(
      findPlaceholders('cva("cn-button flex-row", { a: "cn-button-size-sm" })')
    ).toEqual(["cn-button", "cn-button-size-sm"])
  })

  it("ignores the cn function and words containing it", () => {
    expect(findPlaceholders('cn("flex", className) // scan-result')).toEqual([])
  })
})

describe("expandCvaPlaceholders", () => {
  const styleMap = {
    "cn-a": "text-muted-foreground font-mono",
    "cn-a-on": "text-foreground underline",
  }

  it("expands a placeholder in every cva that names it", () => {
    expect(
      expandCvaPlaceholders(
        'const A = { on: cva("cn-a cn-a-on"), off: cva("cn-a") }\nconst B = cva("cn-a flex-row")',
        styleMap
      )
    ).toBe(
      'const A = { on: cva("font-mono text-foreground underline"), off: cva("text-muted-foreground font-mono") }\nconst B = cva("text-muted-foreground font-mono flex-row")'
    )
  })

  it("expands the variants a cva lists", () => {
    expect(
      expandCvaPlaceholders(
        'cva("cn-a", { variants: { tone: { on: "cn-a-on" } } })',
        styleMap
      )
    ).toBe(
      'cva("text-muted-foreground font-mono", { variants: { tone: { on: "text-foreground underline" } } })'
    )
  })

  it("keeps the order a cva names them in, and the CLI's own markers", () => {
    expect(
      expandCvaPlaceholders('cva("cn-a-on cn-a cn-rtl-flip")', styleMap)
    ).toBe('cva("underline text-muted-foreground font-mono cn-rtl-flip")')
  })

  it("leaves placeholders outside a cva to the style transform", () => {
    expect(
      expandCvaPlaceholders('<View className="cn-a flex-row" />', styleMap)
    ).toBe('<View className="cn-a flex-row" />')
  })
})

describe("expandLeftoverPlaceholders", () => {
  const styleMap = { "cn-a": "truncate p-2", "cn-rtl-flip": "rotate-180" }

  it("expands what the style transform can't reach, where it stands", () => {
    expect(
      expandLeftoverPlaceholders(
        'cn("flex", isShort && "cn-a p-1", isTall ? "cn-a" : "")\nconst map = { item: "cn-a" }',
        styleMap
      )
    ).toBe(
      'cn("flex", isShort && "truncate p-1", isTall ? "truncate p-2" : "")\nconst map = { item: "truncate p-2" }'
    )
  })

  it("leaves comments, selectors and the CLI's own markers", () => {
    const source =
      '// cn-a is drawn by its parent\nquery(".cn-a")\ncn("cn-rtl-flip")'
    expect(expandLeftoverPlaceholders(source, styleMap)).toBe(source)
  })
})

describe("findUnstyledPlaceholders", () => {
  it("reports placeholders the style map has no rule for", () => {
    expect(
      findUnstyledPlaceholders('cva("cn-a cn-b")', { "cn-a": "flex" })
    ).toEqual(["cn-b"])
  })

  it("passes when every placeholder has a rule", () => {
    expect(findUnstyledPlaceholders('cn("cn-a")', { "cn-a": "flex" })).toEqual(
      []
    )
  })
})

describe("assembleNativeStyleMap", () => {
  it("nests the parts under one selector", () => {
    expect(assembleNativeStyleMap([".cn-a {}\n", ".cn-b {}"])).toContain(
      ".style-native {\n.cn-a {}\n\n.cn-b {}\n}"
    )
  })
})

describe("getPublishedPath", () => {
  it("writes the same shape as the website's items", () => {
    expect(getPublishedPath("ui/button.tsx")).toBe(
      "registry/native/ui/button.tsx"
    )
  })

  it("refuses test files", () => {
    expect(() => getPublishedPath("lib/motion.test.ts")).toThrow()
  })
})

it("ships the same Data Table hook with the native cell renderer", () => {
  expect(getNativeSourcePath("hooks/use-data-table.ts")).toBe(
    "registry/fabricator/shared/hooks/use-data-table.ts"
  )
  expect(
    rewriteSharedImports(
      'import { DataTableCell } from "@/registry/bases/__base__/ui/data-table-cells"'
    )
  ).toContain("@/registry/native/ui/data-table-cells")
})
