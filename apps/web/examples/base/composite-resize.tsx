"use client"

import { CloudSunIcon } from "@fabricator-ui/icons"

import {
  Fade,
  Icon,
  Image,
  Resize,
  Surface,
  Text,
} from "@/styles/base-fabricator/lib/composite"

export function CompositeResize({
  axis = "both",
  position = "bottom-right",
  snap = false,
}: {
  axis?: "x" | "y" | "both"
  position?: "bottom-right" | "bottom-left" | "top-left" | "top-right"
  snap?: boolean
} = {}) {
  const horizontal = [164, 244, 280]
  const vertical = [156, 204, 240]
  const left = position.endsWith("left")
  const top = position.startsWith("top")
  const sizing =
    axis === "both"
      ? {
          axis,
          defaultValue: { width: 244, height: 204 },
          min: { width: 164, height: 156 },
          max: { width: 280, height: 240 },
          snapPoints: snap
            ? { width: horizontal, height: vertical }
            : undefined,
        }
      : {
          axis,
          defaultValue: axis === "x" ? 244 : 204,
          min: axis === "x" ? 164 : 156,
          max: axis === "x" ? 280 : 240,
          snapPoints: snap ? (axis === "x" ? horizontal : vertical) : undefined,
        }
  return (
    <Surface
      className="h-60 w-full max-w-70"
      align={left ? "end" : "start"}
      justify={top ? "end" : "start"}
    >
      <Resize
        key={axis}
        {...sizing}
        label="Resize weather widget"
        position={position}
        handle="corner"
        handleClassName="text-white/80 hover:text-white data-resizing:text-white"
      >
        <Surface
          level={4}
          padding={5}
          justify="space-between"
          className="relative size-full overflow-hidden rounded-[1.75rem] text-white"
        >
          <Image
            src="https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=600&auto=format&fit=crop&q=85"
            alt=""
            draggable={false}
            className="absolute inset-0 size-full"
          />
          <Fade color="midnightblue" strength={0.58} />
          <Surface className="relative" align={left && top ? "end" : "start"}>
            <Text weight="medium" className="text-white">
              Lisbon
            </Text>
            <Text as="span" variant="h1" className="text-white">
              21°
            </Text>
          </Surface>
          <Surface className="relative" align={left && !top ? "end" : "start"}>
            <Icon icon={CloudSunIcon} size={22} />
            <Text variant="sm" className="text-white">
              High 24° · Low 15°
            </Text>
          </Surface>
        </Surface>
      </Resize>
    </Surface>
  )
}
