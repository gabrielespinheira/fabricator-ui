"use client"

import { useTheme } from "next-themes"

import { THEME_TOGGLE_STARTS } from "@/styles/base-fabricator/lib/theme-toggle-model"
import { ThemeToggle } from "@/styles/base-fabricator/ui/theme-toggle"

export function ThemeToggleOrigins() {
  const { resolvedTheme, setTheme } = useTheme()
  const theme =
    resolvedTheme === "dark" || resolvedTheme === "light"
      ? resolvedTheme
      : undefined
  return (
    <div className="grid grid-cols-2 gap-x-(--density-gap-32) gap-y-(--density-gap-24) py-6 sm:grid-cols-3">
      {THEME_TOGGLE_STARTS.map((start) => (
        <div
          key={start}
          className="flex flex-col items-center gap-(--density-gap-12)"
        >
          <ThemeToggle
            theme={theme}
            onThemeChange={setTheme}
            transition="circle"
            blur
            start={start}
            buttonVariant="secondary"
            aria-label={`Reveal from ${start.replaceAll("-", " ")}`}
          />
          <span className="type-xs text-muted-foreground capitalize">
            {start.replaceAll("-", " ")}
          </span>
        </div>
      ))}
    </div>
  )
}
