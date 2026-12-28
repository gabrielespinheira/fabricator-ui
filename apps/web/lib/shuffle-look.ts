import { shuffleTheme } from "@/lib/shuffle-theme"
import { ICON_LIBRARIES, type SiteSettings } from "@/lib/site-settings"

type Mode = "light" | "dark"

const OTHER_PACKS = ICON_LIBRARIES.filter(({ value }) => value !== "fabricator")

/** Only someone who picked another pack gets a new one. Fabricator Icons
 * stay on Fabricator, in another style. */
export function shuffleLook(
  settings: SiteSettings,
  _mode: Mode,
  { random = Math.random }: { random?: () => number } = {}
): { settings: Partial<SiteSettings>; mode: Mode } {
  const { mode, iconStyle, ...next } = shuffleTheme(settings, random)
  if (settings.iconLibrary === "fabricator") {
    return { settings: { ...next, iconStyle }, mode }
  }
  const others = OTHER_PACKS.filter(
    ({ value }) => value !== settings.iconLibrary
  )
  const iconLibrary =
    others[Math.floor(random() * others.length)]?.value ?? settings.iconLibrary
  return { settings: { ...next, iconLibrary }, mode }
}
