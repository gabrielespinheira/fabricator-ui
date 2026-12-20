// The App Shell playground (/app-shell): the options it offers, read from and
// written to the URL, so a configuration is a link.

import {
  createLoader,
  parseAsBoolean,
  parseAsStringLiteral,
  type inferParserType,
} from "nuqs/server"

import type {
  ShellOptionKey,
  ShellProject,
} from "@/registry/fabricator/app-shell-options"
import { getTrafficLights } from "@/registry/fabricator/shared/lib/desktop-window"
import type { AppShellWindow } from "@/styles/base-fabricator/ui/app-shell"

export {
  getHiddenShellOptions,
  getTabChoices,
  isPeekAvailable,
  SIDEBAR_COLLAPSE_CHOICES,
  SWITCHER_CHOICES,
  TAB_PLACEMENT_CHOICES,
  type ShellProject,
} from "@/registry/fabricator/app-shell-options"
export { getTrafficLights }

export const SIDEBAR_COLLAPSE = ["icon", "offcanvas", "none"] as const
export const SIDEBAR_PEEK = ["none", "hover", "click"] as const
export const SWITCHER_VARIANTS = ["menu", "command", "none"] as const
export const ACCOUNT_PLACEMENTS = ["footer", "header", "none"] as const
export const TAB_PLACEMENTS = ["none", "main", "titlebar"] as const
export const WINDOWS = ["web", "macos", "windows"] as const

/**
 * What the shell is set up with, and all the install writes down. Keys that
 * older links carry (`variant`, `breadcrumb`, `panel`, `bottomNav`…) aren't
 * read: those parts are added to a project when it needs them.
 */
export const playgroundParsers = {
  collapse: parseAsStringLiteral(SIDEBAR_COLLAPSE).withDefault("offcanvas"),
  peek: parseAsStringLiteral(SIDEBAR_PEEK).withDefault("none"),
  switcher: parseAsStringLiteral(SWITCHER_VARIANTS).withDefault("menu"),
  account: parseAsStringLiteral(ACCOUNT_PLACEMENTS).withDefault("footer"),
  tabs: parseAsStringLiteral(TAB_PLACEMENTS).withDefault("none"),
  window: parseAsStringLiteral(WINDOWS).withDefault("web"),
  fullscreen: parseAsBoolean.withDefault(false),
  glass: parseAsBoolean.withDefault(true),
}

export type PlaygroundOptions = inferParserType<typeof playgroundParsers>

/**
 * Parts a preview can show around the installed shell, which no option
 * installs: a page about panels opens one, an explorer keeps its status bar.
 */
export const previewPartParsers = {
  panel: parseAsBoolean.withDefault(false),
  status: parseAsBoolean.withDefault(false),
}

export type ShellPreviewParts = inferParserType<typeof previewPartParsers>

export const NO_PREVIEW_PARTS: ShellPreviewParts = {
  panel: false,
  status: false,
}

export const DEFAULT_PLAYGROUND_OPTIONS: PlaygroundOptions = createLoader(
  playgroundParsers
)(new URLSearchParams())

const OPTION_KEYS = Object.keys(DEFAULT_PLAYGROUND_OPTIONS).filter(
  (key): key is keyof PlaygroundOptions => key in playgroundParsers
)

/** How many options differ from the defaults (the Reset button's count). */
export function countChangedOptions(
  options: PlaygroundOptions,
  defaults: PlaygroundOptions = DEFAULT_PLAYGROUND_OPTIONS
) {
  return OPTION_KEYS.filter((key) => options[key] !== defaults[key]).length
}

/**
 * Where the tab strip goes. Tabs in the page are the header: it holds nothing
 * else until a project adds a breadcrumb or actions.
 */
export function getTabsPlacement(options: Pick<PlaygroundOptions, "tabs">) {
  return options.tabs === "main" ? "header" : options.tabs
}

/** The App Shell's own page shows every app but React Native, which has its own example. */
export const PLAYGROUND_PROJECT: ShellProject = {
  hasWeb: true,
  hasDesktop: true,
  hasMobile: false,
}

/** Every option reaches a web app. */
export const PLAYGROUND_HIDDEN_OPTIONS: ReadonlySet<ShellOptionKey> = new Set()

/** Says where an option applies, when some of a project's apps don't honour it. */
export function getShellOptionNotes({
  hasWeb,
  hasDesktop,
  hasMobile,
}: ShellProject): Partial<Record<ShellOptionKey, string>> {
  const isMixed = hasMobile && (hasWeb || hasDesktop)
  return {
    ...(isMixed ? { peek: "Web and desktop only." } : {}),
    ...(hasDesktop ? { glass: "macOS only." } : {}),
  }
}

export type PreviewSize = "browser" | "macos" | "windows" | "phone"

/**
 * What the preview draws for a project: its desktop window, else its browser,
 * else a phone for a React Native app.
 */
export function getPreviewSize({
  hasWeb,
  hasDesktop,
}: ShellProject): PreviewSize {
  if (hasDesktop) return "macos"
  if (hasWeb) return "browser"
  return "phone"
}

/**
 * The native window the shell lays out around (none on the web). Tauri keeps its
 * own title bar on Windows, and can't move the macOS lights after launch, so its
 * titlebar row stays tall.
 */
export function getPlaygroundWindow(
  options: PlaygroundOptions,
  runtime?: "electron" | "tauri"
): AppShellWindow | undefined {
  if (options.window === "macos") {
    return {
      controls: "macos",
      isFullscreen: options.fullscreen,
      trafficLights: getTrafficLights(
        options.tabs === "titlebar" && runtime !== "tauri"
      ),
      isTranslucent: options.glass,
    }
  }
  if (options.window === "windows" && runtime !== "tauri") {
    // A browser has no Window Controls Overlay to report the buttons'
    // width: three 46px buttons.
    return {
      controls: "overlay",
      isFullscreen: options.fullscreen,
      overlayWidth: 138,
      // A project's Electron app sets no material on Windows.
      isTranslucent: options.glass && !runtime,
    }
  }
  return undefined
}
