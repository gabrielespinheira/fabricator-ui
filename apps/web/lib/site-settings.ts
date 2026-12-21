import * as React from "react"

import {
  COLOR_ROLES,
  type ColorRole,
  normalizeRoleColor,
  ROLE_DEFAULTS,
  type RoleColor,
} from "@/registry/fabricator/color-roles"
import {
  DEFAULT_DENSITY,
  type DensityName,
  isDensityName,
} from "@/registry/fabricator/density"
import {
  DEFAULT_LOADER,
  isLoaderName,
  type LoaderName,
} from "@/registry/fabricator/loader"
import {
  DENSITY_OPTIONS,
  MOTION_OPTIONS,
  RADIUS_OPTIONS,
  ROLE_PRESETS,
  type RolePreset,
  SURFACE_PRESETS,
} from "@/registry/fabricator/look-presets"
import { RADIUS_SHAPES, type RadiusShape } from "@/registry/fabricator/radius"
import {
  isSpinnerVariant,
  type SpinnerVariant,
} from "@/registry/fabricator/shared/lib/spinner-model"
import {
  NEUTRAL_TINT,
  normalizeTint,
  SURFACE_MAX_CHROMA,
  type SurfaceTint,
} from "@/registry/fabricator/surface-tint"
import {
  DEFAULT_THEME,
  getThemeAttributes,
  getThemeStyle,
  type Theme,
  THEME_ATTRIBUTES,
  THEME_SEEDS,
} from "@/registry/fabricator/theme"
import {
  DEFAULT_TYPEFACE,
  isTypeface,
  type Typeface,
} from "@/registry/fabricator/typeface"

/**
 * Website preferences (the settings menu in the header and the docs sidebar).
 * Theme lives in next-themes; everything else lives here, in localStorage.
 *
 * - sound: whether components play interface sounds (on by default).
 * - iconLibrary: the icon pack the site's previews render (Fabricator by default).
 * - radius: the look's shape, data-shape on <html> (squircle by default,
 *   rounded or pill; registry/fabricator/radius.ts).
 * - motion: the motion speed, data-motion on <html> (smooth to instant, or off).
 * - density: compact, default or spacious, data-density on <html>.
 * - loader: skeleton or blueprint, how placeholders look while content
 *   loads; data-loader on <html>.
 * - surface: the surface tint, --surface-hue and --surface-chroma on <html>.
 * - colors: each colour role's hue and chroma, --<role>-hue and
 *   --<role>-chroma on <html>.
 * - font: the typeface, data-font on <html> (Inter by default; Geist, SF Pro
 *   or Noto Sans; registry/fabricator/typeface.ts).
 */
export const ICON_LIBRARIES = [
  { value: "fabricator", label: "Fabricator" },
  { value: "lucide", label: "Lucide" },
  { value: "tabler", label: "Tabler" },
  { value: "hugeicons", label: "HugeIcons" },
  { value: "phosphor", label: "Phosphor" },
  { value: "remixicon", label: "Remix Icon" },
] as const

export type SiteIconLibrary = (typeof ICON_LIBRARIES)[number]["value"]
export type SiteRadius = RadiusShape

export { DENSITY_OPTIONS, RADIUS_OPTIONS, ROLE_PRESETS, SURFACE_PRESETS }
export { MOTION_OPTIONS as MOTION_SPEEDS }
export type { RolePreset }

export type SiteMotion = (typeof MOTION_OPTIONS)[number]["value"]

export type SiteSettings = {
  sound: boolean
  iconLibrary: SiteIconLibrary
  spinner: SpinnerVariant
  radius: SiteRadius
  motion: SiteMotion
  density: DensityName
  loader: LoaderName
  surface: SurfaceTint
  colors: Record<ColorRole, RoleColor>
  font: Typeface
}

export const SITE_SETTINGS_STORAGE_KEY = "fabricator-settings"

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  sound: true,
  iconLibrary: "fabricator",
  spinner: "orbit",
  radius: "squircle",
  motion: "default",
  density: DEFAULT_DENSITY,
  loader: DEFAULT_LOADER,
  surface: NEUTRAL_TINT,
  colors: ROLE_DEFAULTS,
  font: DEFAULT_TYPEFACE,
}

/** Written with the settings since Fabricator became the default icon pack. */
const ICON_PACK_VERSION = 2

/**
 * Saving any setting saved the whole object, so a stored "lucide" from before
 * version 2 is the old default, not a choice. It moves to the new default,
 * which draws the same icons.
 */
export function resolveStoredIconLibrary(stored: {
  iconLibrary?: unknown
  iconPackVersion?: unknown
}): SiteIconLibrary {
  const library = ICON_LIBRARIES.find(
    ({ value }) => value === stored.iconLibrary
  )?.value
  if (!library) return DEFAULT_SITE_SETTINGS.iconLibrary
  return library === "lucide" && stored.iconPackVersion !== ICON_PACK_VERSION
    ? DEFAULT_SITE_SETTINGS.iconLibrary
    : library
}

/** Written with the settings since Squircle became the default shape. */
const SHAPE_VERSION = 2

/**
 * As with the icon pack, a stored Rounded from before version 2 is the old
 * default, not a choice, so it moves to Squircle.
 */
export function resolveStoredRadius(stored: {
  radius?: unknown
  shapeVersion?: unknown
}): SiteRadius {
  const radius = RADIUS_SHAPES.find((shape) => shape === stored.radius)
  if (!radius) return DEFAULT_SITE_SETTINGS.radius
  return radius === "rounded" && stored.shapeVersion !== SHAPE_VERSION
    ? DEFAULT_SITE_SETTINGS.radius
    : radius
}

const listeners = new Set<() => void>()
let current: SiteSettings | null = null

function read(): SiteSettings {
  if (current) return current
  let stored: Partial<SiteSettings> = {}
  try {
    stored = JSON.parse(
      localStorage.getItem(SITE_SETTINGS_STORAGE_KEY) ?? "{}"
    ) as Partial<SiteSettings>
  } catch {
    // Storage unavailable or malformed; fall back to defaults.
  }
  current = {
    sound:
      typeof stored.sound === "boolean"
        ? stored.sound
        : DEFAULT_SITE_SETTINGS.sound,
    iconLibrary: resolveStoredIconLibrary(stored),
    spinner: isSpinnerVariant(stored.spinner)
      ? stored.spinner
      : DEFAULT_SITE_SETTINGS.spinner,
    radius: resolveStoredRadius(stored),
    motion: MOTION_OPTIONS.some((speed) => speed.value === stored.motion)
      ? (stored.motion as SiteMotion)
      : DEFAULT_SITE_SETTINGS.motion,
    density: isDensityName(stored.density)
      ? stored.density
      : DEFAULT_SITE_SETTINGS.density,
    loader: isLoaderName(stored.loader)
      ? stored.loader
      : DEFAULT_SITE_SETTINGS.loader,
    surface: normalizeTint(stored.surface),
    colors: normalizeColors(stored.colors),
    font: isTypeface(stored.font) ? stored.font : DEFAULT_SITE_SETTINGS.font,
  }
  return current
}

function normalizeColors(value: unknown): Record<ColorRole, RoleColor> {
  const stored: Partial<Record<ColorRole, unknown>> =
    value && typeof value === "object" ? value : {}
  return {
    primary: normalizeRoleColor("primary", stored.primary),
    secondary: normalizeRoleColor("secondary", stored.secondary),
    info: normalizeRoleColor("info", stored.info),
    success: normalizeRoleColor("success", stored.success),
    warning: normalizeRoleColor("warning", stored.warning),
    destructive: normalizeRoleColor("destructive", stored.destructive),
  }
}

export function getSiteSettings() {
  return typeof window === "undefined" ? DEFAULT_SITE_SETTINGS : read()
}

export function setSiteSettings(patch: Partial<SiteSettings>) {
  current = { ...read(), ...patch }
  try {
    localStorage.setItem(
      SITE_SETTINGS_STORAGE_KEY,
      JSON.stringify({
        ...current,
        iconPackVersion: ICON_PACK_VERSION,
        shapeVersion: SHAPE_VERSION,
      })
    )
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  // Keep tabs in sync.
  const onStorage = (event: StorageEvent) => {
    if (event.key !== SITE_SETTINGS_STORAGE_KEY) return
    current = null
    listener()
  }
  window.addEventListener("storage", onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener("storage", onStorage)
  }
}

/** The current settings; the defaults during server rendering and hydration. */
export function useSiteSettings(): SiteSettings {
  return React.useSyncExternalStore(
    subscribe,
    read,
    () => DEFAULT_SITE_SETTINGS
  )
}

export function useSiteSetting<K extends keyof SiteSettings>(key: K) {
  const settings = useSiteSettings()
  const set = React.useCallback(
    (value: SiteSettings[K]) => setSiteSettings({ [key]: value }),
    [key]
  )
  return [settings[key], set] as const
}

/**
 * The settings as a theme (registry/fabricator/theme.ts), so the site puts its
 * look on the page the way FabricatorRoot does in an app.
 */
export function siteSettingsToTheme(settings: SiteSettings): Theme {
  return {
    ...DEFAULT_THEME,
    surface: settings.surface,
    colors: settings.colors,
    radius: settings.radius,
    motion: settings.motion,
    density: settings.density,
    loader: settings.loader,
    font: settings.font,
  }
}

/** Writes a theme's attributes and colour seeds on <html>, and clears the rest. */
export function applyTheme(theme: Theme) {
  const root = document.documentElement
  const attributes = getThemeAttributes(theme)
  for (const name of THEME_ATTRIBUTES) {
    const value = attributes[name]
    if (value === undefined) root.removeAttribute(name)
    else root.setAttribute(name, value)
  }
  const style = getThemeStyle(theme)
  for (const name of THEME_SEEDS) {
    const value = style[name]
    if (value === undefined) root.style.removeProperty(name)
    else root.style.setProperty(name, value)
  }
}

/**
 * Runs before paint (inlined in <head>) so the shape (resolveStoredRadius), motion
 * speed, density, loader, font, surface tint or colour role doesn't flash the defaults
 * first. It can't import, so it repeats what applyTheme writes for the stored
 * settings; a test holds the two to the same attributes and seeds.
 */
export const SITE_SETTINGS_SCRIPT = `try{var s=JSON.parse(localStorage.getItem(${JSON.stringify(
  SITE_SETTINGS_STORAGE_KEY
)})||"{}"),r=document.documentElement,d=r.dataset,t=s.surface,h=s.radius;if(h==="rounded"?s.shapeVersion!==${SHAPE_VERSION}:h!=="pill")h=${JSON.stringify(
  DEFAULT_SITE_SETTINGS.radius
)};if(h!=="rounded")d.shape=h;if(s.motion&&s.motion!=="default")d.motion=s.motion;if(s.density==="compact"||s.density==="spacious")d.density=s.density;if(s.loader==="blueprint")d.loader=s.loader;if(s.font==="geist"||s.font==="sf-pro"||s.font==="noto-sans")d.font=s.font;if(t&&isFinite(t.hue)&&t.chroma>0&&t.chroma<=${SURFACE_MAX_CHROMA}){r.style.setProperty("--surface-hue",t.hue);r.style.setProperty("--surface-chroma",t.chroma)}var c=s.colors||{},k=${JSON.stringify(
  COLOR_ROLES
)},D=${JSON.stringify(
  ROLE_DEFAULTS
)};for(var i=0;i<k.length;i++){var v=c[k[i]],o=D[k[i]];if(v&&isFinite(v.hue)&&isFinite(v.chroma)&&v.chroma>=0&&v.chroma<=0.4&&!(v.chroma===0&&o.chroma===0)&&!(v.hue===o.hue&&v.chroma===o.chroma)){r.style.setProperty("--"+k[i]+"-hue",v.hue);r.style.setProperty("--"+k[i]+"-chroma",v.chroma)}}}catch(e){}`
