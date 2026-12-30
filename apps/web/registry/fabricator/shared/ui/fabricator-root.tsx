"use client"

import * as React from "react"
import {
  DEFAULT_THEME,
  getThemeAttributes,
  getThemeStyle,
  mergeTheme,
  type Theme,
  THEME_ATTRIBUTES,
  THEME_SEEDS,
  type ThemeInput,
  themeToString,
} from "@fabricator-ui/theme"

import {
  type LabelSet,
  LocaleProvider,
} from "@/registry/bases/__base__/lib/locale"
import {
  isConnectionLite,
  type NetworkMode,
  subscribeToConnection,
} from "@/registry/bases/__base__/lib/network"
import { TooltipProvider } from "@/registry/bases/__base__/ui/tooltip"

type ColorScheme = "light" | "dark" | "system"

const ThemeContext = React.createContext<{
  theme: Theme
  setTheme: (patch: ThemeInput) => void
} | null>(null)

/** The theme in use, and `setTheme` to change part of it; what a patch leaves out keeps its value. */
function useTheme() {
  const context = React.useContext(ThemeContext)
  if (!context) throw new Error("useTheme must be used inside FabricatorRoot.")
  return context
}

/** Resolves the page surface to a concrete CSS colour for a PWA's theme-color meta tag. */
function syncThemeColorMeta() {
  const meta = document.querySelector<HTMLMetaElement>(
    'meta[name="theme-color"]:not([media])'
  )
  if (!meta) return
  const probe = document.createElement("span")
  probe.style.color = "var(--surface-1, var(--background))"
  probe.style.display = "none"
  document.documentElement.appendChild(probe)
  const resolved = window.getComputedStyle(probe).color.trim()
  probe.remove()
  if (!resolved) return
  const canvas = document.createElement("canvas")
  canvas.width = 1
  canvas.height = 1
  const context = canvas.getContext("2d")
  if (context) {
    context.fillStyle = resolved
    context.fillRect(0, 0, 1, 1)
    const pixel = context.getImageData(0, 0, 1, 1).data
    const r = pixel[0] ?? 0
    const g = pixel[1] ?? 0
    const b = pixel[2] ?? 0
    const hex = `#${[r, g, b].map((channel) => channel.toString(16).padStart(2, "0")).join("")}`
    meta.content = hex
    return
  }
  meta.content = resolved
}

/** The theme's attributes and colour seeds on <html>, so popups in portals follow it too. */
function writeTheme(theme: Theme) {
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
  syncThemeColorMeta()
}

function useColorScheme(colorScheme: ColorScheme | undefined) {
  React.useLayoutEffect(() => {
    const root = document.documentElement
    if (!colorScheme) {
      if (!document.querySelector('meta[name="theme-color"]:not([media])'))
        return
      const observer = new MutationObserver(syncThemeColorMeta)
      observer.observe(root, { attributes: true, attributeFilter: ["class"] })
      return () => observer.disconnect()
    }
    if (colorScheme !== "system") {
      root.classList.toggle("dark", colorScheme === "dark")
      syncThemeColorMeta()
      return
    }
    const query = window.matchMedia("(prefers-color-scheme: dark)")
    const update = () => {
      root.classList.toggle("dark", query.matches)
      syncThemeColorMeta()
    }
    update()
    query.addEventListener("change", update)
    return () => query.removeEventListener("change", update)
  }, [colorScheme])
}

/**
 * The network mode on <html>, for the components and the app's own CSS. `auto`
 * follows the connection where the browser reports one, and otherwise leaves
 * what the server wrote from the `Save-Data` header.
 */
function useNetworkMode(mode: NetworkMode) {
  React.useLayoutEffect(() => {
    const root = document.documentElement
    if (mode !== "auto") {
      root.setAttribute("data-network", mode)
      return () => root.removeAttribute("data-network")
    }
    return subscribeToConnection((connection) =>
      root.setAttribute(
        "data-network",
        isConnectionLite(connection) ? "lite" : "full"
      )
    )
  }, [mode])
}

/**
 * Wraps the app once: the theme on the page, light and dark, and the providers
 * the components share. Server-render `getThemeAttributes(theme)` on <html> to
 * paint the theme before this runs.
 */
function FabricatorRoot({
  theme: initialTheme = DEFAULT_THEME,
  colorScheme,
  network = "auto",
  locale,
  labels,
  children,
}: {
  /** From `defineTheme` in fabricator.theme.ts. */
  theme?: Theme
  /** Light, dark or the system's. Leave it out to set the `dark` class yourself. */
  colorScheme?: ColorScheme
  /**
   * Whether to spare the connection: `lite` fetches no media until it is
   * asked for and stops decorative loops. `auto` follows the browser's data saver
   * and connection speed.
   */
  network?: NetworkMode
  /** A BCP 47 tag for every date, number and time: "pt-BR". */
  locale?: string
  /** Words by component, in another language: `translate(EVENT_CALENDAR_LABELS, {…})`. */
  labels?: readonly LabelSet[]
  children?: React.ReactNode
}) {
  const key = themeToString(initialTheme)
  const [state, setState] = React.useState({ key, theme: initialTheme })
  // A new `theme` replaces whatever setTheme patched; the same values don't.
  const theme = state.key === key ? state.theme : initialTheme
  if (state.key !== key) setState({ key, theme: initialTheme })

  React.useLayoutEffect(() => writeTheme(theme), [theme])
  useColorScheme(colorScheme)
  useNetworkMode(network)

  const value = React.useMemo(
    () => ({
      theme,
      setTheme: (patch: ThemeInput) =>
        setState((current) => ({
          ...current,
          theme: mergeTheme(current.theme, patch),
        })),
    }),
    [theme]
  )
  return (
    <ThemeContext value={value}>
      <LocaleProvider locale={locale} labels={labels}>
        <TooltipProvider>{children}</TooltipProvider>
      </LocaleProvider>
    </ThemeContext>
  )
}

export { FabricatorRoot, useTheme }
