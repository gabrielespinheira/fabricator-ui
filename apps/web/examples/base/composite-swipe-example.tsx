"use client"

import * as React from "react"

import {
  Button,
  Surface,
  Swipe,
  Text,
} from "@/styles/base-fabricator/lib/composite"

export function InboxRow() {
  const [archived, setArchived] = React.useState(false)
  return (
    <Swipe
      threshold={56}
      onSwipe={(direction) => setArchived(direction === "left")}
    >
      <Surface
        level={3}
        direction="row"
        align="center"
        gap={4}
        padding={4}
        className="select-none"
      >
        <Surface gap={1}>
          <Text variant="label">Design review</Text>
          <Text as="output" variant="caption">
            {archived ? "Archived" : "In your inbox"}
          </Text>
        </Surface>
        <Button
          size="sm"
          variant="outline"
          onPress={() => setArchived(!archived)}
        >
          {archived ? "Undo" : "Archive"}
        </Button>
      </Surface>
    </Swipe>
  )
}
