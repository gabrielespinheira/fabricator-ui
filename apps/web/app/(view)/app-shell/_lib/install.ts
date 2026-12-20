// The CLI commands the setup cards show: what installs the selected settings
// and what installs the shell with its selected options.

import type { SiteIconLibrary, SiteSettings } from "@/lib/site-settings"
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
}

/**
 * Installs the shell with these choices. Naming `app-shell` as well as the URL
 * makes the CLI add the `@fabricator` registry the URL's dependencies need.
 */
export function buildAppShellCommand(
  options: PlaygroundOptions,
  { siteUrl, packageManager, iconLibrary, spinner = "orbit" }: CommandContext
) {
  const url = new URL(buildAppShellInstallUrl(options, siteUrl, iconLibrary))
  if (spinner !== "orbit") url.searchParams.set("spinner", spinner)
  return forPackageManager(`${CLI} add app-shell "${url}"`, packageManager)
}

/**
 * Sets a project up with these settings: the look, the icons and the sounds.
 * The package draws Fabricator's icons and spinner, so another of either
 * copies components in.
 */
export function buildSettingsCommands(
  settings: SiteSettings,
  packageManager: PackageManager
) {
  const isSourceOnly =
    settings.iconLibrary !== DEFAULT_SETUP.iconLibrary ||
    settings.spinner !== DEFAULT_SETUP.spinner
  return [
    buildSetupCommand(
      {
        ...DEFAULT_SETUP,
        distribution: isSourceOnly ? "source" : "package",
        appShell: false,
        project: "existing",
        sound: settings.sound,
        iconLibrary: settings.iconLibrary,
        spinner: settings.spinner,
        look: {
          surface: settings.surface,
          colors: settings.colors,
          radius: settings.radius,
          motion: settings.motion,
          density: settings.density,
          loader: settings.loader,
          font: settings.font,
        },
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
