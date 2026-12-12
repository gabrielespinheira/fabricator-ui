"use client"

import * as React from "react"

import {
  Scroll,
  Sort,
  Surface,
  Text,
} from "@/styles/base-fabricator/lib/composite"

export function CompositeSort({
  axis = "y",
  pinned = false,
}: { axis?: "y" | "x"; pinned?: boolean } = {}) {
  const [items, setItems] = React.useState(["Cover", "Gallery", "Credits"])
  return (
    <Scroll
      axis="x"
      style={{
        width: axis === "y" ? "16rem" : "fit-content",
        maxWidth: "100%",
        padding: "0.5rem",
      }}
    >
      <Sort
        items={items}
        handle="inside"
        axis={axis}
        fixed={pinned ? items.slice(0, 1) : []}
        onMove={setItems}
      >
        {(id) => (
          <Surface
            level={3}
            direction="row"
            gap={3}
            align="center"
            padding={3}
            style={{ width: axis === "y" ? "100%" : "12rem" }}
          >
            <Text
              variant="caption"
              style={{ fontVariantNumeric: "tabular-nums" }}
            >
              0{items.indexOf(id) + 1}
            </Text>
            <Text variant="label">{id}</Text>
            {pinned && id === items[0] && <Text variant="caption">Pinned</Text>}
          </Surface>
        )}
      </Sort>
    </Scroll>
  )
}
