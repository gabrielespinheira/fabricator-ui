"use client"

import * as React from "react"
import { useTheme } from "next-themes"

import { Button } from "@/styles/base-fabricator/ui/button"
import { sweep, type SweepOptions } from "@/styles/base-fabricator/ui/sweep"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/styles/base-fabricator/ui/toggle-group"

const places = ["top", "right", "bottom", "left", "button"] as const

const palettes = {
  Primary: "primary",
  Blue: "blue",
  Ocean: ["cyan", "blue", "purple"],
  Sunset: ["orange", "red", "pink"],
  Meadow: ["green", "teal", "yellow"],
  Candy: ["pink", "purple", "blue"],
} satisfies Record<string, SweepOptions["colors"]>

const names = Object.keys(palettes) as (keyof typeof palettes)[]

export function SweepPlayground() {
  const { resolvedTheme, setTheme } = useTheme()
  const [place, setPlace] = React.useState<(typeof places)[number]>("top")
  const [name, setName] = React.useState<(typeof names)[number]>("Ocean")

  const play = (button: HTMLElement) =>
    sweep(() => setTheme(resolvedTheme === "dark" ? "light" : "dark"), {
      from: place === "button" ? button : place,
      colors: palettes[name],
    })

  return (
    <div className="flex w-full flex-col items-center gap-(--density-gap-32) py-8">
      <Button size="lg" onClick={(event) => void play(event.currentTarget)}>
        Turn the page
      </Button>
      <div className="flex flex-col items-center gap-(--density-gap-16)">
        <ToggleGroup
          aria-label="Where the light comes from"
          size="sm"
          className="flex-wrap justify-center"
          value={[place]}
          onValueChange={([next]) => {
            const match = places.find((value) => value === next)
            if (match) setPlace(match)
          }}
        >
          {places.map((value) => (
            <ToggleGroupItem key={value} value={value} className="capitalize">
              {value}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <ToggleGroup
          aria-label="Colors"
          size="sm"
          className="flex-wrap justify-center"
          value={[name]}
          onValueChange={([next]) => {
            const match = names.find((value) => value === next)
            if (match) setName(match)
          }}
        >
          {names.map((value) => (
            <ToggleGroupItem key={value} value={value}>
              {value}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
    </div>
  )
}
