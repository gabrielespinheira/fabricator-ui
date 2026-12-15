"use client"

import * as React from "react"

import {
  Motion,
  Scroll,
  Group,
  ContextMenu,
  Sort,
  Button,
} from "@/styles/base-fabricator/lib/composite"

export function CompositeTabStrip({
  speed = "snappy",
}: { speed?: "snappy" | "smooth" | "instant" } = {}) {
  const [items, setItems] = React.useState(["Inbox", "Mine", "Later"])
  return (
    <Motion speed={speed}>
      <Scroll axis="x" className="max-w-full p-2">
        <Group selection="single" defaultValue="Inbox">
          <ContextMenu
            actions={[
              {
                label: "Move to front",
                onPress: (id) => {
                  if (items.includes(id))
                    setItems([id, ...items.filter((item) => item !== id)])
                },
              },
            ]}
          >
            <Sort
              axis="x"
              items={items}
              trigger="item"
              handle="none"
              onMove={setItems}
            >
              {(id) => (
                <Button variant="ghost" itemId={id}>
                  {id}
                </Button>
              )}
            </Sort>
          </ContextMenu>
        </Group>
      </Scroll>
    </Motion>
  )
}
