"use client"

import { CloudSunIcon } from "@fabricator-ui/icons"

import {
  Surface,
  Text,
  Icon,
  Resize,
} from "@/styles/base-fabricator/lib/composite"

export function CompositeResize({
  axis = "x",
  snap = false,
  reverse = false,
}: { axis?: "x" | "y"; snap?: boolean; reverse?: boolean } = {}) {
  return (
    <Surface
      className={axis === "x" ? "h-44 w-full max-w-70" : "h-60 w-56"}
      direction={axis === "x" ? "row" : "column"}
      justify={reverse ? "end" : "start"}
    >
      <Resize
        key={axis}
        label="Resize weather widget"
        axis={axis}
        reverse={reverse}
        handle="corner"
        initial={axis === "x" ? 244 : 208}
        min={156}
        max={axis === "x" ? 280 : 240}
        snapPoints={
          snap ? (axis === "x" ? [156, 244, 280] : [156, 208, 240]) : undefined
        }
      >
        <Surface
          level={4}
          padding={5}
          justify="space-between"
          className="size-full"
        >
          <Surface direction="row" justify="space-between" align="center">
            <Text variant="label">Lisbon</Text>
            <Icon
              icon={CloudSunIcon}
              size={24}
              className={axis === "y" && reverse ? "me-6" : undefined}
            />
          </Surface>
          <Text variant="metric">21°</Text>
          <Text
            variant="caption"
            className={reverse && axis === "x" ? "text-end" : undefined}
          >
            High 24° · Low 15°
          </Text>
        </Surface>
      </Resize>
    </Surface>
  )
}
