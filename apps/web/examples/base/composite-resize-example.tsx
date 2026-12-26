"use client"

import * as React from "react"

import {
  Button,
  Resize,
  Surface,
  Text,
} from "@/styles/base-fabricator/lib/composite"

export function Inspector() {
  const [width, setWidth] = React.useState(184)
  return (
    <Surface align="end" gap={3} className="w-full max-w-xs">
      <Surface align="end" className="h-32 w-full">
        <Resize
          reverse
          min={120}
          max={256}
          value={width}
          step={16}
          label="Inspector width"
          onValueChange={setWidth}
        >
          <Surface
            level={3}
            className="size-full ps-8"
            justify="center"
            gap={1}
          >
            <Text weight="medium">Inspector</Text>
            <Text variant="sm" tone="muted" as="output">
              {width} px
            </Text>
          </Surface>
        </Resize>
      </Surface>
      <Button size="sm" variant="outline" onPress={() => setWidth(184)}>
        Restore width
      </Button>
    </Surface>
  )
}
