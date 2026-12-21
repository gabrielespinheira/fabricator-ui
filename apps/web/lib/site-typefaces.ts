import type { Typeface } from "@/registry/fabricator/typeface"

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
