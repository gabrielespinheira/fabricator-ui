import { describe, expect, it } from "vitest"

import { removeUnusedFontImports } from "./fonts"

const LAYOUT = `import { Geist, Geist_Mono, Inter } from "next/font/google"

import "@workspace/ui/globals.css"

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" })

const fontMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
})
`

describe("removeUnusedFontImports", () => {
  it("drops the fonts a preset swapped out", () => {
    expect(removeUnusedFontImports(LAYOUT)).toBe(
      LAYOUT.replace(
        "import { Geist, Geist_Mono, Inter }",
        "import { Geist_Mono, Inter }"
      )
    )
  })

  it("keeps a layout whose fonts are all used", () => {
    const used = LAYOUT.replace("Geist, ", "")
    expect(removeUnusedFontImports(used)).toBe(used)
  })

  it("drops the import when no font is used", () => {
    const source = 'import { Geist } from "next/font/google"\n\nexport {}\n'
    expect(removeUnusedFontImports(source)).toBe("\nexport {}\n")
  })
})
