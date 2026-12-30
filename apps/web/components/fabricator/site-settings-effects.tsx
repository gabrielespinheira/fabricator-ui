"use client"

import * as React from "react"

import { readPreviewTheme, withPreviewTheme } from "@/lib/preview-theme"
import {
  applyTheme,
  siteSettingsToTheme,
  useSiteSettings,
} from "@/lib/site-settings"
import type { Theme } from "@/registry/fabricator/theme"
import { SoundEffects } from "@/styles/base-fabricator/components/sound-effects"

/** Applies the website settings that live outside React's tree. */
export function SiteSettingsEffects() {
  const settings = useSiteSettings()
  const theme = siteSettingsToTheme(settings)
  // The theme's text form changes only when something it writes does.
  const themeKey = JSON.stringify(theme)

  // Shape, density, motion, loader, spinner, font and colours, as an app's
  // FabricatorRoot writes them (contract 11). A block's preview keeps the
  // theme it's drawn in.
  React.useEffect(() => {
    const own: Theme = JSON.parse(themeKey)
    const preview = readPreviewTheme()
    applyTheme(preview ? withPreviewTheme(own, preview) : own)
  }, [themeKey])

  // Every component on the site plays its sounds through one listener.
  return <SoundEffects enabled={settings.sound} />
}
