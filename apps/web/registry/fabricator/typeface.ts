// The typefaces a project picks in Make it yours. All four are drawn at the
// same type scale (type-scale.ts) and checked at every density.
//
// Inter, Geist and Noto Sans install as the project's `--font-sans` through
// the shadcn `font` param, under the same name, and as `--font-heading`
// through `fontHeading` when headings take another face. SF Pro is the Apple
// system font: it installs Inter for every other system and puts the system
// font in front of it (`--font-ui`).

export const TYPEFACES = ["inter", "geist", "sf-pro", "noto-sans"] as const
export type Typeface = (typeof TYPEFACES)[number]

export const DEFAULT_TYPEFACE: Typeface = "inter"

export const TYPEFACE_OPTIONS: { value: Typeface; label: string }[] = [
  { value: "inter", label: "Inter" },
  { value: "geist", label: "Geist" },
  { value: "sf-pro", label: "SF Pro" },
  { value: "noto-sans", label: "Noto Sans" },
]

export function isTypeface(value: unknown): value is Typeface {
  return TYPEFACES.some((typeface) => typeface === value)
}

/** The shadcn font a typeface installs. */
export const TYPEFACE_INSTALL_FONT = {
  inter: "inter",
  geist: "geist",
  "sf-pro": "inter",
  "noto-sans": "noto-sans",
} as const satisfies Record<Typeface, string>

/**
 * The shadcn heading font a pairing installs next to the body's installed
 * font, or "inherit" when the heading needs no file of its own: the same
 * font, or SF Pro.
 */
export function getInstallHeadingFont(installedFont: string, heading: string) {
  if (heading === "sf-pro") return "inherit"
  const install = isTypeface(heading) ? TYPEFACE_INSTALL_FONT[heading] : heading
  return install === installedFont ? "inherit" : install
}

/** The Apple system font, which is SF Pro on macOS, iOS and iPadOS. */
export const APPLE_SYSTEM_FONTS = "-apple-system, BlinkMacSystemFont"

/**
 * What a typeface adds to a project, with the heading's face when it differs
 * (`heading`, a typeface or any shadcn heading font). Only SF Pro adds
 * anything: Apple's renderer already tracks the system font by size, so the
 * scale's tracking is off for the face that uses it (`--font-tracking` for
 * text, `--font-heading-tracking` for headings). Text and headings in SF Pro
 * read `--font-ui`; elsewhere the installed font follows.
 */
export function typefaceCssVars(font: Typeface, heading: string = font) {
  const isBodySystem = font === "sf-pro"
  const isHeadingSystem = heading === "sf-pro"
  if (!isBodySystem && !isHeadingSystem) {
    return { theme: {}, light: {}, css: {} }
  }
  const light: Record<string, string> = {
    "font-ui": `${APPLE_SYSTEM_FONTS}, var(--font-sans)`,
  }
  if (isBodySystem) light["font-tracking"] = "0"
  // Headings follow --font-tracking unless their face differs.
  if (isBodySystem !== isHeadingSystem) {
    light["font-heading-tracking"] = isHeadingSystem ? "0" : "1"
  }
  return {
    // The key the registry base writes for an inherited heading font.
    theme: isHeadingSystem
      ? { "--font-heading": "var(--font-ui)" }
      : ({} as Record<string, string>),
    light,
    // Body text takes the stack; html keeps the template's font-sans class.
    css: isBodySystem
      ? { "@layer base": { body: { "font-family": "var(--font-ui)" } } }
      : {},
  }
}
