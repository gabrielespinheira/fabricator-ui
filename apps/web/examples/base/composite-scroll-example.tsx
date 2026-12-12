"use client"

import * as React from "react"

import {
  Button,
  Scroll,
  Surface,
  Text,
} from "@/styles/base-fabricator/lib/composite"

export function ReadingPosition() {
  const viewport = React.useRef<HTMLDivElement>(null)
  const [progress, setProgress] = React.useState(0)
  return (
    <Surface gap={2} className="w-full max-w-xs">
      <Surface direction="row" align="center" justify="space-between">
        <Text variant="label">Shot list · {progress}%</Text>
        <Button
          size="xs"
          variant="outline"
          onPress={() => viewport.current?.scrollTo({ top: 0 })}
        >
          Back to top
        </Button>
      </Surface>
      <Scroll
        ref={viewport}
        className="h-32"
        aria-label="Shot list"
        onScroll={({ currentTarget }) => {
          const distance =
            currentTarget.scrollHeight - currentTarget.clientHeight
          setProgress(
            distance > 0
              ? Math.round((100 * currentTarget.scrollTop) / distance)
              : 0
          )
        }}
      >
        <Surface gap={3} padding={2}>
          {[
            "Harbor",
            "Market",
            "Station",
            "Church",
            "Lighthouse",
            "Beach",
            "Old town",
            "Cliffs",
          ].map((name) => (
            <Text key={name}>{name}</Text>
          ))}
        </Surface>
      </Scroll>
    </Surface>
  )
}
