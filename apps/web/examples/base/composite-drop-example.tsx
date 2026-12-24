"use client"

import * as React from "react"

import {
  Button,
  Drag,
  Drop,
  Surface,
  Text,
} from "@/styles/base-fabricator/lib/composite"

export function AssetPicker() {
  const [status, setStatus] = React.useState("Choose a photo")
  const photos = ["Beach", "Forest"]
  function choose(id: string) {
    setStatus(
      photos.includes(id) ? "Cover set to " + id : "A video cannot be a cover"
    )
  }
  return (
    <Surface align="center" gap={3}>
      <Surface direction="row" gap={2}>
        {[...photos, "Video"].map((id) => (
          <Drag key={id} id={id}>
            <Surface level={3} padding={2}>
              <Text weight="medium">{id}</Text>
            </Surface>
          </Drag>
        ))}
      </Surface>
      <Drop
        accept={photos}
        onDrop={choose}
        onReject={choose}
        className="rounded-(--radius-card) data-[drop-state=accepted]:ring-2 data-[drop-state=accepted]:ring-ring data-[drop-state=rejected]:ring-2 data-[drop-state=rejected]:ring-destructive"
      >
        <Surface level={1} align="center" padding={3} gap={1} className="w-56">
          <Text weight="medium">Drop a cover here</Text>
          <Text variant="sm" tone="muted" as="output">
            {status}
          </Text>
        </Surface>
      </Drop>
      <Surface direction="row" gap={1}>
        {photos.map((id) => (
          <Button
            key={id}
            size="xs"
            variant="outline"
            onPress={() => choose(id)}
          >
            Use {id}
          </Button>
        ))}
      </Surface>
    </Surface>
  )
}
