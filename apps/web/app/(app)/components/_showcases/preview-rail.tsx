"use client"

import * as React from "react"

import { PreviewRail } from "@/styles/base-fabricator/ui/preview-rail"

const SECTIONS = [
  {
    value: "introduction",
    label: "Introduction",
    description: "What the library is and who it's for.",
  },
  {
    value: "installation",
    label: "Installation",
    description: "Add the CLI and set up your first project.",
  },
  {
    value: "theming",
    label: "Theming",
    description: "Colours, radius and fonts from one look.",
  },
  {
    value: "density",
    label: "Density",
    description: "Compact, default and spacious sizes per region.",
  },
  {
    value: "motion",
    label: "Motion",
    description: "Four speeds that retime every animation.",
  },
  {
    value: "components",
    label: "Components",
    description: "Every control, surface and layout piece.",
  },
  {
    value: "icons",
    label: "Icons",
    description: "Outline, duotone, brand and file icons.",
  },
  {
    value: "react-native",
    label: "React Native",
    description: "The same components on iOS and Android.",
  },
]

// The rail beside the page it navigates: point at a tick to preview a
// section, pick one and the page follows.
export function PreviewRailShowcase() {
  const [value, setValue] = React.useState("components")
  const section = SECTIONS.find((item) => item.value === value) ?? SECTIONS[0]

  return (
    <div className="flex w-full max-w-sm items-center gap-6">
      <PreviewRail
        items={SECTIONS}
        value={value}
        onValueChange={setValue}
        aria-label="Documentation"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <span className="text-xs text-muted-foreground tabular-nums">
          {SECTIONS.indexOf(section) + 1} of {SECTIONS.length}
        </span>
        <h3 className="text-xl font-semibold tracking-tight">
          {section.label}
        </h3>
        <p className="text-sm text-muted-foreground">{section.description}</p>
        <div aria-hidden className="mt-2 flex flex-col gap-2">
          <span className="h-2 w-full rounded-full bg-muted" />
          <span className="h-2 w-11/12 rounded-full bg-muted" />
          <span className="h-2 w-4/5 rounded-full bg-muted" />
        </div>
      </div>
    </div>
  )
}
