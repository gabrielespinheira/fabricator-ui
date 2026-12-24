"use client"

import * as React from "react"

import {
  applyTheme,
  siteSettingsToTheme,
  useSiteSettings,
} from "@/lib/site-settings"
import { getSpinnerVariables } from "@/registry/fabricator/shared/lib/spinner-model"
import { SoundEffects } from "@/styles/base-fabricator/components/sound-effects"

/** Applies the website settings that live outside React's tree. */
export function SiteSettingsEffects() {
  const settings = useSiteSettings()
  const { sound, spinner } = settings
  const theme = siteSettingsToTheme(settings)
  // The theme's text form changes only when something it writes does.
  const themeKey = JSON.stringify(theme)

  // Shape, density, motion, loader, font and colours, as an app's
  // FabricatorRoot writes them (contract 11).
  React.useEffect(() => {
    applyTheme(JSON.parse(themeKey))
  }, [themeKey])

  React.useEffect(() => {
    for (const [key, value] of Object.entries(getSpinnerVariables(spinner))) {
      document.documentElement.style.setProperty(key, value)
    }
  }, [spinner])

  // Every component on the site plays its sounds through one listener.
  return <SoundEffects enabled={sound} />
}
