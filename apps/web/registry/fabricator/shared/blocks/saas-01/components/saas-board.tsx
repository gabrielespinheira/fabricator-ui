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
  BOARD_COLUMNS,
  BOARD_VIEW,
  BUG_LINKS,
  getTicketValue,
  setTicketValue,
  TICKET_PROPERTIES,
  waitForTickets,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-board-data"
import {
  createTicket,
  NORTHWIND,
  type SaasTicket,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import { AppShellContent } from "@/registry/bases/__base__/ui/app-shell"
import { Button } from "@/registry/bases/__base__/ui/button"
import { Kanban, KanbanBoard } from "@/registry/bases/__base__/ui/kanban"
import { PropertyList } from "@/registry/bases/__base__/ui/properties"
import {
  RecordView,
  type RecordViewMode,
  RecordViewSection,
} from "@/registry/bases/__base__/ui/record-view"
import { Textarea } from "@/registry/bases/__base__/ui/textarea"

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
          columns={BOARD_COLUMNS}
          properties={TICKET_PROPERTIES}
          groupBy="status"
          defaultView={BOARD_VIEW}
          getTitle={({ title }) => title}
          getValue={getTicketValue}
          setValue={setTicketValue}
          createItem={({ title, value }) =>
            createTicket(state, title, String(value))
          }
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
              properties={TICKET_PROPERTIES}
              getValue={(id) => getTicketValue(ticket, id)}
              onValueChange={(id, value) =>
                update(ticket.id, (entry) => setTicketValue(entry, id, value))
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
