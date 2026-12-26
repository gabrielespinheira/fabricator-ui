import * as React from "react"

// Relate's brand, scoped to this page: one blue for the main action, links and
// selections. Delete the style element and the page takes your project's look.
const THEME = `
.relate {
  --relate-blue: oklch(0.47 0.22 262);
  --primary: oklch(0.52 0.22 262);
  --primary-foreground: oklch(0.985 0 0);
  --primary-text: oklch(0.47 0.2 262);
  --primary-border: oklch(0.52 0.22 262 / 0.3);
}
.dark .relate {
  --relate-blue: oklch(0.47 0.22 262);
  --primary: oklch(0.74 0.13 262);
  --primary-foreground: oklch(0.205 0 0);
  --primary-text: oklch(0.85 0.07 262);
  --primary-border: oklch(0.74 0.13 262 / 0.32);
}
`

export function RelateTheme({ children }: { children: React.ReactNode }) {
  return (
    <div
      data-motion="smooth"
      className="relate isolate min-h-svh overflow-x-clip bg-background text-foreground"
    >
      <style href="relate-theme" precedence="medium">
        {THEME}
      </style>
      {children}
    </div>
  )
}
