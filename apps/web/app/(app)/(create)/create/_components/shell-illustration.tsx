"use client"

import * as React from "react"
import { cn } from "cn"

import { BlockSkeleton } from "@/components/fabricator/block-skeleton"
import { FramePreview } from "@/components/fabricator/frame-preview"
import { Device } from "@/styles/base-fabricator/ui/device"
import {
  getShellPreviewQuery,
  SHELL_PREVIEW_PATH,
} from "@/app/(app)/(create)/lib/shell-preview"
import type { PlaygroundOptions } from "@/app/(view)/app-shell/_lib/options"

// The real App Shell, drawn as the homepage hero draws its block: the
// shell's preview app (the one /app-shell runs, with the options the install
// writes) in an iframe, rendered at the device's own width so the shell takes
// that device's layout (a sidebar on a Mac, a header and bottom bar on a
// phone), then scaled into the frame. The frames follow the site settings,
// so the shell wears the look chosen a step before. They're a picture
// here: inert, with no pointer events, so the page scrolls past them and
// nothing inside takes a click or focus.

const DEVICES = {
  mac: { variant: "safari", viewport: 1280, label: "a Mac" },
  iphone: { variant: "iphone", viewport: 402, label: "an iPhone" },
} as const

function Screen({
  device,
  src,
}: {
  device: keyof typeof DEVICES
  src: string
}) {
  const { viewport, label } = DEVICES[device]
  return (
    <div inert className="pointer-events-none size-full select-none">
      <FramePreview
        src={src}
        title={`The App Shell on ${label}`}
        minWidth={viewport}
        scaleFrom={0}
        placeholder={<BlockSkeleton layout="app" />}
      />
    </div>
  )
}

/** The App Shell in a browser window, and on a phone in front of it. */
export function ShellIllustration({
  options,
  className,
}: {
  options: PlaygroundOptions
  className?: string
}) {
  // Read once: a new address would reload both frames.
  const [src] = React.useState(
    () => `${SHELL_PREVIEW_PATH}${getShellPreviewQuery(options)}`
  )
  return (
    <div
      role="img"
      aria-label="An app in the App Shell: a sidebar and a header in a browser window, and a header and bottom bar on a phone."
      className={cn("relative w-full pe-[13%] pb-[9%]", className)}
    >
      <Device variant="safari" url="acme.com" title="Acme">
        <div className="aspect-[16/10]">
          <Screen device="mac" src={src} />
        </div>
      </Device>
      <Device variant="iphone" className="absolute end-0 bottom-0 w-[25%]">
        {/* The status bar and home indicator sit over the screen: the page
            keeps clear of them, as an app does of the safe area. */}
        <div className="absolute inset-x-0 top-(--device-inset-top) bottom-(--device-inset-bottom)">
          <Screen device="iphone" src={src} />
        </div>
      </Device>
    </div>
  )
}
