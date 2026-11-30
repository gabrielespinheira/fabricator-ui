"use client"

import * as React from "react"

import { Label } from "@/styles/base-fabricator/ui/label"
import { Slider } from "@/styles/base-fabricator/ui/slider"

export function SliderShowcase() {
  const [volume, setVolume] = React.useState(64)
  const [price, setPrice] = React.useState([20, 80])

  return (
    <div className="flex w-full max-w-xs flex-col gap-7">
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between text-sm">
          <Label htmlFor="slider-volume">Volume</Label>
          <span className="text-muted-foreground tabular-nums">{volume}%</span>
        </div>
        <Slider
          id="slider-volume"
          value={[volume]}
          onValueChange={(next) => setVolume([next].flat()[0] ?? volume)}
          max={100}
        />
      </div>
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between text-sm">
          <Label htmlFor="slider-price">Price</Label>
          <span className="text-muted-foreground tabular-nums">
            ${price[0]} to ${price[1]}
          </span>
        </div>
        <Slider
          id="slider-price"
          value={price}
          onValueChange={(next) => setPrice([next].flat())}
          max={100}
          step={5}
        />
      </div>
      <div className="flex flex-col gap-3">
        <Label htmlFor="slider-locked" className="text-muted-foreground">
          Locked
        </Label>
        <Slider id="slider-locked" defaultValue={[40]} max={100} disabled />
      </div>
    </div>
  )
}
