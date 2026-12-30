import * as React from "react"
import {
  ChevronLeftIcon,
  EllipsisIcon,
  ImageIcon,
  StarIcon,
  Trash2Icon,
} from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { Image, Pressable, TextInput, View } from "react-native"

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
import { BoardsPictureDialog } from "@/registry/native/blocks/boards-01/components/boards-background"
import { BoardsCard } from "@/registry/native/blocks/boards-01/components/boards-card"
import {
  BoardsStarButton,
  useIconSize,
} from "@/registry/native/blocks/boards-01/components/boards-controls"
import {
  reaches,
  useContentWidth,
} from "@/registry/native/hooks/use-content-width"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/registry/native/ui/alert-dialog"
import { AppShellHeader } from "@/registry/native/ui/app-shell"
import { Button } from "@/registry/native/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/registry/native/ui/dropdown-menu"
import {
  Kanban,
  KanbanBoard,
  type KanbanController,
  KanbanToolbar,
} from "@/registry/native/ui/kanban"
import { PropertyAvatar } from "@/registry/native/ui/properties"

const getTitle = (card: BoardCard) => card.title

/** A board: its lists over its picture, under one row that names and filters it. */
export function BoardsBoard({
  boards,
  board,
  onBack,
}: {
  boards: BoardsController
  board: Board
  /** Phones only: the sidebar isn't there to go back to. */
  onBack?: () => void
}) {
  const { width, onLayout } = useContentWidth()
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
          <AppShellHeader trigger={onBack ? "never" : "auto"}>
            {onBack ? (
              <Button
                variant="ghost"
                size="icon"
                accessibilityLabel="Back to Home"
                onPress={onBack}
                className="-ms-(--density-8) shrink-0"
              >
                <ChevronLeftIcon />
              </Button>
            ) : null}
            <View className="min-w-0 flex-1" onLayout={onLayout}>
              <KanbanToolbar
                board={kanban}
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
                {reaches(width, "4xl") ? <BoardsFaces board={kanban} /> : null}
                {onBack ? null : (
                  <BoardsStarButton
                    board={board}
                    onStarChange={(isStarred) =>
                      change((entry) => ({ ...entry, isStarred }))
                    }
                  />
                )}
                <BoardsMenu
                  boards={boards}
                  board={board}
                  hasStar={onBack !== undefined}
                />
              </KanbanToolbar>
            </View>
          </AppShellHeader>
          <View className="min-h-0 flex-1 overflow-hidden">
            {background ? (
              <>
                {/* Home has the small one already, so the board never opens on nothing. */}
                <Image
                  source={{ uri: background.thumbnail }}
                  resizeMode="cover"
                  className="absolute inset-0 size-full"
                />
                <Image
                  source={{ uri: background.src }}
                  resizeMode="cover"
                  className="absolute inset-0 size-full"
                />
                <View className="absolute inset-0 dark:bg-black/25" />
              </>
            ) : null}
            <View className="pb-safe-or-3 min-h-0 flex-1 pt-(--density-12)">
              <KanbanBoard
                board={kanban}
                surface={background ? "solid" : "wash"}
                openId={boards.card?.id}
                onOpenCard={({ id }) => boards.openCard(id)}
                addLabel="Add a card"
                className="px-(--density-16)"
              />
            </View>
          </View>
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
  const ref = React.useRef<React.ComponentRef<typeof TextInput>>(null)
  const draft = React.useRef(name)
  return (
    <TextInput
      ref={ref}
      accessibilityLabel="Board name"
      autoComplete="off"
      returnKeyType="done"
      selectionColorClassName="accent-primary"
      className="min-w-12 shrink p-0 font-heading text-(length:--type-h3-size) font-semibold text-foreground"
      defaultValue={name}
      onChangeText={(text) => {
        draft.current = text
      }}
      onEndEditing={() => {
        const next = draft.current.trim()
        if (next && next !== name) onNameChange(next)
        else ref.current?.setNativeProps({ text: name })
      }}
    />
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
    <View
      role="group"
      accessibilityLabel="Filter by person"
      className="flex-row items-center"
    >
      {people.map((person, index) => {
        const isPicked = picked.includes(person.value)
        return (
          <Pressable
            key={person.value}
            accessibilityRole="button"
            accessibilityLabel={person.label}
            accessibilityState={{ selected: isPicked }}
            hitSlop={{ top: 8, bottom: 8 }}
            onPress={() =>
              board.setView({
                ...board.view,
                filters: toggleOptionFilter(
                  board.view.filters,
                  property,
                  person.value
                ),
              })
            }
            className={cn(
              "rounded-full border-2",
              index > 0 && "-ms-(--density-6)",
              isPicked ? "z-1 border-primary-mark" : "border-app-shell-main",
              picked.length > 0 && !isPicked && "opacity-45"
            )}
          >
            <PropertyAvatar person={person} />
          </Pressable>
        )
      })}
    </View>
  )
}

function BoardsMenu({
  boards,
  board,
  hasStar,
}: {
  boards: BoardsController
  board: Board
  /** Where the header has no room for the star itself. */
  hasStar: boolean
}) {
  const [dialog, setDialog] = React.useState<"picture" | "delete" | null>(null)
  const count = board.cards.length
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size={useIconSize()}
              accessibilityLabel="Board options"
            />
          }
        >
          <EllipsisIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuGroup>
            {hasStar ? (
              <DropdownMenuItem
                onPress={() =>
                  boards.change(board.id, (entry) => ({
                    ...entry,
                    isStarred: !entry.isStarred,
                  }))
                }
              >
                <StarIcon />
                {board.isStarred ? "Remove star" : "Star"}
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuItem onPress={() => setDialog("picture")}>
              <ImageIcon />
              Change picture
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuItem
              variant="destructive"
              onPress={() => setDialog("delete")}
            >
              <Trash2Icon />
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
            <AlertDialogTitle>{`Delete ${board.name}?`}</AlertDialogTitle>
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
              onPress={() => {
                setDialog(null)
                boards.removeBoard(board.id)
              }}
            >
              Delete board
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
