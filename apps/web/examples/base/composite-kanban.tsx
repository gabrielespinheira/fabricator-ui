"use client"

import * as React from "react"

import {
  Surface,
  Drop,
  Text,
  Drag,
  Button,
} from "@/styles/base-fabricator/lib/composite"

export function CompositeKanban({ locked = false }: { locked?: boolean } = {}) {
  const [lane, setLane] = React.useState("Draft")
  const [notice, setNotice] = React.useState("")
  function move(to: string) {
    if (to === lane) return
    if (locked) {
      setNotice("Destination locked")
      return
    }
    setLane(to)
    setNotice("Moved to " + to)
  }
  return (
    <Surface gap={3} className="w-full max-w-sm">
      <Surface columns={2} gap={2}>
        {["Draft", "Review"].map((title) => (
          <Drop key={title} onDrop={() => move(title)}>
            <Surface level={1} gap={3} padding={3} className="min-h-36">
              <Text variant="label">{title}</Text>
              {lane === title && (
                <Drag id="cover">
                  <Surface level={4} padding={3}>
                    <Text>Cover photo</Text>
                  </Surface>
                </Drag>
              )}
            </Surface>
          </Drop>
        ))}
      </Surface>
      <Text as="output" variant="caption">
        {notice}
      </Text>
      <Button
        variant="outline"
        onPress={() => move(lane === "Draft" ? "Review" : "Draft")}
      >
        Move to {lane === "Draft" ? "Review" : "Draft"}
      </Button>
    </Surface>
  )
}
