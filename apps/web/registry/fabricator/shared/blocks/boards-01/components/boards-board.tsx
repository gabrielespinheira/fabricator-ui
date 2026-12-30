"use client"

import * as React from "react"
import { cn } from "cn"

import { BoardsPictureDialog } from "@/registry/bases/__base__/blocks/boards-01/components/boards-background"
import { BoardsCard } from "@/registry/bases/__base__/blocks/boards-01/components/boards-card"
import {
  BoardsIconButton,
  BoardsStarButton,
} from "@/registry/bases/__base__/blocks/boards-01/components/boards-controls"
import { boardsIcons } from "@/registry/bases/__base__/blocks/boards-01/components/boards-icons"
import { type BoardsController } from "@/registry/bases/__base__/blocks/boards-01/hooks/use-boards"
import {
  getBackground,
  LABEL_OPTIONS,
  PEOPLE,
} from "@/registry/bases/__base__/blocks/boards-01/lib/boards-data"
import {
  type Board,
  type BoardCard,
  createCard,
  getCardValue,
  getProperties,
  LIST,
  PEOPLE as PEOPLE_PROPERTY,
  setCardValue,
} from "@/registry/bases/__base__/blocks/boards-01/lib/boards-model"
import {
  getOptionFilter,
  toggleOptionFilter,
} from "@/registry/bases/__base__/lib/property-model"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/registry/bases/__base__/ui/alert-dialog"
import {
  AppShellContent,
  AppShellHeader,
} from "@/registry/bases/__base__/ui/app-shell"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/registry/bases/__base__/ui/dropdown-menu"
import {
  Kanban,
  KanbanBoard,
  type KanbanController,
  KanbanToolbar,
} from "@/registry/bases/__base__/ui/kanban"
import { PropertyAvatar } from "@/registry/bases/__base__/ui/properties"

const getTitle = (card: BoardCard) => card.title

/** A board: its lists over its picture, under one row that names and filters it. */
export function BoardsBoard({
  boards,
  board,
  isPhone,
}: {
  boards: BoardsController
  board: Board
  isPhone: boolean
}) {
  const { lists } = board
  const properties = React.useMemo(
    () => getProperties(lists, LABEL_OPTIONS, PEOPLE),
    [lists]
  )
  const background = getBackground(board.backgroundId)
  const change = (update: (board: Board) => Board) =>
    boards.change(board.id, update)

  return (
    <Kanban
      label={board.name}
      fit="fill"
      className="min-h-0 flex-1 gap-0"
      items={board.cards}
      columns={lists}
      properties={properties}
      groupBy={LIST}
      getTitle={getTitle}
      getValue={getCardValue}
      setValue={setCardValue}
      createItem={({ title, columnId }) => createCard(title, columnId)}
      onCardsChange={({ apply }) =>
        change((entry) => ({ ...entry, cards: apply(entry.cards) }))
      }
      onColumnsChange={(next) => change((entry) => ({ ...entry, lists: next }))}
    >
      {(kanban) => (
        <>
          <AppShellHeader
            trigger={isPhone ? "never" : "auto"}
            className="pe-(--density-12)"
          >
            {isPhone && (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Back to Home"
                onClick={boards.goHome}
                className="-ms-(--density-8) shrink-0"
              >
                {boardsIcons.back}
              </Button>
            )}
            <KanbanToolbar
              board={kanban}
              className="min-w-0 flex-1"
              controls={null}
              title={
                <BoardsName
                  key={board.name}
                  name={board.name}
                  onNameChange={(name) =>
                    change((entry) => ({ ...entry, name }))
                  }
                />
              }
            >
              <BoardsFaces board={kanban} />
              {!isPhone && (
                <BoardsStarButton
                  board={board}
                  onStarChange={(isStarred) =>
                    change((entry) => ({ ...entry, isStarred }))
                  }
                />
              )}
              <BoardsMenu boards={boards} board={board} isPhone={isPhone} />
            </KanbanToolbar>
          </AppShellHeader>
          <AppShellContent className="relative flex min-h-0 flex-col overflow-hidden">
            {background && (
              <img
                key={background.id}
                src={background.src}
                alt=""
                className="absolute inset-0 size-full bg-cover bg-center object-cover dark:brightness-75"
                // Home has it already, so the board never opens on nothing.
                style={{ backgroundImage: `url("${background.thumbnail}")` }}
              />
            )}
            <KanbanBoard
              board={kanban}
              surface={background ? "solid" : "wash"}
              openId={boards.card?.id}
              onOpenCard={({ id }) => boards.openCard(id)}
              addLabel="Add a card"
              className={cn(
                "scroll-px-(--density-16) p-(--density-16)",
                !background && "pt-(--density-4)"
              )}
            />
          </AppShellContent>
          <BoardsCard
            boards={boards}
            board={board}
            kanban={kanban}
            properties={properties}
          />
        </>
      )}
    </Kanban>
  )
}

/** The board's name, changed where it's read. */
function BoardsName({
  name,
  onNameChange,
}: {
  name: string
  onNameChange: (name: string) => void
}) {
  return (
    <>
      <h1 className="sr-only">{name}</h1>
      <input
        aria-label="Board name"
        autoComplete="off"
        className="field-sizing-content max-w-full min-w-12 truncate rounded-(--radius-control) bg-transparent px-(--density-8) py-(--density-4) font-[inherit] outline-none hover:bg-hover focus-visible:bg-hover focus-visible:ring-1 focus-visible:ring-foreground/50 focus-visible:ring-inset"
        defaultValue={name}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return
          if (event.key === "Escape") event.currentTarget.value = name
          else if (event.key !== "Enter") return
          event.currentTarget.blur()
        }}
        onBlur={(event) => {
          const next = event.target.value.trim()
          if (next && next !== name) onNameChange(next)
          else event.target.value = name
        }}
      />
    </>
  )
}

/** Who has a card here. A face shows that person's. */
function BoardsFaces({ board }: { board: KanbanController<BoardCard> }) {
  const property = board.properties.find(({ id }) => id === PEOPLE_PROPERTY)
  const picked = getOptionFilter(board.view.filters, PEOPLE_PROPERTY)
  const cards = [...board.byId.values()]
  const people = PEOPLE.filter(({ value }) =>
    cards.some(({ personIds }) => personIds.includes(value))
  )
  if (!property || people.length < 2) return null
  return (
    <div
      role="group"
      aria-label="Filter by person"
      className="flex items-center @max-4xl/kanban-toolbar:hidden"
    >
      {people.map((person) => {
        const isPicked = picked.includes(person.value)
        return (
          <BoardsIconButton
            key={person.value}
            label={person.label}
            isPressed={isPicked}
            onClick={() =>
              board.setView({
                ...board.view,
                filters: toggleOptionFilter(
                  board.view.filters,
                  property,
                  person.value
                ),
              })
            }
            className="-ms-(--density-6) size-(--density-28) rounded-full p-0 first:ms-0 hover:z-1 hover:bg-transparent aria-pressed:z-1 aria-pressed:bg-transparent"
          >
            <PropertyAvatar
              person={person}
              className={cn(
                "size-(--density-24) ring-2 transition-opacity duration-feedback ease-feedback",
                isPicked ? "ring-primary-mark" : "ring-background",
                picked.length > 0 && !isPicked && "opacity-45 hover:opacity-100"
              )}
            />
          </BoardsIconButton>
        )
      })}
    </div>
  )
}

function BoardsMenu({
  boards,
  board,
  isPhone,
}: {
  boards: BoardsController
  board: Board
  isPhone: boolean
}) {
  const [dialog, setDialog] = React.useState<"picture" | "delete" | null>(null)
  const count = board.cards.length
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button variant="ghost" size="icon-sm" aria-label="Board options" />
          }
        >
          {boardsIcons.more}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-auto min-w-44">
          <DropdownMenuGroup>
            {isPhone && (
              <DropdownMenuItem
                onClick={() =>
                  boards.change(board.id, (entry) => ({
                    ...entry,
                    isStarred: !entry.isStarred,
                  }))
                }
              >
                {boardsIcons.star}
                {board.isStarred ? "Remove star" : "Star"}
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onClick={() => setDialog("picture")}>
              {boardsIcons.picture}
              Change picture
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuItem
              variant="destructive"
              onClick={() => setDialog("delete")}
            >
              {boardsIcons.trash}
              Delete board
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <BoardsPictureDialog
        open={dialog === "picture"}
        onOpenChange={(open) => setDialog(open ? "picture" : null)}
        value={board.backgroundId}
        onValueChange={(backgroundId) =>
          boards.change(board.id, (entry) => ({ ...entry, backgroundId }))
        }
      />
      <AlertDialog
        open={dialog === "delete"}
        onOpenChange={(open) => setDialog(open ? "delete" : null)}
      >
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {board.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              {count === 0
                ? "The board has no cards on it."
                : `Its ${count === 1 ? "card goes" : `${count} cards go`} with it, for everyone. You can’t undo this.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => boards.removeBoard(board.id)}
            >
              Delete board
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
