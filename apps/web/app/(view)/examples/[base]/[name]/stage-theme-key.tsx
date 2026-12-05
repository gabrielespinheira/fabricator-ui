"use client"

import * as React from "react"
import { useTheme } from "next-themes"

/**
 * The key a film presses to cut to the other theme. The site's own `d`
 * shortcut ignores keys typed into fields, and a film's component often
 * holds focus at the cut (a slider thumb, an input it just typed into).
 */
const STAGE_THEME_KEY = "F8"

export function StageThemeKey() {
  const { resolvedTheme, setTheme } = useTheme()

  React.useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.key !== STAGE_THEME_KEY) return
      event.preventDefault()
      setTheme(resolvedTheme === "dark" ? "light" : "dark")
    }
    document.addEventListener("keydown", down)
    return () => document.removeEventListener("keydown", down)
  }, [resolvedTheme, setTheme])

  return null
}
