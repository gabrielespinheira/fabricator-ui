"use client"

import * as React from "react"

import {
  Button,
  Motion,
  Surface,
  Text,
} from "@/styles/base-fabricator/lib/composite"

export function CompositeMotion({
  speed = "smooth",
  effect = "rise",
  by = "character",
}: {
  speed?: "smooth" | "default" | "snappy" | "instant"
  by?: "word" | "character" | "text"
  effect?: React.ComponentProps<typeof Motion>["effect"]
} = {}) {
  const [play, replay] = React.useState(0)
  return (
    <Surface align="center" gap={5}>
      <Motion
        key={[play, speed, effect, by].join("-")}
        speed={speed}
        effect={effect}
        by={by}
      >
        <Text as="h2" variant="h3">
          Made in Lisbon
        </Text>
      </Motion>
      <Button variant="outline" size="sm" onPress={() => replay(play + 1)}>
        Replay
      </Button>
    </Surface>
  )
}
