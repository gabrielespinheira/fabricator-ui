// The desktop example's shell options: the playground's, starting from the
// window the explorer has always been, read from and written to the URL.

import { createLoader, parseAsStringLiteral } from "nuqs"

import { EXPLORER_DEFAULTS, EXPLORER_PARTS } from "@/lib/component-explorer"

import {
  ACCOUNT_PLACEMENTS,
  playgroundParsers,
  SWITCHER_VARIANTS,
  TAB_PLACEMENTS,
  type PlaygroundOptions,
  type ShellPreviewParts,
} from "../../app-shell/_lib/options"

export const explorerParsers = {
  ...playgroundParsers,
  switcher: parseAsStringLiteral(SWITCHER_VARIANTS).withDefault(
    EXPLORER_DEFAULTS.switcher
  ),
  account: parseAsStringLiteral(ACCOUNT_PLACEMENTS).withDefault(
    EXPLORER_DEFAULTS.account
  ),
  tabs: parseAsStringLiteral(TAB_PLACEMENTS).withDefault(
    EXPLORER_DEFAULTS.tabs
  ),
}

export const DEFAULT_EXPLORER_OPTIONS: PlaygroundOptions = createLoader(
  explorerParsers
)(new URLSearchParams())

/**
 * The options this shell doesn't offer: the real window decides the runtime
 * and fullscreen (and whether there is glass at all).
 */
export function getHiddenExplorerOptions({
  hasGlass,
}: {
  hasGlass: boolean
}): ReadonlySet<keyof PlaygroundOptions> {
  return new Set<keyof PlaygroundOptions>([
    "window",
    "fullscreen",
    ...(hasGlass ? [] : (["glass"] as const)),
  ])
}

/** The explorer keeps a details panel beside each component and a status bar. */
export const DESKTOP_EXPLORER_PARTS: ShellPreviewParts = EXPLORER_PARTS

/** Documentation has one routed page: no tabs and no panel, the status bar stays. */
export function getDocsExplorerOptions(
  options: PlaygroundOptions
): PlaygroundOptions {
  return { ...options, tabs: "none" }
}

export const DOCS_EXPLORER_PARTS: ShellPreviewParts = {
  panel: false,
  status: true,
}
