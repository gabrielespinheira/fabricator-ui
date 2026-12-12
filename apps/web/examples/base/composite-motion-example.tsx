"use client"

import * as React from "react"

import {
  Button,
  Motion,
  Surface,
  Text,
} from "@/styles/base-fabricator/lib/composite"

export function ExportStatus() {
  const [visible, setVisible] = React.useState(true)
  return (
    <Motion speed="smooth">
      <Surface align="center" gap={3}>
        <Surface className="h-20" justify="center">
          <Motion visible={visible} enter="slide" exit="fade">
            <Surface level={4} padding={4}>
              <Text variant="label">12 photos ready to download</Text>
            </Surface>
          </Motion>
        </Surface>
        <Motion speed="snappy">
          <Button variant="outline" onPress={() => setVisible(!visible)}>
            {visible ? "Dismiss" : "Show progress"}
          </Button>
        </Motion>
      </Surface>
    </Motion>
  )
}
