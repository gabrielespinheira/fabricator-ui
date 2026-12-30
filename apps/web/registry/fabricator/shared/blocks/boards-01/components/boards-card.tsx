"use client"

import * as React from "react"

import { BoardsChecklist } from "@/registry/bases/__base__/blocks/boards-01/components/boards-checklist"
import {
  BoardsCommentForm,
  BoardsComments,
} from "@/registry/bases/__base__/blocks/boards-01/components/boards-comments"
import {
  BoardsMark,
  notifyBoards,
} from "@/registry/bases/__base__/blocks/boards-01/components/boards-controls"
import { boardsIcons } from "@/registry/bases/__base__/blocks/boards-01/components/boards-icons"
import { type BoardsController } from "@/registry/bases/__base__/blocks/boards-01/hooks/use-boards"
import { storeFiles } from "@/registry/bases/__base__/blocks/boards-01/lib/boards-api"
import {
  type Board,
  type BoardCard,
  FILES,
  getCardValue,
  setCardValue,
} from "@/registry/bases/__base__/blocks/boards-01/lib/boards-model"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/registry/bases/__base__/ui/dropdown-menu"
import { type KanbanController } from "@/registry/bases/__base__/ui/kanban"
import {
  getPropertyCover,
  type PropertyDefinition,
  PropertyList,
} from "@/registry/bases/__base__/ui/properties"
import {
  RecordView,
  RecordViewCover,
  type RecordViewMode,
  RecordViewSection,
} from "@/registry/bases/__base__/ui/record-view"
import { Textarea } from "@/registry/bases/__base__/ui/textarea"

/** One card, opened over its board, which follows every change. */
export function BoardsCard({
  boards,
  board,
  kanban,
  properties,
}: {
  boards: BoardsController
  board: Board
  kanban: KanbanController<BoardCard>
  properties: readonly PropertyDefinition[]
}) {
  const [mode, setMode] = React.useState<RecordViewMode>("center")
  const { card: open, now, changeCard } = boards
  // The card that was open stays drawn while its view leaves.
  const [shown, setShown] = React.useState(open)
  if (open && open !== shown) setShown(open)
  const card = open ?? shown
  if (!card) return null

  const change = (update: Partial<BoardCard>) =>
    changeCard(card.id, (entry) => ({ ...entry, ...update }))
  const files = properties.find(({ id }) => id === FILES)
  const cover = files && getPropertyCover(files, card.files)
  const list = board.lists.find(({ id }) => id === card.listId)

  return (
    <RecordView
      open={open !== undefined}
      onOpenChange={(isOpen) => {
        if (!isOpen) boards.openCard(null)
      }}
      mode={mode}
      onModeChange={setMode}
      title={card.title}
      onTitleChange={(title) => change({ title })}
      context={
        <>
          <BoardsMark board={board} />
          <span className="truncate">{board.name}</span>
          {list && (
            <>
              <span aria-hidden>/</span>
              <span className="truncate text-foreground">{list.name}</span>
            </>
          )}
        </>
      }
      actions={
        <BoardsCardMenu
          boards={boards}
          board={board}
          card={card}
          onDelete={() => {
            boards.openCard(null)
            kanban.remove([card.id])
          }}
        />
      }
      cover={cover && <RecordViewCover src={cover.url} alt={cover.name} />}
      aside={
        <PropertyList
          key={card.id}
          properties={properties.filter(({ isReadOnly }) => !isReadOnly)}
          getValue={(id) => getCardValue(card, id)}
          onValueChange={(id, value) =>
            changeCard(card.id, (entry) => setCardValue(entry, id, value))
          }
          onFilesAdd={(_, added) =>
            storeFiles(
              added.map((file) => ({
                name: file.name,
                type: file.type,
                size: file.size,
                uri: URL.createObjectURL(file),
              }))
            )
          }
        />
      }
      footer={
        <BoardsCommentForm
          key={card.id}
          onComment={(text) => boards.comment(card.id, text)}
        />
      }
    >
      <RecordViewSection title="Description">
        <Textarea
          key={card.id}
          aria-label="Description"
          placeholder="What should someone know before they start?"
          className="field-sizing-content resize-none leading-normal"
          defaultValue={card.description}
          onBlur={(event) => {
            const description = event.target.value
            if (description !== card.description) change({ description })
          }}
        />
      </RecordViewSection>
      <BoardsChecklist
        key={`checklist-${card.id}`}
        checklist={card.checklist}
        onChecklistChange={(checklist) => change({ checklist })}
      />
      <BoardsComments
        key={`comments-${card.id}`}
        comments={card.comments}
        now={now}
      />
    </RecordView>
  )
}

function BoardsCardMenu({
  boards,
  board,
  card,
  onDelete,
}: {
  boards: BoardsController
  board: Board
  card: BoardCard
  onDelete: () => void
}) {
  const others = boards.boards.filter(({ id }) => id !== board.id)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="ghost" size="icon-sm" aria-label="Card actions" />
        }
      >
        {boardsIcons.more}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-auto min-w-44">
        {others.length > 0 && (
          <>
            <DropdownMenuGroup>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  {boardsIcons.move}
                  Move to board
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  <DropdownMenuGroup>
                    {others.map((entry) => (
                      <DropdownMenuItem
                        key={entry.id}
                        onClick={() => {
                          boards.moveToBoard(card.id, entry.id)
                          notifyBoards(`Moved to ${entry.name}`, {
                            label: "Open",
                            onSelect: () => boards.openBoard(entry.id, card.id),
                          })
                        }}
                      >
                        <BoardsMark board={entry} />
                        {entry.name}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuGroup>
                </DropdownMenuSubContent>
              </DropdownMenuSub>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
          </>
        )}
        <DropdownMenuGroup>
          <DropdownMenuItem variant="destructive" onClick={onDelete}>
            {boardsIcons.trash}
            Delete card
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
