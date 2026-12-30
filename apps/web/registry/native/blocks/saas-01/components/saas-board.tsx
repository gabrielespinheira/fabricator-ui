import * as React from "react"
import { View } from "react-native"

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
import { SaasNewTicket } from "@/registry/native/blocks/saas-01/components/saas-dialogs"
import { saasIcons } from "@/registry/native/blocks/saas-01/components/saas-icons"
import {
  SaasHeader,
  SaasLinkButton,
  SaasPage,
} from "@/registry/native/blocks/saas-01/components/saas-parts"
import { Button } from "@/registry/native/ui/button"
import { Kanban, KanbanBoard } from "@/registry/native/ui/kanban"
import { PropertyList } from "@/registry/native/ui/properties"
import {
  RecordView,
  type RecordViewMode,
  RecordViewSection,
} from "@/registry/native/ui/record-view"
import { Text } from "@/registry/native/ui/text"
import { Textarea } from "@/registry/native/ui/textarea"

export function SaasBoard() {
  const { state, dispatch, open } = useSaas()
  const { isLoading } = useSaasQuery("board")
  const [mode, setMode] = React.useState<RecordViewMode>("side")
  const [isCreating, setCreating] = React.useState(false)
  const openId = state.isDetail ? (state.open.board ?? null) : null
  // Kept for the panel's way out, once nothing is open.
  const ticket = state.tickets.find(({ id }) => id === state.open.board)

  const update = (id: string, change: (ticket: SaasTicket) => SaasTicket) =>
    dispatch({
      type: "tickets",
      change: (tickets) =>
        tickets.map((entry) => (entry.id === id ? change(entry) : entry)),
    })

  return (
    <>
      <SaasHeader title="Board">
        <Button size="sm" onPress={() => setCreating(true)}>
          {saasIcons.add}
          New ticket
        </Button>
      </SaasHeader>
      <SaasPage className="pb-safe-or-3">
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
              className="px-(--density-16) pt-(--density-4)"
            />
          )}
        </Kanban>
      </SaasPage>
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
          <Text variant="sm" tone="muted" tabular numberOfLines={1}>
            Product / {ticket?.id}
          </Text>
        }
        aside={
          ticket ? (
            <PropertyList
              key={ticket.id}
              properties={TICKET_PROPERTIES}
              getValue={(id) => getTicketValue(ticket, id)}
              onValueChange={(id, value) =>
                update(ticket.id, (entry) => setTicketValue(entry, id, value))
              }
            />
          ) : undefined
        }
      >
        {ticket ? (
          <React.Fragment key={ticket.id}>
            <RecordViewSection title="Description">
              <TicketDescription
                description={ticket.description}
                onChange={(description) =>
                  update(ticket.id, (entry) => ({ ...entry, description }))
                }
              />
            </RecordViewSection>
            {ticket.id === NORTHWIND.ticket ? (
              <RecordViewSection title="Linked">
                <View className="flex-row flex-wrap gap-(--density-gap-8)">
                  {BUG_LINKS.map((link) => (
                    <SaasLinkButton key={link.app} link={link} onOpen={open} />
                  ))}
                </View>
              </RecordViewSection>
            ) : null}
          </React.Fragment>
        ) : null}
      </RecordView>
      <SaasNewTicket isOpen={isCreating} onOpenChange={setCreating} />
    </>
  )
}

/** Saved on leaving the field, and on leaving the ticket with it focused. */
function TicketDescription({
  description = "",
  onChange,
}: {
  description?: string
  onChange: (description: string) => void
}) {
  const [draft, setDraft] = React.useState(description)
  const save = React.useEffectEvent(() => {
    if (draft !== description) onChange(draft)
  })
  React.useEffect(() => () => save(), [])
  return (
    <Textarea
      accessibilityLabel="Description"
      placeholder="Add a description"
      className="min-h-20"
      value={draft}
      onChangeText={setDraft}
      onBlur={() => save()}
    />
  )
}
