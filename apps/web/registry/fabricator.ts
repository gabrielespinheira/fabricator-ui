// Fabricator UI registry configuration.
//
// The Fabricator style compiles from registry/styles/style-<name>.css and is
// served at /r/fabricator/{style}/{name}.json. The style names in
// registry/styles.tsx (vega, nova, …) are only `components.json` ids, which
// the shadcn CLI requires; every one of them gets the Fabricator look.

export const FABRICATOR_STYLES = [
  {
    name: "fabricator",
    title: "Fabricator",
    description: "The Fabricator UI design language.",
  },
] as const

export type FabricatorStyle = (typeof FABRICATOR_STYLES)[number]

export const FABRICATOR_NAMESPACE = "@fabricator"

// Fabricator Icons is the default icon pack, and shadcn only knows five icon
// libraries. So `iconLibrary` stays "lucide", which keeps bare upstream items
// installable, and this registry param asks for the items that import the
// Fabricator package instead (next.config.mjs serves them).
export const FABRICATOR_ICON_LIBRARY = "fabricator"
export const FABRICATOR_ICONS_PACKAGE = "@fabricator-ui/icons"
export const LUCIDE_ICONS_PACKAGE = "lucide-react"
export const FABRICATOR_ICONS_PARAMS = { icons: FABRICATOR_ICON_LIBRARY }

// A project whose look picks another icon style (icon-style.ts) gets the copy
// whose icons follow it. Outline projects keep the smaller, plain icons.
export const FABRICATOR_THEMED_ICONS = "fabricator-themed"
export const FABRICATOR_THEMED_ICONS_PACKAGE = `${FABRICATOR_ICONS_PACKAGE}/themed`
export const FABRICATOR_THEMED_ICONS_PARAMS = { icons: FABRICATOR_THEMED_ICONS }

export const FABRICATOR_REGISTRY = {
  name: "fabricator",
  homepage: "https://fabricator.sharphaw.com",
} as const

export function getFabricatorSiteUrl() {
  return (
    process.env.NEXT_PUBLIC_APP_URL ?? FABRICATOR_REGISTRY.homepage
  ).replace(/\/$/, "")
}

// Registry URL template written into components.json by /init.
export function getFabricatorRegistryUrl(siteUrl = getFabricatorSiteUrl()) {
  return `${siteUrl}/r/fabricator/{style}/{name}.json`
}

export function isFabricatorStyleName(styleName: string) {
  return FABRICATOR_STYLES.some((style) => styleName.endsWith(`-${style.name}`))
}
