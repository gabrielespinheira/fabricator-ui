import * as React from "react"

// Detour's brand, scoped to this page: the yellow of a Lisbon tram, with near
// black on it. Delete the style element and the page takes your project's look.
const THEME = `
.detour {
  --primary: oklch(0.85 0.17 88);
  --primary-foreground: oklch(0.23 0.04 80);
  --primary-text: oklch(0.47 0.1 75);
  --primary-border: oklch(0.75 0.15 88 / 0.5);
  --background: oklch(1 0 0);
  --foreground: oklch(0.22 0.015 70);
}
.dark .detour {
  --primary-text: oklch(0.88 0.13 88);
  --background: oklch(0.19 0.008 70);
  --foreground: oklch(0.97 0.004 80);
}
.detour-rain {
  background:
    repeating-linear-gradient(102deg, transparent 0 13px, oklch(1 0 0 / 0.32) 13px 14px, transparent 14px 37px),
    oklch(0.72 0.03 240 / 0.62);
  background-size: 200% 200%, auto;
}
`

export function DetourTheme({ children }: { children: React.ReactNode }) {
  return (
    <div
      data-motion="smooth"
      data-radius="xlarge"
      className="detour isolate min-h-svh overflow-x-clip bg-background text-foreground"
    >
      <style href="detour-theme" precedence="medium">
        {THEME}
      </style>
      {children}
    </div>
  )
}
