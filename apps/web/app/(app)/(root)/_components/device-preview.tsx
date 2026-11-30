"use client"

import { getBlockLayout, getBlockPageRoute } from "@/lib/block-page"
import { SITE_BLOCK_STYLE } from "@/lib/site-style"
import { cn } from "@/lib/utils"
import { BlockSkeleton } from "@/components/fabricator/block-skeleton"
import { FramePreview } from "@/components/fabricator/frame-preview"
import { fabricatorBlocks } from "@/registry/fabricator/blocks"
import { Device } from "@/styles/base-fabricator/ui/device"

import { type PreviewDevice } from "../_lib/look"

// How wide each frame is drawn: the desktop window as wide as the page
// allows (1:1 at 1280), the phone by height so it fits the hero.
const FRAME_WIDTH: Record<PreviewDevice["variant"], string> = {
  safari: "w-full max-w-[80rem]",
  iphone: "w-[min(100%,22rem)] max-w-none",
}

function getDeclaration(name: string) {
  const declaration = fabricatorBlocks.find((block) => block.name === name)
  if (!declaration) throw new Error(`Unknown block: ${name}`)
  return declaration
}

// A real block in a real frame: the page renders at the device's own width
// in an iframe, so the App Shell takes that device's layout (a sidebar on a
// desktop, a phone header and sheets on a phone), then scales into the frame.
// The iframe follows the site settings, so the look bar restyles it live.
//
// Until `isScreenLoaded`, the frame holds the block's skeleton, so a frame
// that isn't shown yet keeps its size without loading the page.
export function DevicePreview({
  device,
  blockName,
  blockLabel,
  isScreenLoaded = true,
  className,
}: {
  device: PreviewDevice
  blockName: string
  blockLabel: string
  isScreenLoaded?: boolean
  className?: string
}) {
  const declaration = getDeclaration(blockName)
  const src = `/view/${SITE_BLOCK_STYLE}/${blockName}`
  const isHandheld = device.variant === "iphone"
  const skeleton = (
    <BlockSkeleton layout={getBlockLayout(declaration.categories ?? [])} />
  )

  const frame = isScreenLoaded ? (
    <FramePreview
      key={`${src}-${device.id}`}
      src={src}
      title={`${blockLabel} on ${device.label}`}
      minWidth={device.viewport}
      scaleFrom={0}
      placeholder={skeleton}
    />
  ) : (
    skeleton
  )

  return (
    <Device
      variant={device.variant}
      url={`acme.com${getBlockPageRoute(declaration.files ?? [])}`}
      title="Acme"
      className={cn("mx-auto", FRAME_WIDTH[device.variant], className)}
    >
      {isHandheld ? (
        // The status bar and home indicator sit over the screen: the page
        // keeps clear of them, as an app does of the safe area.
        <div className="absolute inset-x-0 top-(--device-inset-top) bottom-(--device-inset-bottom)">
          {frame}
        </div>
      ) : (
        <div className="aspect-[16/10]">{frame}</div>
      )}
    </Device>
  )
}
