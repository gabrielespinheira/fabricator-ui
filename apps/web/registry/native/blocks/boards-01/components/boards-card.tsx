import * as React from "react"
import {
  ArrowRightIcon,
  EllipsisIcon,
  MessageSquareIcon,
  Trash2Icon,
} from "@fabricator-ui/icons-react-native"

import { type BoardsController } from "@/registry/bases/__base__/blocks/boards-01/hooks/use-boards"
import {
  type Board,
  type BoardCard,
  FILES,
  getCardValue,
  setCardValue,
} from "@/registry/bases/__base__/blocks/boards-01/lib/boards-model"
import { BoardsChecklist } from "@/registry/native/blocks/boards-01/components/boards-checklist"
import {
  BoardsCommentForm,
  BoardsComments,
} from "@/registry/native/blocks/boards-01/components/boards-comments"
import {
  BoardsMark,
  notifyBoards,
  useIconSize,
} from "@/registry/native/blocks/boards-01/components/boards-controls"
import { Button } from "@/registry/native/ui/button"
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
} from "@/registry/native/ui/dropdown-menu"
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

/** The icon the board's properties name beyond the ones Properties draws. */
export const BOARDS_PROPERTY_ICONS = { comments: <MessageSquareIcon /> }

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
  // Read here: the card opens in a portal, out of the shell.
  const iconSize = useIconSize()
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
          <Text tone="muted" numberOfLines={1} className="min-w-0 shrink">
            {board.name}
          </Text>
          {list ? (
            <>
              <Text tone="muted">/</Text>
              <Text numberOfLines={1} className="shrink-0">
                {list.name}
              </Text>
            </>
          ) : null}
        </>
      }
      actions={
        <BoardsCardMenu
          boards={boards}
          board={board}
          card={card}
          iconSize={iconSize}
          onDelete={() => {
            boards.openCard(null)
            kanban.remove([card.id])
          }}
        />
      }
      cover={cover && <RecordViewCover src={cover.url} alt={cover.name} />}
      aside={
        // The card opens in a portal, out of the page's own provider. Files are
        // added by link: pass onFilesAdd to open your app's picker, and keep
        // what it answers with storeFiles, from lib/boards-api.
        <PropertyIconProvider icons={BOARDS_PROPERTY_ICONS}>
          <PropertyList
            key={card.id}
            properties={properties.filter(({ isReadOnly }) => !isReadOnly)}
            getValue={(id) => getCardValue(card, id)}
            onValueChange={(id, value) =>
              changeCard(card.id, (entry) => setCardValue(entry, id, value))
            }
          />
        </PropertyIconProvider>
      }
      footer={
        <BoardsCommentForm
          key={card.id}
          onComment={(text) => boards.comment(card.id, text)}
        />
      }
    >
      <RecordViewSection title="Description">
        <BoardsDescription
          key={card.id}
          description={card.description}
          onSave={(description) => change({ description })}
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

/** Saved on leaving the field, or on closing the card over it. */
function BoardsDescription({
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
      placeholder="What should someone know before they start?"
      defaultValue={description}
      onChangeText={(text) => {
        draft.current = text
      }}
      onEndEditing={() => save()}
    />
  )
}

function BoardsCardMenu({
  boards,
  board,
  card,
  iconSize,
  onDelete,
}: {
  boards: BoardsController
  board: Board
  card: BoardCard
  iconSize: ReturnType<typeof useIconSize>
  onDelete: () => void
}) {
  const others = boards.boards.filter(({ id }) => id !== board.id)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size={iconSize}
            accessibilityLabel="Card actions"
          />
        }
      >
        <EllipsisIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {others.length > 0 ? (
          <>
            <DropdownMenuGroup>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  <ArrowRightIcon />
                  Move to board
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  {others.map((entry) => (
                    <DropdownMenuItem
                      key={entry.id}
                      onPress={() => {
                        boards.moveToBoard(card.id, entry.id)
                        notifyBoards(`Moved to ${entry.name}`, {
                          label: "Open",
                          onPress: () => boards.openBoard(entry.id, card.id),
                        })
                      }}
                    >
                      <BoardsMark board={entry} />
                      {entry.name}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
          </>
        ) : null}
        <DropdownMenuGroup>
          <DropdownMenuItem variant="destructive" onPress={onDelete}>
            <Trash2Icon />
            Delete card
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
