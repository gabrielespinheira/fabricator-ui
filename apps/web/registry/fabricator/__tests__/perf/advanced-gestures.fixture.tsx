import KanbanDemo from "@/examples/base/kanban-demo"

import { ImageCompare } from "@/registry/bases/__base__/ui/image-compare"

import { mountFixture } from "./mount"

const pixel = "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs="

function Compare() {
  return (
    <ImageCompare
      beforeSrc={pixel}
      afterSrc={pixel}
      style={{ width: 600, height: 300 }}
      onValueCommitted={(value) => {
        window.__perf.committed = value
      }}
    />
  )
}

mountFixture({ board: KanbanDemo, compare: Compare })
