"use client"

import * as React from "react"

import { Scroll } from "@/styles/base-fabricator/ui/scroll-area"
import { Switch } from "@/styles/base-fabricator/ui/switch"

const inks = [
  ["Vermilion", "#EE5137"],
  ["Tangerine", "#FF8D38"],
  ["Marigold", "#F8BD38"],
  ["Citron", "#C2D84B"],
  ["Fern", "#58B879"],
  ["Lagoon", "#24AAAA"],
  ["Cerulean", "#329AD6"],
  ["Cobalt", "#4266DB"],
  ["Iris", "#7965CF"],
  ["Orchid", "#BC69C5"],
  ["Rose", "#E96189"],
  ["Carmine", "#C9314B"],
]

export function ScrollAreaControls() {
  const id = React.useId()
  const [fade, setFade] = React.useState(true)
  const [smooth, setSmooth] = React.useState(true)
  const [scrollbar, setScrollbar] = React.useState(true)

  return (
    <div className="mx-auto flex w-full max-w-sm flex-col gap-(--density-gap-20)">
      <Scroll
        aria-label="Ink colors"
        fade={fade}
        smooth={smooth}
        scrollbar={scrollbar}
        className="h-64 rounded-2xl bg-surface-3 shadow-surface-3"
      >
        <ul className="p-2">
          {inks.map(([name, hex]) => (
            <li
              key={hex}
              className="flex items-center gap-(--density-gap-12) px-3 py-2 type-sm"
            >
              <span
                className="h-7 w-12 rounded-lg ring-1 ring-foreground/10 ring-inset"
                style={{ backgroundColor: hex }}
              />
              <span className="font-medium">{name}</span>
              <span className="ms-auto font-mono type-xs text-muted-foreground">
                {hex}
              </span>
            </li>
          ))}
        </ul>
      </Scroll>
      <div className="flex flex-wrap justify-center gap-x-(--density-gap-20) gap-y-(--density-gap-12) type-sm">
        <label
          className="flex items-center gap-(--density-gap-8)"
          htmlFor={`${id}-fade`}
        >
          <Switch
            id={`${id}-fade`}
            size="sm"
            checked={fade}
            onCheckedChange={setFade}
          />
          Fade
        </label>
        <label
          className="flex items-center gap-(--density-gap-8)"
          htmlFor={`${id}-smooth`}
        >
          <Switch
            id={`${id}-smooth`}
            size="sm"
            checked={smooth}
            onCheckedChange={setSmooth}
          />
          Smooth
        </label>
        <label
          className="flex items-center gap-(--density-gap-8)"
          htmlFor={`${id}-scrollbar`}
        >
          <Switch
            id={`${id}-scrollbar`}
            size="sm"
            checked={scrollbar}
            onCheckedChange={setScrollbar}
          />
          Scrollbar
        </label>
      </div>
    </div>
  )
}
