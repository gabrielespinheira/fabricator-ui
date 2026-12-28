import {
  createContext,
  createElement,
  type ReactNode,
  useContext,
  useMemo,
} from "react"
import { useColorScheme } from "react-native"

import type { IconWeight } from "./generated/runtime/types.js"

/** Fabricator's `--foreground` in each scheme: React Native has no colour inheritance. */
export const FOREGROUND = { light: "#171717", dark: "#f5f5f5" } as const

export type ColorScheme = "light" | "dark"

export type IconDefaults = {
  color?: string
  size?: number
  strokeWidth?: number
  absoluteStrokeWidth?: boolean
  /**
   * The style icons from `/themed` draw: outline, fill or duotone. An icon
   * imported from another entry keeps the style it was imported in.
   */
  variant?: IconWeight
  /** Overrides the device scheme, for apps that pick their own theme. */
  colorScheme?: ColorScheme
}

export type ResolvedIconDefaults = IconDefaults & {
  colorScheme: ColorScheme
  foreground: string
}

/** The defaults an icon draws with: the scheme settled, and the colour for it. */
export function resolveIconDefaults(
  defaults: IconDefaults,
  deviceScheme: ColorScheme
): ResolvedIconDefaults {
  const colorScheme = defaults.colorScheme ?? deviceScheme
  return {
    ...defaults,
    colorScheme,
    foreground: defaults.color ?? FOREGROUND[colorScheme],
  }
}

// What an icon outside every provider draws with, built once.
const DEVICE_DEFAULTS = {
  light: resolveIconDefaults({}, "light"),
  dark: resolveIconDefaults({}, "dark"),
}

const IconContext = createContext<ResolvedIconDefaults | null>(null)

function useDeviceScheme(): ColorScheme {
  return useColorScheme() === "dark" ? "dark" : "light"
}

/** Sets default props for every icon below it. */
export function IconProvider({
  children,
  ...defaults
}: IconDefaults & { children?: ReactNode }) {
  const parent = useContext(IconContext)
  const deviceScheme = useDeviceScheme()
  // A prop passed as undefined resets the parent's default, so which props
  // were passed counts as much as their values.
  const passed = Object.keys(defaults).join(" ")
  const {
    color,
    size,
    strokeWidth,
    absoluteStrokeWidth,
    variant,
    colorScheme,
  } = defaults
  // One value until a default changes: a new object here re-renders every icon
  // below, each time the control around them renders.
  const value = useMemo(() => {
    const patch: IconDefaults = {}
    const keys = passed ? passed.split(" ") : []
    if (keys.includes("color")) patch.color = color
    if (keys.includes("size")) patch.size = size
    if (keys.includes("strokeWidth")) patch.strokeWidth = strokeWidth
    if (keys.includes("absoluteStrokeWidth"))
      patch.absoluteStrokeWidth = absoluteStrokeWidth
    if (keys.includes("variant")) patch.variant = variant
    if (keys.includes("colorScheme")) patch.colorScheme = colorScheme
    // The parent's scheme is already the device's when it set none, and its
    // foreground is worked out again here.
    return resolveIconDefaults({ ...parent, ...patch }, deviceScheme)
  }, [
    parent,
    deviceScheme,
    passed,
    color,
    size,
    strokeWidth,
    absoluteStrokeWidth,
    variant,
    colorScheme,
  ])
  return createElement(IconContext.Provider, { value }, children)
}

/** The provider's defaults, with the colour scheme resolved. */
export function useIconDefaults(): ResolvedIconDefaults {
  const provided = useContext(IconContext)
  const deviceScheme = useDeviceScheme()
  return provided ?? DEVICE_DEFAULTS[deviceScheme]
}
