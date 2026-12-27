// The CLI commands the setup cards show: what installs the selected settings
// and what installs the shell with its selected options.

import {
  type SiteIconLibrary,
  type SiteSettings,
  siteSettingsToTheme,
} from "@/lib/site-settings"
import {
  DEFAULT_ICON_STYLE,
  type IconStyle,
} from "@/registry/fabricator/icon-style"
import type { SpinnerVariant } from "@/registry/fabricator/shared/lib/spinner-model"
import type { AppShellWindow } from "@/styles/base-fabricator/ui/app-shell"
import {
  buildSetupCommand,
  CLI,
  DEFAULT_SETUP,
  forPackageManager,
  type PackageManager,
} from "@/app/(app)/(create)/lib/setup"

import { buildAppShellInstallUrl } from "./app-shell-source"
import type { PlaygroundOptions, WINDOWS } from "./options"

type CommandContext = {
  siteUrl: string
  packageManager: PackageManager
  /** The site's Icons setting. */
  iconLibrary?: SiteIconLibrary
  spinner?: SpinnerVariant
  iconStyle?: IconStyle
}

/**
 * Installs the shell with these choices. Naming `app-shell` as well as the URL
 * makes the CLI add the `@fabricator` registry the URL's dependencies need.
 */
export function buildAppShellCommand(
  options: PlaygroundOptions,
  {
    siteUrl,
    packageManager,
    iconLibrary = "fabricator",
    spinner = "orbit",
    iconStyle = DEFAULT_ICON_STYLE,
  }: CommandContext
) {
  const url = new URL(buildAppShellInstallUrl(options, siteUrl, iconLibrary))
  if (spinner !== "orbit") url.searchParams.set("spinner", spinner)
  if (iconStyle !== DEFAULT_ICON_STYLE && iconLibrary === "fabricator")
    url.searchParams.set("iconStyle", iconStyle)
  return forPackageManager(`${CLI} add app-shell "${url}"`, packageManager)
}

/**
 * Sets a project up with these settings: the look, the icons and the sounds.
 * The package draws Fabricator's icons, so others copy components in.
 */
export function buildSettingsCommands(
  settings: SiteSettings,
  packageManager: PackageManager
) {
  return [
    buildSetupCommand(
      {
        ...DEFAULT_SETUP,
        distribution: "package",
        appShell: false,
        project: "existing",
        sound: settings.sound,
        iconLibrary: settings.iconLibrary,
        look: siteSettingsToTheme(settings),
      },
      packageManager
    ),
  ]
}

/** The Window option a real window stands for. */
export function getWindowOption(
  shellWindow: AppShellWindow | undefined
): (typeof WINDOWS)[number] {
  if (shellWindow?.controls === "macos") return "macos"
  if (shellWindow?.controls === "overlay") return "windows"
  return "web"
}
