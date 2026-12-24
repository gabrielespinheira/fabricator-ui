"use client"

import { Surface } from "@/styles/base-fabricator/lib/composite"

export function CompositeSurface({
  level = 5,
  shape = "squircle",
  padding = 2,
  invert = false,
}: {
  level?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8
  shape?: "rounded" | "squircle" | "pill"
  padding?: number
  invert?: boolean
} = {}) {
  return (
    <Surface
      level={1}
      invert={invert}
      shape={shape}
      padding={padding}
      gap={3}
      className="w-full max-w-80 text-center type-base font-medium"
    >
      Surface 1
      <Surface level={3} padding={padding} gap={3}>
        Surface 3
        <Surface level={level} justify="center" className="h-20">
          Surface {level}
        </Surface>
      </Surface>
    </Surface>
  )
}
