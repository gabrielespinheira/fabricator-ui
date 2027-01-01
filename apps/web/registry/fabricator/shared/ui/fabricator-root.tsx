"use client"

import * as React from "react"
import {
  DEFAULT_THEME,
  getThemeAttributes,
  getThemeStyle,
  mergeTheme,
  scopeTheme,
  type Theme,
  THEME_ATTRIBUTES,
  THEME_SEEDS,
  type ThemeInput,
  themeToString,
} from "@fabricator-ui/theme"
import { cn } from "cn"

import {
  type LabelSet,
  LocaleProvider,
} from "@/registry/bases/__base__/lib/locale"
import {
  isConnectionLite,
  type NetworkMode,
  subscribeToConnection,
} from "@/registry/bases/__base__/lib/network"
import {
  createScopeContainer,
  getSchemeClass,
  isInDark,
  PortalContainerContext,
} from "@/registry/bases/__base__/lib/portal-scope"
import {
  DensityContext,
  useDensity,
} from "@/registry/bases/__base__/ui/density"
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

type Scheme = "light" | "dark"

/** What a scope hands the ones inside it: the theme their popups start from. */
type ScopeValue = {
  attributes: Record<string, string>
  style: Record<string, string | undefined>
  scheme: Scheme | undefined
}

const PAGE_SCOPE: ScopeValue = { attributes: {}, style: {}, scheme: undefined }
const ScopeContext = React.createContext(PAGE_SCOPE)

const NO_PATCH: ThemeInput = {}
const DARK_QUERY = "(prefers-color-scheme: dark)"

function subscribeToSystem(onChange: () => void) {
  const query = window.matchMedia(DARK_QUERY)
  query.addEventListener("change", onChange)
  return () => query.removeEventListener("change", onChange)
}

function subscribeToPage(onChange: () => void) {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  })
  return () => observer.disconnect()
}

const subscribeToNothing = () => () => {}

/** Whether the system, or the page when a scope is in another window, is dark. */
function useIsDark(source: "system" | "page" | undefined) {
  return React.useSyncExternalStore(
    source === "system"
      ? subscribeToSystem
      : source === "page"
        ? subscribeToPage
        : subscribeToNothing,
    () =>
      source === "system"
        ? window.matchMedia(DARK_QUERY).matches
        : source === "page" && isInDark(document.documentElement),
    () => false
  )
}

/** The classes a scope's element and its popups' element share. */
function getScopeClassName(attributes: Record<string, string>) {
  const scheme = attributes["data-theme-scope"]
  return cn(
    scheme !== undefined && "text-foreground",
    scheme === "light" && "scheme-light",
    scheme === "dark" && "scheme-dark",
    attributes["data-font"] && "font-sans"
  )
}

/**
 * A theme for one part of the page, or for another window: everything inside
 * it, and every popup opened from it, draws with that theme. `useTheme` inside
 * reads and changes this part's theme alone. It adds no box of its own unless
 * it gets a `className` or a `style`.
 */
function FabricatorScope({
  theme: given = NO_PATCH,
  colorScheme,
  container: target,
  className,
  style,
  ref,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  /** What changes here: a patch over the theme around it, or a whole theme from `defineTheme`. */
  theme?: Theme | ThemeInput
  /** Light, dark or the system's. Leave it out to follow what is around it. */
  colorScheme?: ColorScheme
  /**
   * Where popups opened from here go. They go to the end of the page this is
   * in by default; `self` keeps them inside this element.
   */
  container?:
    | "self"
    | HTMLElement
    | ShadowRoot
    | React.RefObject<HTMLElement | ShadowRoot | null>
}) {
  const around = React.useContext(ThemeContext)?.theme ?? DEFAULT_THEME
  const outer = React.useContext(ScopeContext)
  const outerDensity = useDensity()
  const [scope, setScope] = React.useState<HTMLElement | null>(null)
  const attachScope = React.useCallback(
    (node: HTMLDivElement | null) => {
      setScope(node)
      if (typeof ref !== "function") {
        if (ref) ref.current = node
        return
      }
      const detach = ref(node)
      if (!detach) return
      return () => {
        setScope(null)
        detach()
      }
    },
    [ref]
  )

  const key = JSON.stringify(given)
  const [state, setState] = React.useState({ key, given, changes: NO_PATCH })
  // A new `theme` replaces whatever setTheme changed; the same values don't.
  if (state.key !== key) setState({ key, given, changes: NO_PATCH })

  // Another window has none of this page's theme, so it wears all of it.
  const isAway = scope !== null && scope.ownerDocument !== document
  const isDark = useIsDark(
    colorScheme === "system"
      ? "system"
      : isAway && !colorScheme && !outer.scheme
        ? "page"
        : undefined
  )
  const ownScheme: Scheme | undefined =
    colorScheme === "system" || (isAway && !colorScheme && !outer.scheme)
      ? isDark
        ? "dark"
        : "light"
      : colorScheme

  const { theme, value } = React.useMemo(() => {
    const patched =
      "colors" in state.given
        ? mergeTheme(state.given, state.changes)
        : { ...state.given, ...state.changes }
    const first = scopeTheme(around, patched)
    const scoped = isAway ? scopeTheme(around, first.theme) : first
    const scheme = ownScheme ?? outer.scheme
    const attributes: Record<string, string> = { ...scoped.attributes }
    // The colours are declared again where a seed or the scheme changes, and
    // the loader, which is drawn in them, with them.
    if (ownScheme || scoped.isRecolored) {
      attributes["data-theme-scope"] = scheme ?? ""
      attributes["data-loader"] = scoped.theme.loader
    }
    return {
      theme: scoped.theme,
      value: { attributes, style: { ...scoped.style }, scheme },
    }
  }, [around, isAway, outer.scheme, ownScheme, state.changes, state.given])

  // What a popup needs at the end of the page, where no scope is around it.
  const inner = React.useMemo<ScopeValue>(
    () => ({
      attributes: { ...outer.attributes, ...value.attributes },
      style: { ...outer.style, ...value.style },
      scheme: value.scheme,
    }),
    [outer, value]
  )

  const popups = React.useMemo(
    () =>
      scope &&
      createScopeContainer(scope, () =>
        target === "self"
          ? scope
          : target && "current" in target
            ? target.current
            : target
      ),
    [scope, target]
  )
  React.useLayoutEffect(() => {
    const scheme = inner.attributes["data-theme-scope"]
    popups?.wear({
      attributes: inner.attributes,
      style: inner.style,
      className: cn(
        getScopeClassName(inner.attributes),
        getSchemeClass(scheme)
      ),
    })
  }, [inner, popups])
  React.useLayoutEffect(() => () => popups?.remove(), [popups])

  const context = React.useMemo(
    () => ({
      theme,
      setTheme: (patch: ThemeInput) =>
        setState((current) => ({
          ...current,
          changes: { ...current.changes, ...patch },
        })),
    }),
    [theme]
  )
  return (
    <ThemeContext value={context}>
      <ScopeContext value={inner}>
        <PortalContainerContext value={popups}>
          <DensityContext
            value={
              value.attributes["data-density"] ? theme.density : outerDensity
            }
          >
            <div
              ref={attachScope}
              data-slot="fabricator-scope"
              {...value.attributes}
              className={cn(
                className === undefined && style === undefined && "contents",
                getScopeClassName(value.attributes),
                getSchemeClass(value.attributes["data-theme-scope"]),
                className
              )}
              style={{ ...value.style, ...style }}
              {...props}
            >
              {children}
            </div>
          </DensityContext>
        </PortalContainerContext>
      </ScopeContext>
    </ThemeContext>
  )
}

export { FabricatorRoot, FabricatorScope, useTheme }
