"use client"

import * as React from "react"

import {
  Drag,
  Drop,
  Motion,
  Surface,
  Text,
} from "@/styles/base-fabricator/lib/composite"

export function CompositeKanban({ locked = false }: { locked?: boolean } = {}) {
  const [cards, setCards] = React.useState([
    { id: "Cover photo", lane: "Draft" },
    { id: "Moodboard", lane: "Draft" },
    { id: "Logo", lane: "Review" },
  ])
  const [notice, setNotice] = React.useState("")
  function move(id: string, to: string) {
    const card = cards.find((item) => item.id === id)
    if (!card || card.lane === to) return
    if (locked) {
      setNotice(to + " is locked")
      return
    }
    // Move the card to the end of its new lane.
    setCards([...cards.filter((item) => item.id !== id), { id, lane: to }])
    setNotice(id + " moved to " + to)
  }
  return (
    <Surface gap={3} className="w-full max-w-sm">
      <Surface columns={2} gap={2}>
        {["Draft", "Review"].map((title) => {
          const lane = cards.filter((card) => card.lane === title)
          return (
            <Drop
              key={title}
              accept="card"
              label={title}
              indicator="target"
              className="data-[drop-state=available]:ring-1 data-[drop-state=available]:ring-ring/50"
              onDrop={(id) => move(id, title)}
            >
              <Surface level={1} gap={2} padding={2} className="min-h-44">
                <Surface direction="row" justify="space-between" padding={1}>
                  <Text weight="medium">{title}</Text>
                  <Text variant="sm" tone="muted" tabular>
                    {lane.length}
                  </Text>
                </Surface>
                <Motion each enter="fade" exit="fade" className="gap-2">
                  {lane.map((card) => (
                    <Drag
                      key={card.id}
                      id={card.id}
                      type="card"
                      label={card.id}
                    >
                      <Surface level={4} padding={3}>
                        <Text truncate>{card.id}</Text>
                      </Surface>
                    </Drag>
                  ))}
                  {lane.length === 0 && (
                    <Text key="hint" variant="sm" tone="muted" align="center">
                      Drop cards here
                    </Text>
                  )}
                </Motion>
              </Surface>
            </Drop>
          )
        })}
      </Surface>
      <Text as="output" variant="sm" tone="muted" aria-live="polite">
        {notice}
      </Text>
    </Surface>
  )
}
