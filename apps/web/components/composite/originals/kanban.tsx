"use client"

import * as React from "react"

import { Kanban } from "@/styles/base-fabricator/ui/kanban"
export function OriginalKanban() {
  const [items, setItems] = React.useState([
    { id: "cover", title: "Cover photo", columnId: "Draft" },
  ])
  return (
    <Kanban
      className="w-full"
      fit="fill"
      items={items}
      columns={[
        { id: "Draft", name: "Draft" },
        { id: "Review", name: "Review" },
      ]}
      onCardsChange={(change) => setItems(change.apply)}
    />
  )
}
