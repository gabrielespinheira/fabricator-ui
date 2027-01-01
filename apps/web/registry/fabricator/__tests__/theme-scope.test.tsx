import { defineTheme } from "@fabricator-ui/theme"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import {
  FabricatorRoot,
  FabricatorScope,
  useTheme,
} from "@/registry/bases/base/ui/fabricator-root"
import {
  DARK_VARIANT,
  splitColorTokens,
  THEME_SCOPES,
  toFabricatorStylesheet,
} from "@/registry/fabricator/foundations"
import { THEME_SEEDS } from "@/registry/fabricator/theme"

// What a browser draws, popups included, is in theme-scope.browser.mjs.

const TOKEN = /var\(--([\w-]+)/g

describe("the colours a scope declares again", () => {
  const tokens = splitColorTokens()
  const seeds: string[] = THEME_SEEDS.map((name) => name.slice(2))

  it("leaves every seed to inherit, so a dark part keeps the page's brand", () => {
    for (const seed of seeds) {
      expect(tokens.light).not.toHaveProperty(seed)
      expect(tokens.dark).not.toHaveProperty(seed)
      expect(tokens.rest).toHaveProperty(seed)
    }
  })

  it("holds every token that changes in the dark", () => {
    // The dark's own shadow parts have no light value.
    const missing = Object.keys(tokens.dark).filter(
      (name) => !(name in tokens.light) && !name.startsWith("dm-")
    )
    expect(missing).toEqual([])
  })

  it("leaves no token behind that is built on a colour", () => {
    const colors = new Set([...seeds, ...Object.keys(tokens.light)])
    const stale = Object.entries(tokens.rest)
      .filter(([name]) => !name.startsWith("loader-"))
      .filter(([, value]) =>
        [...value.matchAll(TOKEN)].some(([, token]) => colors.has(token!))
      )
    expect(stale).toEqual([])
  })

  it("keeps sizes and motion out, which their own switches set", () => {
    for (const name of ["density-36", "radius-control", "duration-feedback"])
      expect(tokens.light).not.toHaveProperty(name)
  })

  it("reaches the site's stylesheet and the dark utilities", () => {
    const css = toFabricatorStylesheet()
    expect(css).toContain(`html:root, ${THEME_SCOPES.light} {`)
    expect(css).toContain(THEME_SCOPES.dark)
    expect(DARK_VARIANT).toContain('[data-theme-scope="light"] *')
  })
})

describe("FabricatorScope's markup", () => {
  const render = (node: React.ReactNode) =>
    renderToStaticMarkup(
      <FabricatorRoot theme={defineTheme({ primary: "violet" })}>
        {node}
      </FabricatorRoot>
    )

  it("adds no box, and only what it changes", () => {
    const html = render(
      <FabricatorScope theme={{ radius: "large" }}>Usage</FabricatorScope>
    )
    expect(html).toContain('data-radius="large"')
    expect(html).toContain('class="contents"')
    expect(html).not.toContain("data-theme-scope")
    expect(html).not.toContain("--primary-hue")
  })

  it("is dark before any script runs", () => {
    const html = render(
      <FabricatorScope colorScheme="dark">Terminal</FabricatorScope>
    )
    expect(html).toContain('data-theme-scope="dark"')
    expect(html).toMatch(/class="[^"]*\bdark\b/)
  })

  it("keeps the scheme around it when it changes only colours", () => {
    const html = render(
      <FabricatorScope colorScheme="light">
        <FabricatorScope theme={{ primary: "#e11d48" }}>Acme</FabricatorScope>
      </FabricatorScope>
    )
    expect(html.match(/data-theme-scope="light"/g)).toHaveLength(2)
    expect(html).toContain("--primary-hue")
  })

  it("is a box once it has a class or a style", () => {
    const html = render(<FabricatorScope className="p-4">Card</FabricatorScope>)
    expect(html).toContain('class="p-4"')
  })

  it("gives useTheme the part's theme", () => {
    function Radius() {
      const { theme } = useTheme()
      return `${theme.radius} ${theme.colors.primary.chroma > 0}`
    }
    expect(
      render(
        <FabricatorScope theme={{ radius: "small" }}>
          <Radius />
        </FabricatorScope>
      )
    ).toContain("small true")
  })
})
