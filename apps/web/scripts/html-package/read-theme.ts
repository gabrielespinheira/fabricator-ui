// The HTML runtime's theme reader (RuntimeConfig.readTheme): the theme
// contract's text form turned into what a page sets on <html>. Bundled into
// fabricator.js from the same modules @fabricator-ui/theme is built from.

import {
  getFontsourceUrl,
  TYPEFACE_FONTSOURCE,
} from "@/registry/fabricator/package-fonts"
import {
  getThemeAttributes,
  getThemeStyle,
  parseTheme,
  THEME_ATTRIBUTES,
} from "@/registry/fabricator/theme"
import {
  DEFAULT_TYPEFACE,
  isTypeface,
  type Typeface,
} from "@/registry/fabricator/typeface"

/**
 * Every theme attribute, `null` where the theme keeps the stylesheet's
 * default, and the stylesheets of the typefaces it names besides Inter, which
 * the runtime always loads.
 */
export function readTheme(text: string) {
  const result = parseTheme(text)
  if (!result.success) return { error: result.error }
  const { theme } = result
  const attributes: Partial<Record<string, string>> = getThemeAttributes(theme)
  const inter = TYPEFACE_FONTSOURCE[DEFAULT_TYPEFACE].package
  const fonts = new Set<Typeface>()
  for (const font of [theme.font, theme.fontHeading]) {
    if (isTypeface(font) && TYPEFACE_FONTSOURCE[font].package !== inter)
      fonts.add(font)
  }
  return {
    attributes: Object.fromEntries(
      THEME_ATTRIBUTES.map((name) => [name, attributes[name] ?? null])
    ),
    style: getThemeStyle(theme),
    fontHrefs: [...fonts].map(getFontsourceUrl),
  }
}
