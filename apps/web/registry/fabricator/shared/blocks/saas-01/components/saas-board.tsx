"use client"

import * as React from "react"

import { SaasNewTicket } from "@/registry/bases/__base__/blocks/saas-01/components/saas-dialogs"
import { saasIcons } from "@/registry/bases/__base__/blocks/saas-01/components/saas-icons"
import {
  SaasHeader,
  SaasLinkButton,
} from "@/registry/bases/__base__/blocks/saas-01/components/saas-parts"
import {
  useSaas,
  useSaasQuery,
} from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import {
  PEOPLE,
  TEAM,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-data"
import {
  ME,
  NORTHWIND,
  type SaasLink,
  type SaasTicket,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import { AppShellContent } from "@/registry/bases/__base__/ui/app-shell"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  Kanban,
  KanbanBoard,
  type KanbanColumnDefinition,
} from "@/registry/bases/__base__/ui/kanban"
import {
  type PropertyDefinition,
  PropertyList,
} from "@/registry/bases/__base__/ui/properties"
import {
  RecordView,
  type RecordViewMode,
  RecordViewSection,
} from "@/registry/bases/__base__/ui/record-view"
import { Textarea } from "@/registry/bases/__base__/ui/textarea"

const COLUMNS: KanbanColumnDefinition[] = [
  { id: "planned", name: "Planned", icon: "status-todo", color: "purple" },
  {
    id: "progress",
    name: "In progress",
    icon: "status-progress",
    color: "yellow",
  },
  { id: "review", name: "In review", icon: "status-review", color: "blue" },
  { id: "done", name: "Done", icon: "status-done", color: "green" },
]

const PROPERTIES: PropertyDefinition[] = [
  {
    id: "status",
    name: "Status",
    type: "status",
    required: true,
    options: COLUMNS.map(({ id, name, icon, color }) => ({
      value: id,
      label: name,
      icon,
      color,
    })),
  },
  { id: "id", name: "ID", type: "key", isSystem: true, isReadOnly: true },
  {
    id: "priority",
    name: "Priority",
    type: "select",
    options: [
      {
        value: "urgent",
        label: "Urgent",
        icon: "priority-urgent",
        color: "destructive",
      },
      { value: "high", label: "High", icon: "priority-high" },
      { value: "medium", label: "Medium", icon: "priority-medium" },
      { value: "low", label: "Low", icon: "priority-low" },
    ],
  },
  {
    id: "assignee",
    name: "Assignee",
    type: "person",
    options: TEAM.map((id) => ({
      value: id,
      label: PEOPLE[id].name,
      image: PEOPLE[id].image,
    })),
  },
  {
    id: "labels",
    name: "Labels",
    type: "multi-select",
    options: [
      { value: "bug", label: "Bug", color: "red" },
      { value: "feature", label: "Feature", color: "blue" },
      { value: "api", label: "API", color: "teal" },
      { value: "design", label: "Design", color: "purple" },
    ],
  },
  { id: "due", name: "Due date", type: "date" },
]

/** Where the export bug came from, and what fixes it. */
const BUG_LINKS: SaasLink[] = [
  {
    app: "support",
    recordId: NORTHWIND.case,
    title: "Case 2214",
    detail: "Northwind",
  },
  {
    app: "files",
    recordId: NORTHWIND.file,
    title: "export.ts",
    detail: "The fix",
  },
]

/** Never answers, so each column shows the cards it waits for. */
const waitForTickets = () => new Promise<never>(() => {})

const VIEW = {
  visibleProperties: ["id", "priority", "assignee", "labels", "due"],
}

const getValue = (ticket: SaasTicket, id: string) =>
  ticket[id as keyof SaasTicket]

const setValue = (ticket: SaasTicket, id: string, value: unknown) =>
  ({ ...ticket, [id]: value }) as SaasTicket

export default function SaasBoard() {
  const { state, dispatch, open } = useSaas()
  const { isLoading } = useSaasQuery("board")
  const [mode, setMode] = React.useState<RecordViewMode>("side")
  const [isCreating, setCreating] = React.useState(false)
  const openId = state.isDetail ? (state.open.board ?? null) : null
  const ticket = state.tickets.find(({ id }) => id === openId)

  const update = (id: string, change: (ticket: SaasTicket) => SaasTicket) =>
    dispatch({
      type: "tickets",
      change: (tickets) =>
        tickets.map((entry) => (entry.id === id ? change(entry) : entry)),
    })

  return (
    <>
      <SaasHeader title="Board">
        <Button size="sm" onClick={() => setCreating(true)}>
          {saasIcons.add}
          New ticket
        </Button>
      </SaasHeader>
      <AppShellContent className="flex flex-col overflow-hidden">
        <Kanban
          key={isLoading ? "loading" : "ready"}
          label="Product board"
          fit="fill"
          className="min-h-0 flex-1 gap-0"
          {...(isLoading ? { load: waitForTickets } : { items: state.tickets })}
          columns={COLUMNS}
          properties={PROPERTIES}
          groupBy="status"
          defaultView={VIEW}
          getTitle={({ title }) => title}
          getValue={getValue}
          setValue={setValue}
          createItem={({ title, value }) => ({
            id: `ACME-${Math.max(...state.tickets.map(({ id }) => Number(id.split("-")[1]))) + 1}`,
            title,
            status: String(value),
            priority: "medium",
            assignee: ME,
            labels: [],
            due: state.today,
          })}
          onCardsChange={({ apply }) =>
            dispatch({ type: "tickets", change: apply })
          }
        >
          {(board) => (
            <KanbanBoard
              board={board}
              openId={openId}
              onOpenCard={({ id }) => open("board", id)}
              addLabel="New ticket"
              className="scroll-px-(--density-16) px-(--density-16) pt-(--density-4) pb-(--density-16)"
            />
          )}
        </Kanban>
      </AppShellContent>
      <RecordView
        open={openId !== null && !isLoading}
        onOpenChange={(isOpen) => {
          if (!isOpen) dispatch({ type: "back" })
        }}
        mode={mode}
        onModeChange={setMode}
        title={ticket?.title ?? "Ticket"}
        onTitleChange={(title) => {
          if (ticket) update(ticket.id, (entry) => ({ ...entry, title }))
        }}
        state={ticket ? "ready" : "missing"}
        context={
          <>
            <span className="truncate">Product</span>
            <span aria-hidden="true">/</span>
            <span className="text-foreground tabular-nums">{ticket?.id}</span>
          </>
        }
        aside={
          ticket && (
            <PropertyList
              key={ticket.id}
              properties={PROPERTIES}
              getValue={(id) => getValue(ticket, id)}
              onValueChange={(id, value) =>
                update(ticket.id, (entry) => setValue(entry, id, value))
              }
            />
          )
        }
      >
        {ticket && (
          <React.Fragment key={ticket.id}>
            <RecordViewSection title="Description">
              <Textarea
                aria-label="Description"
                placeholder="Add a description"
                className="field-sizing-content resize-none"
                defaultValue={ticket.description}
                onBlur={({ currentTarget: { value } }) =>
                  update(ticket.id, (entry) => ({
                    ...entry,
                    description: value,
                  }))
                }
              />
            </RecordViewSection>
            {ticket.id === NORTHWIND.ticket && (
              <RecordViewSection title="Linked">
                <div className="flex flex-wrap gap-(--density-gap-8)">
                  {BUG_LINKS.map((link) => (
                    <SaasLinkButton key={link.app} link={link} />
                  ))}
                </div>
              </RecordViewSection>
            )}
          </React.Fragment>
        )}
      </RecordView>
      <SaasNewTicket isOpen={isCreating} onOpenChange={setCreating} />
    </>
  )
}
