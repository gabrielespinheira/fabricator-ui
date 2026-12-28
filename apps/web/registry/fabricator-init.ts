// Turns upstream's `registry:base` init payload into a Fabricator one.
//
// `npx shadcn init <site>/init?...` merges the payload's `config` into the
// user's components.json, so this is where the @fabricator registry gets
// configured. The `style` field always stays a valid shadcn style id (e.g.
// base-nova): bare names like `button` resolve against ui.shadcn.com, and a
// custom style id would 404 there (AGENTS.md, contract item 2).

import {
  DEFAULT_CONFIG,
  type DesignSystemConfig,
  RADII,
  type RegistryBasePart,
} from "@/registry/config"
import {
  FABRICATOR_ICON_LIBRARY,
  FABRICATOR_ICONS_PACKAGE,
  FABRICATOR_ICONS_PARAMS,
  FABRICATOR_NAMESPACE,
  FABRICATOR_REGISTRY,
  FABRICATOR_THEMED_ICONS_PARAMS,
  getFabricatorRegistryUrl,
  getFabricatorSiteUrl,
  LUCIDE_ICONS_PACKAGE,
} from "@/registry/fabricator"
import { FABRICATOR_PALETTE } from "@/registry/fabricator/foundations"
import {
  DEFAULT_LOOK,
  type FabricatorLook,
  lookCssVars,
} from "@/registry/fabricator/look"
import { FABRICATOR_REQUIRED_ITEMS } from "@/registry/fabricator/registry"
import { getSpinnerVariables } from "@/registry/fabricator/shared/lib/spinner-model"
import { STATIC_INTER_TRACKING } from "@/registry/fabricator/type-scale"
import {
  getInstallHeadingFont,
  isTypeface,
  TYPEFACE_INSTALL_FONT,
  typefaceCssVars,
} from "@/registry/fabricator/typeface"
import { isPresetCode } from "@/registry/preset"

// Named presets accepted by `?preset=<name>`. Values fill any design-system
// param the request leaves out; explicit params always win.
export const FABRICATOR_PRESETS: Record<
  string,
  Partial<Omit<DesignSystemConfig, "template" | "item">>
> = {
  fabricator: {
    base: DEFAULT_CONFIG.base,
    style: DEFAULT_CONFIG.style,
    baseColor: DEFAULT_CONFIG.baseColor,
    theme: DEFAULT_CONFIG.theme,
    chartColor: DEFAULT_CONFIG.chartColor,
    iconLibrary: DEFAULT_CONFIG.iconLibrary,
    font: DEFAULT_CONFIG.font,
    fontHeading: DEFAULT_CONFIG.fontHeading,
    menuAccent: DEFAULT_CONFIG.menuAccent,
    menuColor: DEFAULT_CONFIG.menuColor,
    radius: DEFAULT_CONFIG.radius,
  },
}

export const DEFAULT_FABRICATOR_PRESET = "fabricator"

const PRESET_FIELDS = Object.keys(
  FABRICATOR_PRESETS[DEFAULT_FABRICATOR_PRESET]
) as Array<keyof (typeof FABRICATOR_PRESETS)[string]>

// Resolves `?preset=<fabricator preset name>` and fills missing params with
// the default Fabricator preset. Shadcn preset codes (e.g. `b0`) pass through
// untouched; upstream's parser decodes them.
export function resolveFabricatorSearchParams(searchParams: URLSearchParams) {
  const params = new URLSearchParams(searchParams)
  const preset = params.get("preset")

  // shadcn's schema has no Fabricator library: the preset fills in its "lucide",
  // and usesFabricatorIcons decides what the project gets.
  if (params.get("iconLibrary") === FABRICATOR_ICON_LIBRARY) {
    params.delete("iconLibrary")
  }

  if (preset && isPresetCode(preset)) {
    return { success: true as const, params }
  }

  const presetName = preset ?? DEFAULT_FABRICATOR_PRESET
  const presetConfig = FABRICATOR_PRESETS[presetName]
  if (!presetConfig) {
    return {
      success: false as const,
      error: `Unknown preset "${presetName}". Use one of: ${Object.keys(FABRICATOR_PRESETS).join(", ")}, or a preset code.`,
    }
  }

  params.delete("preset")
  for (const field of PRESET_FIELDS) {
    const value = presetConfig[field]
    if (!params.has(field) && value !== undefined) {
      params.set(field, String(value))
    }
  }

  return { success: true as const, params }
}

/**
 * The params shadcn reads, with a look's typefaces as the fonts it installs:
 * SF Pro installs Inter, which other systems fall back to, and a heading in
 * SF Pro or in the body's face installs nothing more. Any other shadcn font
 * passes through. So does a radius shadcn has; the look draws the corners.
 */
export function withInstallFont(searchParams: URLSearchParams) {
  const params = new URLSearchParams(searchParams)
  const font = params.get("font")
  if (isTypeface(font)) params.set("font", TYPEFACE_INSTALL_FONT[font])
  const heading = params.get("fontHeading")
  if (heading) {
    const installed = params.get("font") ?? TYPEFACE_INSTALL_FONT.inter
    params.set("fontHeading", getInstallHeadingFont(installed, heading))
  }
  // The look sets the corners. shadcn refuses a size it doesn't know.
  const radius = params.get("radius")
  if (radius && !RADII.some(({ name }) => name === radius)) {
    params.set("radius", DEFAULT_CONFIG.radius)
  }
  return params
}

/**
 * Fabricator's icons are the default. An explicit library or a shadcn preset
 * code, which carries its own, opts out.
 */
export function usesFabricatorIcons(searchParams: URLSearchParams) {
  const preset = searchParams.get("preset")
  if (preset && isPresetCode(preset)) return false
  const library = searchParams.get("iconLibrary")
  return library === null || library === FABRICATOR_ICON_LIBRARY
}

type RegistryBase = {
  config?: Record<string, unknown>
  dependencies?: string[]
  registryDependencies?: string[]
  cssVars?: {
    theme?: Record<string, string>
    light?: Record<string, string>
    dark?: Record<string, string>
  }
  docs?: string
  css?: Record<string, unknown>
  [key: string]: unknown
}

type CssBlock = Record<string, unknown>

/** Merges CSS objects one level into shared at-rules (`@layer base`). */
function mergeCss(base: CssBlock | undefined, extra: CssBlock) {
  const merged: CssBlock = { ...base }
  for (const [key, value] of Object.entries(extra)) {
    const current = merged[key]
    merged[key] =
      current && typeof current === "object" && typeof value === "object"
        ? { ...current, ...value }
        : value
  }
  return merged
}

/** A font-only payload's variables, with the typefaces' on top. */
function withTypefaceVars(
  cssVars: RegistryBase["cssVars"],
  typeface: ReturnType<typeof typefaceCssVars>
): RegistryBase["cssVars"] {
  if (
    Object.keys(typeface.theme).length === 0 &&
    Object.keys(typeface.light).length === 0
  ) {
    return cssVars
  }
  return {
    ...cssVars,
    theme: { ...cssVars?.theme, ...typeface.theme },
    light: { ...cssVars?.light, ...typeface.light },
  }
}

/** True when the request asks for a Fabricator preset (or none), as opposed
 *  to a shadcn preset code, which keeps its own colours. */
export function usesFabricatorPalette(searchParams: URLSearchParams) {
  const preset = searchParams.get("preset")
  return preset === null || preset in FABRICATOR_PRESETS
}

export function toFabricatorRegistryBase<T extends RegistryBase>(
  registryBase: T,
  {
    config,
    palette = false,
    look = DEFAULT_LOOK,
    icons = false,
    isPartial = false,
    parts,
    siteUrl = getFabricatorSiteUrl(),
  }: {
    config: Pick<DesignSystemConfig, "base" | "style">
    /** Apply the Fabricator palette to the shadcn token names. */
    palette?: boolean
    /** The setup page's settings, applied on top of the palette. */
    look?: FabricatorLook
    /** Install Fabricator's icons: see usesFabricatorIcons. */
    icons?: boolean
    /** A partial payload (`only=theme`) leaves the project's registry entry alone. */
    isPartial?: boolean
    /** The parts a partial payload carries: colours come with `theme`, the
     *  typefaces' variables with `font`. */
    parts?: readonly RegistryBasePart[]
    siteUrl?: string
  }
): T {
  const registryUrl = getFabricatorRegistryUrl(siteUrl)
  const styleId = `${config.base}-${config.style}`

  // registryDependencies resolve before the payload's own config is merged,
  // so @fabricator is not configured yet. Use absolute URLs instead.
  // Install the foundations (surfaces, interaction tokens, motion,
  // scrollbars) that every Fabricator component builds on.
  const dependencyNames = registryBase.registryDependencies
    ? [...registryBase.registryDependencies, ...FABRICATOR_REQUIRED_ITEMS]
    : undefined
  // Another icon style needs the icons that can draw it.
  const iconsParams =
    look.iconStyle === DEFAULT_LOOK.iconStyle
      ? FABRICATOR_ICONS_PARAMS
      : FABRICATOR_THEMED_ICONS_PARAMS
  const iconsQuery = icons ? `?${new URLSearchParams(iconsParams)}` : ""
  const registryDependencies = dependencyNames?.map((dependency) =>
    dependency.startsWith("@") || dependency.includes("://")
      ? dependency
      : `${registryUrl.replace("{style}", styleId).replace("{name}", dependency)}${iconsQuery}`
  )

  // The look's variables override the foundations' defaults: shadcn merges
  // an item's cssVars after its registryDependencies'.
  const lookVars = lookCssVars(look)
  // The installer can't ask for Inter's optical sizes, so Inter takes the
  // tracking of its static cuts.
  const installsInter = registryBase.registryDependencies?.some(
    (dependency) =>
      dependency === "font-inter" || dependency === "font-heading-inter"
  )
  const typeface = typefaceCssVars(
    look.font,
    look.fontHeading,
    installsInter ? STATIC_INTER_TRACKING : undefined
  )
  const {
    "font-tracking": _tracking,
    "font-heading-tracking": _headingTracking,
    ...lookLight
  } = lookVars.light
  const withTheme = !parts || parts.includes("theme")
  const withFont = !parts || parts.includes("font")
  const cssVars =
    palette && withTheme && registryBase.cssVars
      ? {
          ...registryBase.cssVars,
          theme: {
            ...registryBase.cssVars.theme,
            ...FABRICATOR_PALETTE.theme,
            ...lookVars.theme,
          },
          light: {
            ...registryBase.cssVars.light,
            ...FABRICATOR_PALETTE.light,
            ...lookLight,
            ...typeface.light,
            ...Object.fromEntries(
              Object.entries(getSpinnerVariables(look.spinner)).map(
                ([key, value]) => [key.slice(2), value]
              )
            ),
          },
          dark: {
            ...registryBase.cssVars.dark,
            ...FABRICATOR_PALETTE.dark,
            ...lookVars.dark,
          },
        }
      : palette && withFont
        ? withTypefaceVars(registryBase.cssVars, typeface)
        : registryBase.cssVars

  const dependencies =
    icons &&
    registryBase.dependencies?.map((dependency) =>
      dependency === LUCIDE_ICONS_PACKAGE
        ? FABRICATOR_ICONS_PACKAGE
        : dependency
    )

  return {
    ...registryBase,
    $schema: `${FABRICATOR_REGISTRY.homepage}/schema/registry-item.json`,
    config: {
      $schema: `${FABRICATOR_REGISTRY.homepage}/schema.json`,
      ...registryBase.config,
      ...(!isPartial && {
        registries: {
          [FABRICATOR_NAMESPACE]: icons
            ? { url: registryUrl, params: iconsParams }
            : registryUrl,
        },
      }),
    },
    ...(dependencies && { dependencies }),
    ...(registryDependencies && { registryDependencies }),
    ...(cssVars && { cssVars }),
    ...(palette &&
      withFont &&
      Object.keys(typeface.css).length > 0 && {
        css: mergeCss(registryBase.css, typeface.css),
      }),
    ...(registryBase.docs && {
      docs: registryBase.docs.replaceAll(
        "https://ui.shadcn.com/docs",
        `${siteUrl}/docs`
      ),
    }),
  }
}
