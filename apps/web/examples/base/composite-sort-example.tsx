"use client"

import * as React from "react"

import {
  Button,
  Group,
  Scroll,
  Sort,
  Surface,
  Text,
} from "@/styles/base-fabricator/lib/composite"

export function SavedViews() {
  const [order, setOrder] = React.useState(["All", "Open", "Closed"])
  const [active, setActive] = React.useState(["Open"])
  return (
    <Surface className="max-w-full" align="center" gap={3}>
      <Scroll axis="x" className="max-w-full p-2">
        <Group selection="single" value={active} onValueChange={setActive}>
          <Sort items={order} axis="x" onMove={setOrder}>
            {(id) => (
              <Button size="sm" itemId={id} variant="outline">
                {id}
              </Button>
            )}
          </Sort>
        </Group>
      </Scroll>
      <Text as="output" variant="caption">
        Showing {active[0]} · Position {order.indexOf(active[0]) + 1}
      </Text>
    </Surface>
  )
}
