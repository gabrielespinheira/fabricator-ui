"use client"

import * as React from "react"

import { Button, Surface, Text } from "@/styles/base-fabricator/lib/composite"

export function ActivitySummary() {
  const [split, setSplit] = React.useState(true)
  return (
    <Surface level={3} padding={4} gap={3} className="w-full max-w-sm">
      <Surface direction="row" align="center" justify="space-between">
        <Text as="h3" variant="h4">
          This week
        </Text>
        <Button size="xs" variant="outline" onPress={() => setSplit(!split)}>
          {split ? "Stack" : "Split"}
        </Button>
      </Surface>
      <Surface columns={split ? 2 : undefined} gap={2}>
        {["12 edits", "4 comments"].map((item) => (
          <Surface key={item} level={1} padding={3}>
            <Text weight="medium">{item}</Text>
          </Surface>
        ))}
      </Surface>
    </Surface>
  )
}
