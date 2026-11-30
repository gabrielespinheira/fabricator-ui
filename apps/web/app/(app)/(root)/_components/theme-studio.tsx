"use client"

import * as React from "react"

import { useMediaQuery } from "@/hooks/use-media-query"

import { getPreviewDevice } from "../_lib/look"
import { DevicePreview } from "./device-preview"
import { LookBar } from "./look-bar"

// A screen built on the App Shell, so each device shows its own layout.
const SCREEN = { name: "finance-01", label: "Dashboard" }

const MAC = getPreviewDevice("mac")
const IPHONE = getPreviewDevice("iphone")

const WIDE = "(min-width: 1024px)"

// The hero's showcase: one real screen on a Mac with the same screen on an
// iPhone over its corner, and the look bar above them. Narrow screens show
// the iPhone alone, as a desktop scaled to a phone's width is unreadable.
export function ThemeStudio() {
  // The Mac's page loads only where the Mac shows: a hidden frame would
  // still load it.
  const isWide = useMediaQuery(WIDE)

  return (
    <div className="flex flex-col items-center gap-6 rounded-[36px] bg-foreground/[0.035] px-3 py-6 sm:px-6 lg:gap-8 lg:px-8 lg:py-8">
      <LookBar />
      <div className="relative w-full max-w-[76rem] lg:pr-28 lg:pb-14">
        <div className="hidden lg:block">
          <DevicePreview
            device={MAC}
            blockName={SCREEN.name}
            blockLabel={SCREEN.label}
            isScreenLoaded={isWide}
          />
        </div>
        <DevicePreview
          device={IPHONE}
          blockName={SCREEN.name}
          blockLabel={SCREEN.label}
          className="lg:absolute lg:right-0 lg:bottom-0 lg:w-[17rem]"
        />
      </div>
    </div>
  )
}
