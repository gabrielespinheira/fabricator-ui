// For a team that plans and ships from one board: the board is the screen,
// edge to edge, under one row that says what it shows. Each project keeps its
// saved views in the sidebar, a drawer on phones. A ticket opens beside a
// board that stays live, or in a drawer on a phone.
//
// The projects, their tickets, the filters and the open ticket live above the
// layout, so turning the device keeps them. Toasts report a new ticket: mount
// your Toaster once, beside the app's portal host.
import * as React from "react"
import { ListTodoIcon, PlusIcon } from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { ScrollView, View } from "react-native"

import { useBoard } from "@/registry/bases/__base__/blocks/board-01/hooks/use-board"
import { type BoardRows } from "@/registry/bases/__base__/blocks/board-01/lib/board-data"
import {
  type BoardTicketDraft,
  getTicketTitle,
  getTicketValue,
  moveTicket,
  setTicketValue,
} from "@/registry/bases/__base__/blocks/board-01/lib/board-model"
import { notifyBoard } from "@/registry/native/blocks/board-01/components/board-controls"
import { BoardHeader } from "@/registry/native/blocks/board-01/components/board-header"
import { BoardNewTicket } from "@/registry/native/blocks/board-01/components/board-new-ticket"
import { BoardSidebar } from "@/registry/native/blocks/board-01/components/board-sidebar"
import {
  BOARD_PROPERTY_ICONS,
  BoardTicketView,
} from "@/registry/native/blocks/board-01/components/board-ticket"
import { AppShell, AppShellMain } from "@/registry/native/ui/app-shell"
import { Button } from "@/registry/native/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/registry/native/ui/empty"
import { Kanban, KanbanBoard } from "@/registry/native/ui/kanban"
import { PropertyIconProvider } from "@/registry/native/ui/properties"
import { type RecordViewMode } from "@/registry/native/ui/record-view"

export function Board01({
  onSignOut,
}: {
  /** Signs the person out, from the menu under the navigation. */
  onSignOut?: () => void
}) {
  return (
    <AppShell storage={null} storageKey="board-01">
      <PropertyIconProvider icons={BOARD_PROPERTY_ICONS}>
        <Board onSignOut={onSignOut} />
      </PropertyIconProvider>
    </AppShell>
  )
}

function Board({ onSignOut }: { onSignOut?: () => void }) {
  const {
    now,
    projects,
    project,
    properties,
    view,
    defaults,
    openId,
    setOpenId,
    createTicket,
    updateTickets,
    ...state
  } = useBoard()
  const [rows, setRows] = React.useState<BoardRows>("none")
  const [mode, setMode] = React.useState<RecordViewMode>("side")
  const [isCreating, setIsCreating] = React.useState(false)
  const rowProperty = rows === "none" ? undefined : rows
  const rowOptions = properties.find(({ id }) => id === rowProperty)?.options

  function addTicket(draft: BoardTicketDraft) {
    const ticket = createTicket(draft)
    updateTickets((tickets) => [ticket, ...tickets])
    notifyBoard(`Created ${ticket.id}`, {
      label: "Open",
      onPress: () => setOpenId(ticket.id),
    })
  }

  return (
    <>
      <BoardSidebar
        projects={projects}
        project={project}
        viewId={state.viewId}
        getCount={state.getCount}
        onNavigate={state.showView}
        onSignOut={onSignOut}
      />
      <AppShellMain>
        <Kanban
          key={project.id}
          label={`${project.name} board`}
          fit={rowProperty ? "content" : "fill"}
          className="min-h-0 flex-1 gap-0"
          items={project.tickets}
          columns={project.columns}
          properties={properties}
          groupBy="status"
          lanes={rowOptions?.map(({ value, label }) => ({
            id: value,
            name: label,
          }))}
          getLaneId={
            rowProperty
              ? (ticket) => {
                  const value = getTicketValue(ticket, rowProperty)
                  return typeof value === "string" ? value : null
                }
              : undefined
          }
          getTitle={getTicketTitle}
          getValue={getTicketValue}
          setValue={setTicketValue}
          moveTo={(ticket, placement) =>
            moveTicket(ticket, placement, rowProperty)
          }
          createItem={({ title, columnId, laneId, value }) =>
            createTicket({
              title,
              description: "",
              values: {
                ...defaults,
                status: value ?? columnId,
                ...(rowProperty && { [rowProperty]: laneId }),
              },
            })
          }
          onCardsChange={(change) => updateTickets(change.apply)}
          onColumnsChange={state.setColumns}
          view={view}
          onViewChange={state.setView}
        >
          {(board) => (
            <>
              <BoardHeader
                board={board}
                project={project}
                rows={rows}
                onRowsChange={setRows}
                onNewTicket={() => setIsCreating(true)}
              />
              <View
                className={cn(
                  "min-h-0 flex-1",
                  // Rows scroll under the edge and end with this space.
                  rowProperty === undefined && "pb-safe-or-3"
                )}
              >
                {project.tickets.length === 0 ? (
                  <BoardEmpty
                    name={project.name}
                    onNewTicket={() => setIsCreating(true)}
                  />
                ) : (
                  <BoardScroller isScrolling={rowProperty !== undefined}>
                    <KanbanBoard
                      board={board}
                      openId={openId}
                      onOpenCard={({ id }) => setOpenId(id)}
                      addLabel="New ticket"
                      className="px-(--density-16) pt-(--density-4)"
                    />
                  </BoardScroller>
                )}
              </View>
              <BoardTicketView
                board={board}
                project={project}
                properties={properties}
                ticketId={openId}
                mode={mode}
                now={now ?? 0}
                onModeChange={setMode}
                onClose={() => setOpenId(null)}
                onTicketChange={state.updateTicket}
                onComment={state.addComment}
              />
            </>
          )}
        </Kanban>
      </AppShellMain>
      <BoardNewTicket
        open={isCreating}
        onOpenChange={setIsCreating}
        project={project}
        properties={properties}
        initialValues={{ ...defaults, status: "planned" }}
        onCreate={addTicket}
      />
    </>
  )
}

/** Rows are as tall as their cards, so the page scrolls them. */
function BoardScroller({
  isScrolling,
  children,
}: {
  isScrolling: boolean
  children: React.ReactNode
}) {
  return isScrolling ? (
    <ScrollView
      className="min-h-0 flex-1"
      contentContainerClassName="pb-safe-or-3"
    >
      {children}
    </ScrollView>
  ) : (
    children
  )
}

function BoardEmpty({
  name,
  onNewTicket,
}: {
  name: string
  onNewTicket: () => void
}) {
  return (
    <Empty className="flex-1">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <ListTodoIcon />
        </EmptyMedia>
        <EmptyTitle>No tickets in {name} yet</EmptyTitle>
        <EmptyDescription>
          Write down the first thing to ship, then drag it across the board.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button size="sm" onPress={onNewTicket}>
          <PlusIcon />
          New ticket
        </Button>
      </EmptyContent>
    </Empty>
  )
}
