import * as React from "react"
import {
  CopyIcon,
  MessageSquareIcon,
  Trash2Icon,
} from "@fabricator-ui/icons-react-native"
import * as Clipboard from "expo-clipboard"

import { type BoardProject } from "@/registry/bases/__base__/blocks/board-01/lib/board-data"
import {
  type BoardTicket,
  getTicketValue,
  setTicketValue,
} from "@/registry/bases/__base__/blocks/board-01/lib/board-model"
import {
  BoardActivityList,
  BoardCommentForm,
} from "@/registry/native/blocks/board-01/components/board-activity"
import {
  BoardMenuButton,
  notifyBoard,
} from "@/registry/native/blocks/board-01/components/board-controls"
import { BoardProjectMark } from "@/registry/native/blocks/board-01/components/board-project-mark"
import { BoardSubtasks } from "@/registry/native/blocks/board-01/components/board-subtasks"
import { useAppShell } from "@/registry/native/ui/app-shell"
import { type KanbanController } from "@/registry/native/ui/kanban"
import {
  getPropertyCover,
  type PropertyDefinition,
  PropertyIconProvider,
  PropertyList,
} from "@/registry/native/ui/properties"
import {
  RecordView,
  RecordViewCover,
  type RecordViewMode,
  RecordViewSection,
} from "@/registry/native/ui/record-view"
import { Text } from "@/registry/native/ui/text"
import { Textarea } from "@/registry/native/ui/textarea"

/** The icons the board's properties name beyond the ones Properties draws. */
export const BOARD_PROPERTY_ICONS = { comments: <MessageSquareIcon /> }

/** Where the board lives on the web, so a link opens for anyone. */
const getTicketAddress = (ticketId: string) =>
  `https://acme.com/board?ticket=${ticketId}`

/** One ticket: beside a board that stays live, or a drawer on phones. */
export function BoardTicketView({
  board,
  project,
  properties,
  ticketId,
  mode,
  now,
  onModeChange,
  onClose,
  onTicketChange,
  onComment,
}: {
  board: KanbanController<BoardTicket>
  project: BoardProject
  properties: readonly PropertyDefinition[]
  ticketId: string | null
  mode: RecordViewMode
  now: number
  onModeChange: (mode: RecordViewMode) => void
  onClose: () => void
  onTicketChange: (
    ticketId: string,
    change: (ticket: BoardTicket) => BoardTicket
  ) => void
  onComment: (ticketId: string, text: string) => void
}) {
  const { size } = useAppShell()
  const ticket = ticketId === null ? undefined : board.byId.get(ticketId)
  const cover = ticket
    ? properties
        .map((property) =>
          getPropertyCover(property, getTicketValue(ticket, property.id))
        )
        .find(Boolean)
    : undefined
  return (
    <RecordView
      open={ticketId !== null}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      mode={mode}
      onModeChange={onModeChange}
      title={ticket?.title ?? "Ticket"}
      onTitleChange={(title) => {
        if (ticket) onTicketChange(ticket.id, (entry) => ({ ...entry, title }))
      }}
      state={ticket ? "ready" : "missing"}
      context={
        <>
          <BoardProjectMark projectId={project.id} />
          <Text tone="muted" numberOfLines={1} className="min-w-0 shrink">
            {project.name}
          </Text>
          <Text tone="muted">/</Text>
          <Text numberOfLines={1} className="shrink-0 tabular-nums">
            {ticketId}
          </Text>
        </>
      }
      onCopyLink={() => {
        if (ticket) void Clipboard.setStringAsync(getTicketAddress(ticket.id))
      }}
      actions={
        ticket ? (
          <BoardMenuButton
            label="Ticket actions"
            size={size === "phone" ? "icon" : "icon-sm"}
            entries={[
              {
                id: "copy",
                label: "Copy ID",
                icon: <CopyIcon />,
                onSelect: () => {
                  void Clipboard.setStringAsync(ticket.id)
                  notifyBoard(`Copied ${ticket.id}`)
                },
              },
              {
                id: "delete",
                label: "Delete ticket",
                icon: <Trash2Icon />,
                isDestructive: true,
                onSelect: () => {
                  onClose()
                  board.remove([ticket.id])
                },
              },
            ]}
          />
        ) : null
      }
      cover={cover && <RecordViewCover src={cover.url} alt={cover.name} />}
      aside={
        ticket ? (
          // The ticket opens in a portal, out of the page's own provider. Files
          // are added by link: pass onFilesAdd to open your app's picker.
          <PropertyIconProvider icons={BOARD_PROPERTY_ICONS}>
            <PropertyList
              key={ticket.id}
              properties={properties}
              getValue={(id) => getTicketValue(ticket, id)}
              onValueChange={(id, value) =>
                onTicketChange(ticket.id, (entry) =>
                  setTicketValue(entry, id, value)
                )
              }
            />
          </PropertyIconProvider>
        ) : null
      }
      footer={
        ticket ? (
          <BoardCommentForm
            key={ticket.id}
            onComment={(text) => onComment(ticket.id, text)}
          />
        ) : null
      }
    >
      {ticket ? (
        <>
          <RecordViewSection title="Description">
            <BoardDescription
              key={ticket.id}
              description={ticket.description}
              onSave={(description) =>
                onTicketChange(ticket.id, (entry) => ({
                  ...entry,
                  description,
                }))
              }
            />
          </RecordViewSection>
          <BoardSubtasks
            key={ticket.id}
            subtasks={ticket.subtasks}
            onSubtasksChange={(subtasks) =>
              onTicketChange(ticket.id, (entry) => ({ ...entry, subtasks }))
            }
          />
          <BoardActivityList
            key={`activity-${ticket.id}`}
            activity={ticket.activity}
            properties={properties}
            now={now}
          />
        </>
      ) : null}
    </RecordView>
  )
}

/** Saved on leaving the field, or on closing the ticket over it. */
function BoardDescription({
  description,
  onSave,
}: {
  description: string
  onSave: (description: string) => void
}) {
  const draft = React.useRef(description)
  const save = React.useEffectEvent(() => {
    if (draft.current !== description) onSave(draft.current)
  })
  React.useEffect(() => () => save(), [])
  return (
    <Textarea
      accessibilityLabel="Description"
      placeholder="Add a description"
      defaultValue={description}
      onChangeText={(text) => {
        draft.current = text
      }}
      onEndEditing={() => save()}
    />
  )
}
