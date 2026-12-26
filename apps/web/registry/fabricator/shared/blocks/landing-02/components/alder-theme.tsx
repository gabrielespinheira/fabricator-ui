import * as React from "react"

// Alder's brand, scoped to this page: a deep forest green on paper with a
// trace of the same green. Delete the style element and the page takes your
// project's look.
const THEME = `
.alder {
  --alder-ink: oklch(0.27 0.055 162);
  --alder-lime: oklch(0.9 0.15 125);
  --primary: oklch(0.36 0.075 160);
  --primary-foreground: oklch(0.985 0.01 150);
  --primary-text: oklch(0.41 0.08 160);
  --primary-border: oklch(0.36 0.075 160 / 0.3);
  --background: oklch(0.982 0.005 150);
  --muted: oklch(0.953 0.009 150);
  --muted-foreground: oklch(0.47 0.015 160);
  --chart-series-1: oklch(0.36 0.075 160);
  --chart-series-2: oklch(0.63 0.16 138);
  --chart-series-3: oklch(0.6 0.1 205);
}
.dark .alder {
  --alder-ink: oklch(0.29 0.05 162);
  --primary: oklch(0.86 0.14 128);
  --primary-foreground: oklch(0.22 0.04 160);
  --primary-text: oklch(0.88 0.11 128);
  --primary-border: oklch(0.86 0.14 128 / 0.32);
  --background: oklch(0.195 0.016 160);
  --surface-1: oklch(0.195 0.016 160);
  --surface-2: oklch(0.225 0.017 160);
  --surface-3: oklch(0.25 0.018 160);
  --surface-4: oklch(0.28 0.018 160);
  --surface-5: oklch(0.31 0.018 160);
  --card: oklch(0.25 0.018 160);
  --popover: oklch(0.25 0.018 160);
  --muted: oklch(0.235 0.017 160);
  --muted-foreground: oklch(0.79 0.012 150);
  --chart-series-1: oklch(0.93 0.05 140);
  --chart-series-2: oklch(0.8 0.17 132);
  --chart-series-3: oklch(0.68 0.1 205);
}
`

export function AlderTheme({ children }: { children: React.ReactNode }) {
  return (
    <div
      data-motion="smooth"
      className="alder isolate min-h-svh overflow-x-clip bg-background text-foreground"
    >
      <style href="alder-theme" precedence="medium">
        {THEME}
      </style>
      {children}
    </div>
  )
}
