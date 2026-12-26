// The typefaces a project picks in Make it yours. All four are drawn at the
// same type scale (type-scale.ts), which is Inter's; TYPEFACE_FIT holds what
// each needs to look the same on it.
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

/**
 * `font-size-adjust` at Inter's cap height: whichever font draws, its capitals
 * come out as tall as Inter's. Cap height is the anchor because Inter's
 * x-height moves with its optical size, and a mono's with its weight.
 */
export const CAP_HEIGHT_FIT = "cap-height 0.7275"

/** The code faces, each with the proportions of the typeface it sits beside. */
export type CodeFace = "geist-mono" | "noto-sans-mono" | "system-mono"

export type TypefaceFit = {
  /**
   * The face's `font-size-adjust`. Inter is the reference and takes none: the
   * adjustment would undo the width match of a framework's fallback font.
   */
  fit: "none" | typeof CAP_HEIGHT_FIT
  /**
   * How much of the scale's tracking the face takes (`--font-tracking`). A
   * face with an optical-size axis tightens large text itself and takes it
   * once; one without takes it twice.
   */
  tracking: number
  code: CodeFace
}

export const TYPEFACE_FIT: Record<Typeface, TypefaceFit> = {
  inter: { fit: "none", tracking: 1, code: "geist-mono" },
  geist: { fit: CAP_HEIGHT_FIT, tracking: 2, code: "geist-mono" },
  "sf-pro": { fit: CAP_HEIGHT_FIT, tracking: 1, code: "system-mono" },
  "noto-sans": { fit: CAP_HEIGHT_FIT, tracking: 2, code: "noto-sans-mono" },
}

/**
 * Tracking for Inter without its optical-size axis: React Native's static
 * cuts, and copy-in projects, whose installer can't ask for the axis.
 */
export const STATIC_INTER_TRACKING = 2

/**
 * The fit variables of a pairing. The size fit covers both faces, since it
 * changes nothing in Inter.
 */
export function getTypefaceFitVars(font: Typeface, heading: Typeface = font) {
  return {
    "--font-fit":
      TYPEFACE_FIT[font].fit === "none"
        ? TYPEFACE_FIT[heading].fit
        : TYPEFACE_FIT[font].fit,
    "--font-tracking": String(TYPEFACE_FIT[font].tracking),
    "--font-heading-tracking": String(TYPEFACE_FIT[heading].tracking),
  }
}

/** The Apple system font, which is SF Pro on macOS, iOS and iPadOS. */
export const APPLE_SYSTEM_FONTS = "-apple-system, BlinkMacSystemFont"

/** A copy-in face's tracking. Another shadcn font keeps the scale's own. */
function getInstalledTracking(font: string) {
  if (font === "inter") return STATIC_INTER_TRACKING
  return isTypeface(font) ? TYPEFACE_FIT[font].tracking : 1
}

/**
 * What a typeface adds to a copy-in project, with the heading's face when it
 * differs (`heading`, a typeface or any shadcn heading font): its fit, and
 * for SF Pro the system font. Text and headings in SF Pro read `--font-ui`;
 * elsewhere the installed font follows.
 */
export function typefaceCssVars(font: Typeface, heading: string = font) {
  const isBodySystem = font === "sf-pro"
  const isHeadingSystem = heading === "sf-pro"
  const light: Record<string, string> = {}
  if (isBodySystem || isHeadingSystem) {
    light["font-ui"] = `${APPLE_SYSTEM_FONTS}, var(--font-sans)`
  }
  if (font !== "inter" || heading !== "inter") {
    light["font-fit"] = CAP_HEIGHT_FIT
  }
  const tracking = getInstalledTracking(font)
  const headingTracking = getInstalledTracking(heading)
  if (tracking !== 1) light["font-tracking"] = String(tracking)
  // Headings follow --font-tracking unless their face differs.
  if (headingTracking !== tracking) {
    light["font-heading-tracking"] = String(headingTracking)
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
