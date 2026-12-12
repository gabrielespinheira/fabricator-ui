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
  trigger = "handle",
  bounded = true,
  pinned = false,
}: {
  axis?: "y" | "x" | "grid"
  trigger?: "handle" | "item"
  bounded?: boolean
  pinned?: boolean
} = {}) {
  const [items, setItems] = React.useState([
    "Cover",
    "Gallery",
    "Credits",
    "Notes",
  ])
  const horizontal = axis === "x"
  return (
    <Scroll
      axis="x"
      className="max-w-full p-2"
      style={{
        width: horizontal ? "fit-content" : axis === "grid" ? "22rem" : "18rem",
      }}
    >
      <Sort
        items={items}
        handle="inside"
        trigger={trigger}
        axis={axis}
        columns={2}
        bounds={bounded ? "parent" : "none"}
        lockAxis={bounded}
        fixed={pinned ? items.slice(0, 1) : []}
        onMove={setItems}
        className="gap-2"
      >
        {(id, { index, dragging }) => (
          <Surface
            level={dragging ? 6 : 3}
            direction={axis === "y" ? "row" : "column"}
            gap={axis === "y" ? 3 : 1}
            align={axis === "y" ? "center" : "start"}
            padding={3}
            className="min-w-0 pe-11 pointer-coarse:pe-12"
            style={{ width: horizontal ? "9rem" : "100%" }}
          >
            <Text variant="caption" className="tabular-nums">
              {pinned && index === 0 ? "Pinned" : "0" + (index + 1)}
            </Text>
            <Text variant="label">{id}</Text>
          </Surface>
        )}
      </Sort>
    </Scroll>
  )
}
