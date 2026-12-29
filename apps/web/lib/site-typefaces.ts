import {
  getTypefaceFitVars,
  type Typeface,
} from "@/registry/fabricator/typeface"

/**
 * Each typeface's family on this site (lib/fonts.ts loads them). SF Pro is
 * the Apple system font, with Inter on other systems.
 */
export const TYPEFACE_FAMILIES: Record<Typeface, string> = {
  inter: "var(--font-inter)",
  geist: "var(--font-geist)",
  "sf-pro": "-apple-system, BlinkMacSystemFont, var(--font-inter)",
  "noto-sans": "var(--font-noto-sans)",
}

/**
 * The variables that draw a typeface (and another for headings) on this site,
 * with the fit the registry gives it. The type variables
 * resolve these where they are declared, so the element needs a
 * `data-density` too. fabricator-site.css sets the same on <html>.
 */
export function getTypefaceStyle(body: Typeface, heading: Typeface = body) {
  const fit = getTypefaceFitVars(body, heading)
  return {
    "--font-sans": TYPEFACE_FAMILIES[body],
    "--font-heading": TYPEFACE_FAMILIES[heading],
    ...fit,
    fontSizeAdjust: fit["--font-fit"],
  }
}
