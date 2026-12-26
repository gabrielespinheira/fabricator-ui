import * as React from "react"

import { Scroll } from "@/styles/base-fabricator/ui/scroll-area"

const palettes = [
  {
    name: "Persimmon",
    colors: ["#FFE4BA", "#FFB568", "#F57037", "#C03927", "#71202B"],
  },
  {
    name: "Lagoon",
    colors: ["#D8F7D6", "#85DFC2", "#2AB1A1", "#127983", "#153753"],
  },
  {
    name: "Wisteria",
    colors: ["#F5DAFC", "#CEADFA", "#9B7CF5", "#6842C4", "#30265F"],
  },
  {
    name: "Moss",
    colors: ["#F3F4BF", "#C0D673", "#82AA57", "#447152", "#1C4438"],
  },
  {
    name: "Berry",
    colors: ["#FFDDDC", "#FEA6A7", "#E76480", "#A52862", "#47163A"],
  },
]

export function ScrollAreaHorizontalDemo() {
  return (
    <Scroll
      horizontal
      fade="blur"
      aria-label="Ink palettes"
      className="w-full max-w-96 rounded-xl bg-surface-3 shadow-surface-3"
    >
      <div className="flex w-max gap-(--density-gap-16) p-4">
        {palettes.map(({ name, colors }) => (
          <figure key={name}>
            <div className="flex h-40 w-32 flex-col overflow-hidden rounded-md">
              {colors.map((color) => (
                <div
                  key={color}
                  className="flex-1"
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
            <figcaption className="pt-2 type-sm font-medium">{name}</figcaption>
          </figure>
        ))}
      </div>
    </Scroll>
  )
}
