"use client"

import * as React from "react"

import { useMediaQuery } from "@/hooks/use-media-query"

import { getPreviewDevice, HERO_SCREEN } from "../_lib/look"
import { DevicePreview } from "./device-preview"

const MAC = getPreviewDevice("mac")
const IPHONE = getPreviewDevice("iphone")

const WIDE = "(min-width: 1024px)"

// The hero's showcase: one real screen on a Mac with the same screen on an
// iPhone over its corner; the look bar in the hero, above it, changes both.
// Each is a still until someone points at it, then the running app.
// Narrow screens show the iPhone alone, as a desktop scaled to a phone's width is unreadable.
export function ThemeStudio() {
  // The Mac's page loads only where the Mac shows: a hidden frame would
  // still load it.
  const isWide = useMediaQuery(WIDE)

  return (
    <div className="flex flex-col items-center rounded-[36px] bg-foreground/[0.035] px-3 py-6 sm:px-6 lg:px-8 lg:py-8">
      <div className="relative w-full max-w-[76rem] lg:pr-28 lg:pb-14">
        <div className="hidden lg:block">
          <DevicePreview
            device={MAC}
            blockName={HERO_SCREEN.name}
            blockLabel={HERO_SCREEN.label}
            isScreenLoaded={isWide}
          />
        </div>
        <DevicePreview
          device={IPHONE}
          blockName={HERO_SCREEN.name}
          blockLabel={HERO_SCREEN.label}
          className="lg:absolute lg:right-0 lg:bottom-0 lg:w-[17rem]"
        />
      </div>
    </div>
  )
}
