"use client"

import * as React from "react"

import {
  Button,
  Motion,
  Surface,
  Swipe,
  Text,
} from "@/styles/base-fabricator/lib/composite"

const messages = [
  { id: "review", title: "Design review", from: "Nadia" },
  { id: "photos", title: "Photos from Lisbon", from: "Marco" },
  { id: "invoice", title: "Invoice for March", from: "Print Lab" },
]

export function Inbox() {
  const [archived, setArchived] = React.useState<string[]>([])
  const inbox = messages.filter(({ id }) => !archived.includes(id))
  return (
    <Surface gap={4} className="w-full max-w-sm">
      <Motion
        each
        enter="fade"
        exit="fade"
        className="gap-2"
        role="list"
        aria-label="Inbox"
      >
        {inbox.map(({ id, title, from }) => (
          <Swipe
            key={id}
            role="listitem"
            canSwipe={(direction) => direction === "left"}
            onSwipe={() => setArchived([...archived, id])}
          >
            <Surface level={3} direction="row" gap={4} padding={4}>
              <Surface grow className="select-none">
                <Text weight="medium">{title}</Text>
                <Text variant="sm" tone="muted">
                  {from}
                </Text>
              </Surface>
              <Button
                size="sm"
                variant="outline"
                aria-label={"Archive " + title}
                onPress={() => setArchived([...archived, id])}
              >
                Archive
              </Button>
            </Surface>
          </Swipe>
        ))}
      </Motion>
      <Surface direction="row" justify="space-between">
        <Text as="output" variant="sm" tone="muted">
          {inbox.length} in your inbox
        </Text>
        <Button
          size="sm"
          variant="ghost"
          disabled={archived.length === 0}
          onPress={() => setArchived(archived.slice(0, -1))}
        >
          Undo
        </Button>
      </Surface>
    </Surface>
  )
}
