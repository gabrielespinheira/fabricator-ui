// What the App Shell card offers: the website's options under the website's
// names, so the card's install command is the website's too. A test in apps/web
// reads the command back through the endpoint's own parsers.

import { EXPLORER_DEFAULTS } from "@/lib/component-explorer"
import {
  getHiddenShellOptions,
  type ShellOptionKey,
  type ShellOptionValues,
  type ShellProject,
} from "@/registry/fabricator/app-shell-options"

export type ShellOptions = ShellOptionValues

/** A React Native project: the sections and rows the card shows follow from it. */
export const NATIVE_PROJECT: ShellProject = {
  hasWeb: false,
  hasDesktop: false,
  hasMobile: true,
}

/** Left out: Peek (nothing hovers) and Window (the system owns it). */
export const NATIVE_HIDDEN_OPTIONS = getHiddenShellOptions(NATIVE_PROJECT)

/**
 * What this card leaves out on this device: the same on phones and tablets.
 * On a phone the primary action joins the bottom bar.
 */
export function getNativeHiddenOptions(_device: {
  isPhone: boolean
}): ReadonlySet<ShellOptionKey> {
  return NATIVE_HIDDEN_OPTIONS
}

const SITE_URL = "https://fabricator.sharphaw.com"

const WEBSITE_DEFAULTS: ShellOptions = {
  variant: "inset",
  collapse: "offcanvas",
  peek: "none",
  mobileSidebar: "drawer",
  switcher: "menu",
  account: "footer",
  reorder: true,
  customize: false,
  tabs: "none",
  contentSize: "md",
  breadcrumb: true,
  actions: true,
  status: false,
  bottomNav: true,
  panel: false,
  panelMobile: "drawer",
  window: "web",
  fullscreen: false,
  glass: true,
}

function getOptionKeys(options: ShellOptions) {
  return Object.keys(WEBSITE_DEFAULTS).filter(
    (key): key is keyof ShellOptions => key in options
  )
}

/** The desktop example's shell, for an app: the same bottom bar as the web. */
export function getDefaultShellOptions(): ShellOptions {
  return { ...WEBSITE_DEFAULTS, ...EXPLORER_DEFAULTS, bottomNav: true }
}

/** How many options differ from the defaults (the Reset button's count). */
export function countChangedOptions(
  options: ShellOptions,
  defaults: ShellOptions
) {
  return getOptionKeys(options).filter((key) => options[key] !== defaults[key])
    .length
}

/**
 * Installs the shell with these choices. Naming `app-shell` as well as the URL
 * makes the CLI add the `@fabricator` registry the URL's dependencies need.
 */
export function buildInstallCommand(options: ShellOptions) {
  const params = new URLSearchParams()
  // A switched-off part's choice wouldn't change the file.
  const installed: ShellOptions = {
    ...options,
    panelMobile: options.panel
      ? options.panelMobile
      : WEBSITE_DEFAULTS.panelMobile,
  }
  for (const key of getOptionKeys(installed)) {
    if (installed[key] !== WEBSITE_DEFAULTS[key]) {
      params.set(key, String(installed[key]))
    }
  }
  params.set("platform", "native")
  return `npx fabricator-ui@latest add app-shell "${SITE_URL}/init/app-shell?${params}"`
}
