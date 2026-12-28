import { describe, expect, it } from "vitest"

import {
  resolveFabricatorSearchParams,
  toFabricatorRegistryBase,
  usesFabricatorIcons,
  withInstallFont,
} from "./fabricator-init"
import { DEFAULT_LOOK, type FabricatorLook } from "./fabricator/look"

type Config = { iconLibrary: string; registries?: unknown }

const CONFIG = { base: "base", style: "nova" } as const
const SITE = "https://example.com"
const params = (query: string) => new URLSearchParams(query)

describe("usesFabricatorIcons", () => {
  it("is the default, with or without the named preset", () => {
    expect(usesFabricatorIcons(params(""))).toBe(true)
    expect(usesFabricatorIcons(params("preset=fabricator&base=radix"))).toBe(
      true
    )
  })

  it("can be asked for by name", () => {
    expect(usesFabricatorIcons(params("iconLibrary=fabricator"))).toBe(true)
  })

  it("gives way to an explicit library", () => {
    expect(usesFabricatorIcons(params("iconLibrary=lucide"))).toBe(false)
    expect(usesFabricatorIcons(params("iconLibrary=tabler"))).toBe(false)
  })

  it("gives way to a shadcn preset code, which carries its own library", () => {
    expect(usesFabricatorIcons(params("preset=b0"))).toBe(false)
  })
})

describe("resolveFabricatorSearchParams", () => {
  it('writes "lucide" for shadcn, whose schema has no Fabricator library', () => {
    for (const query of ["", "iconLibrary=fabricator"]) {
      const resolved = resolveFabricatorSearchParams(params(query))
      expect(resolved.success && resolved.params.get("iconLibrary")).toBe(
        "lucide"
      )
    }
  })

  it("keeps an explicit library", () => {
    const resolved = resolveFabricatorSearchParams(params("iconLibrary=tabler"))
    expect(resolved.success && resolved.params.get("iconLibrary")).toBe(
      "tabler"
    )
  })
})

describe("withInstallFont", () => {
  it("installs Inter for SF Pro and passes the other fonts through", () => {
    expect(withInstallFont(params("font=sf-pro")).get("font")).toBe("inter")
    for (const font of ["geist", "noto-sans", "figtree"]) {
      expect(withInstallFont(params(`font=${font}`)).get("font")).toBe(font)
    }
  })

  it("installs a heading font only when headings need a file of their own", () => {
    const heading = (query: string) =>
      withInstallFont(params(query)).get("fontHeading")
    expect(heading("font=inter&fontHeading=noto-sans")).toBe("noto-sans")
    // SF Pro needs no file, and SF Pro's text already installs Inter.
    expect(heading("font=geist&fontHeading=sf-pro")).toBe("inherit")
    expect(heading("font=sf-pro&fontHeading=inter")).toBe("inherit")
    expect(heading("font=sf-pro&fontHeading=geist")).toBe("geist")
    expect(heading("font=figtree&fontHeading=playfair-display")).toBe(
      "playfair-display"
    )
  })
})

describe("toFabricatorRegistryBase", () => {
  const payload = {
    config: { iconLibrary: "lucide" } as Config,
    dependencies: ["cn", "lucide-react"],
    registryDependencies: ["utils", "@fabricator/already"],
  }

  it("points a Fabricator project at the Fabricator icons", () => {
    const base = toFabricatorRegistryBase(payload, {
      config: CONFIG,
      icons: true,
      siteUrl: SITE,
    })
    expect(base.config.registries).toEqual({
      "@fabricator": {
        url: `${SITE}/r/fabricator/{style}/{name}.json`,
        params: { icons: "fabricator" },
      },
    })
    // bare upstream items still resolve against a real shadcn library
    expect(base.config.iconLibrary).toBe("lucide")
    expect(base.dependencies).toEqual(["cn", "@fabricator-ui/icons"])
    expect(base.registryDependencies).toContain(
      `${SITE}/r/fabricator/base-nova/utils.json?icons=fabricator`
    )
    expect(base.registryDependencies).toContain("@fabricator/already")
  })

  it("leaves the project's registry entry alone in a partial payload", () => {
    const base = toFabricatorRegistryBase(payload, {
      config: CONFIG,
      icons: true,
      isPartial: true,
      siteUrl: SITE,
    })
    expect(base.config.registries).toBeUndefined()
  })

  it("leaves another icon library's project as it was", () => {
    const base = toFabricatorRegistryBase(payload, {
      config: CONFIG,
      icons: false,
      siteUrl: SITE,
    })
    expect(base.config.registries).toEqual({
      "@fabricator": `${SITE}/r/fabricator/{style}/{name}.json`,
    })
    expect(base.dependencies).toEqual(["cn", "lucide-react"])
    expect(base.registryDependencies).toContain(
      `${SITE}/r/fabricator/base-nova/utils.json`
    )
  })

  it("adds the SF Pro body rule to the base layer it already has", () => {
    const base = toFabricatorRegistryBase(
      {
        ...payload,
        cssVars: {
          theme: { "--font-heading": "var(--font-sans)" },
          light: {} as Record<string, string>,
          dark: {} as Record<string, string>,
        },
        css: { "@layer base": { "*": { "@apply border-border": {} } } },
      },
      {
        config: CONFIG,
        palette: true,
        look: { ...DEFAULT_LOOK, font: "sf-pro" },
        siteUrl: SITE,
      }
    )
    expect(base.css).toEqual({
      "@layer base": {
        "*": { "@apply border-border": {} },
        body: { "font-family": "var(--font-ui)" },
      },
    })
    expect(base.cssVars?.theme?.["--font-heading"]).toBe("var(--font-ui)")
    expect(base.cssVars?.light?.["font-fit"]).toBe("cap-height 0.7275")
  })

  it("tracks an installed Inter for its missing optical sizes", () => {
    const light = (
      dependencies: string[],
      look: Partial<FabricatorLook> = {}
    ) =>
      toFabricatorRegistryBase(
        {
          ...payload,
          cssVars: { light: {} as Record<string, string> },
          registryDependencies: dependencies,
        },
        {
          config: CONFIG,
          palette: true,
          look: { ...DEFAULT_LOOK, ...look },
          siteUrl: SITE,
        }
      ).cssVars?.light ?? {}
    expect(light(["font-inter"])["font-tracking"]).toBe("2")
    // A heading in Inter over Geist takes the same factor, so needs no own.
    const pairing = light(["font-geist", "font-heading-inter"], {
      font: "geist",
      fontHeading: "inter",
    })
    expect(pairing["font-tracking"]).toBe("2")
    expect(pairing["font-heading-tracking"]).toBeUndefined()
    // Any other shadcn font keeps the scale's tracking.
    expect(light(["font-figtree"])["font-tracking"]).toBeUndefined()
  })

  it("applies a font-only payload's typefaces without the colours", () => {
    type Payload = typeof payload & {
      cssVars?: Partial<
        Record<"theme" | "light" | "dark", Record<string, string>>
      >
      css?: Record<string, unknown>
    }
    const fontOnly: Payload = {
      ...payload,
      cssVars: { theme: { "--font-heading": "var(--font-sans)" } },
    }
    const options = {
      config: CONFIG,
      palette: true,
      isPartial: true,
      parts: ["font"] as const,
      siteUrl: SITE,
    }
    // SF Pro headings over Geist text: the stack and the headings' tracking.
    const pairing = toFabricatorRegistryBase(fontOnly, {
      ...options,
      look: { ...DEFAULT_LOOK, font: "geist", fontHeading: "sf-pro" },
    })
    expect(pairing.cssVars).toEqual({
      theme: { "--font-heading": "var(--font-ui)" },
      light: {
        "font-ui": "-apple-system, BlinkMacSystemFont, var(--font-sans)",
        "font-fit": "cap-height 0.7275",
        "font-tracking": "2",
        "font-heading-tracking": "1",
      },
    })
    expect(pairing.css).toBeUndefined()
    // SF Pro text: its stack and body rule, even with no theme part.
    const system = toFabricatorRegistryBase<Payload>(
      { ...payload },
      { ...options, look: { ...DEFAULT_LOOK, font: "sf-pro" } }
    )
    expect(system.cssVars?.light?.["font-ui"]).toBeDefined()
    expect(system.css).toEqual({
      "@layer base": { body: { "font-family": "var(--font-ui)" } },
    })
    // A typeface with nothing to add leaves the payload's own variables.
    const plain = toFabricatorRegistryBase(fontOnly, {
      ...options,
      look: DEFAULT_LOOK,
    })
    expect(plain.cssVars).toEqual(fontOnly.cssVars)
  })
})
