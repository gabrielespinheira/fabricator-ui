import {
  getThemeAttributes,
  getThemeStyle,
  mergeTheme,
  parseTheme,
  type Theme,
} from "@/registry/fabricator/theme"

/** `?look=site` draws a preview in the reader's own settings instead. */
export const SITE_LOOK_PARAM = "look=site"

/** Where a preview's page says which theme it was drawn in, on <html>. */
const PREVIEW_THEME_ATTRIBUTE = "data-preview-theme"

/** `theme`, with what the block's suggested theme names on top. */
export function withPreviewTheme(theme: Theme, suggested: string) {
  return mergeTheme(
    theme,
    Object.fromEntries(suggested.split(",").map((entry) => entry.split("=")))
  )
}

/** The page's suggested theme, once the script below has run. */
export function readPreviewTheme() {
  return document.documentElement.getAttribute(PREVIEW_THEME_ATTRIBUTE)
}

/**
 * Draws a block in its suggested theme before the first paint. It goes on
 * <html>, not around the block: its menus and dialogs open in a portal.
 * Throws on a theme the look doesn't know, so a typo fails the build.
 */
export function getPreviewThemeScript(suggested: string) {
  const result = parseTheme(suggested)
  if (!result.success) throw new Error(`Preview theme: ${result.error}`)
  const attributes = {
    [PREVIEW_THEME_ATTRIBUTE]: suggested,
    ...getThemeAttributes(result.theme),
  }
  return `(function () {
  if (new URLSearchParams(location.search).get("look") === "site") return;
  var root = document.documentElement;
  var attributes = ${JSON.stringify(attributes)};
  var seeds = ${JSON.stringify(getThemeStyle(result.theme))};
  for (var name in attributes) root.setAttribute(name, attributes[name]);
  for (var seed in seeds) root.style.setProperty(seed, seeds[seed]);
})();`
}
