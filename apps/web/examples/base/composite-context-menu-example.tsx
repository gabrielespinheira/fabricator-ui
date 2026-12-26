"use client"

import * as React from "react"

import {
  Button,
  ContextMenu,
  Group,
  Surface,
  Text,
} from "@/styles/base-fabricator/lib/composite"

export function PinnedViews() {
  const [active, setActive] = React.useState("Inbox")
  const [pinned, setPinned] = React.useState("")
  return (
    <Surface gap={3} align="center">
      <Group selection="single" value={active} onValueChange={setActive}>
        <ContextMenu
          actions={[
            { label: "Pin view", onPress: setPinned },
            { label: "Unpin", disabled: !pinned, onPress: () => setPinned("") },
          ]}
        >
          <Surface direction="row" gap={2}>
            {["Inbox", "Later"].map((id) => (
              <Button key={id} itemId={id} variant="outline">
                {id}
              </Button>
            ))}
          </Surface>
        </ContextMenu>
      </Group>
      <Text variant="sm" tone="muted" as="output">
        Open: {active} · Pinned: {pinned || "None"}
      </Text>
    </Surface>
  )
}
