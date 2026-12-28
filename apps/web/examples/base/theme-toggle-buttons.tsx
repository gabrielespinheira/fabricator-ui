"use client"

import { useTheme } from "next-themes"

import { ThemeToggle } from "@/styles/base-fabricator/ui/theme-toggle"

export function ThemeToggleButtons() {
  const { resolvedTheme, setTheme } = useTheme()
  const theme =
    resolvedTheme === "dark" || resolvedTheme === "light"
      ? resolvedTheme
      : undefined
  return (
    <div className="flex flex-col items-center gap-(--density-gap-24) py-6">
      <div className="flex items-center gap-(--density-gap-16)">
        {(
          [
            "default",
            "outline",
            "secondary",
            "ghost",
            "destructive",
            "link",
          ] as const
        ).map((buttonVariant) => (
          <ThemeToggle
            key={buttonVariant}
            theme={theme}
            onThemeChange={setTheme}
            buttonVariant={buttonVariant}
            aria-label={`${buttonVariant} theme button`}
          />
        ))}
      </div>
      <div className="flex items-center gap-(--density-gap-16)">
        {(["icon-xs", "icon-sm", "icon", "icon-lg"] as const).map((size) => (
          <ThemeToggle
            key={size}
            theme={theme}
            onThemeChange={setTheme}
            size={size}
            buttonVariant="outline"
            aria-label={`${size} theme button`}
          />
        ))}
        <ThemeToggle
          theme={theme}
          onThemeChange={setTheme}
          disabled
          buttonVariant="outline"
          aria-label="Theme switching disabled"
        />
      </div>
    </div>
  )
}
