"use client"

import * as React from "react"

import {
  KanbanBoard,
  KanbanCardBadges,
  KanbanCardDetails,
  KanbanCardTitle,
  KanbanColumnActions,
  KanbanColumnCount,
  type KanbanColumnDefinition,
  KanbanColumnEmpty,
  KanbanColumnHeader,
  KanbanColumnHint,
  KanbanColumnTitle,
  KanbanFloats,
  KanbanNotices,
  KanbanRoot,
  KanbanSelectionBar,
  KanbanToolbar,
} from "@/styles/base-fabricator/ui/kanban"
import {
  type PropertyDefinition,
  PropertyMark,
} from "@/styles/base-fabricator/ui/properties"

type Idea = { id: string; title: string; status: string; owner?: string }

const columns: KanbanColumnDefinition[] = [
  { id: "new", name: "New", icon: "status-todo", color: "gray" },
  { id: "trying", name: "Trying", icon: "status-progress", color: "yellow" },
  { id: "kept", name: "Kept", icon: "status-done", color: "green" },
]
const properties: PropertyDefinition[] = [
  {
    id: "owner",
    name: "Owner",
    type: "person",
    options: [
      { value: "maya", label: "Maya Chen" },
      { value: "daniel", label: "Daniel Okafor" },
    ],
  },
]
const start: Idea[] = [
  { id: "1", title: "Gift notes at checkout", status: "new", owner: "maya" },
  { id: "2", title: "Pick up in store", status: "new" },
  { id: "3", title: "Size guide", status: "trying", owner: "daniel" },
]

/** What `<Kanban {...options} />` draws, piece by piece. */
export default function KanbanComposed() {
  const [ideas, setIdeas] = React.useState(start)
  return (
    <KanbanRoot
      label="Ideas"
      fit="fill"
      className="h-[28rem] w-full"
      items={ideas}
      columns={columns}
      properties={properties}
      groupBy="status"
      createItem={({ title, columnId }) => ({
        id: crypto.randomUUID(),
        title,
        status: columnId,
      })}
      onCardsChange={(change) => setIdeas(change.apply)}
    >
      <KanbanToolbar />
      <KanbanBoard<Idea>
        renderColumnHeader={({ column }) => (
          <KanbanColumnHeader>
            <PropertyMark mark={column} />
            <KanbanColumnTitle />
            <KanbanColumnCount />
            <KanbanColumnHint />
            <KanbanColumnActions />
          </KanbanColumnHeader>
        )}
        renderCardParts={() => (
          <>
            <KanbanCardBadges />
            <KanbanCardTitle />
            <KanbanCardDetails />
          </>
        )}
        renderEmptyColumn={() => <KanbanColumnEmpty />}
      />
      <KanbanFloats>
        <KanbanNotices />
        <KanbanSelectionBar />
      </KanbanFloats>
    </KanbanRoot>
  )
}
