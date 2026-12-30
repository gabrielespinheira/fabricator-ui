import { Columns3Icon, PlusIcon } from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { Pressable, View } from "react-native"

import { type BoardsController } from "@/registry/bases/__base__/blocks/boards-01/hooks/use-boards"
import {
  formatDue,
  getDueState,
  type UpNext,
} from "@/registry/bases/__base__/blocks/boards-01/lib/boards-model"
import {
  BoardsMark,
  notifyBoards,
} from "@/registry/native/blocks/boards-01/components/boards-controls"
import {
  BoardsAccount,
  BoardsWorkspaces,
} from "@/registry/native/blocks/boards-01/components/boards-nav"
import { BoardsTile } from "@/registry/native/blocks/boards-01/components/boards-tile"
import {
  reaches,
  useContentWidth,
} from "@/registry/native/hooks/use-content-width"
import {
  AppShellContent,
  AppShellHeader,
  AppShellPageTitle,
} from "@/registry/native/ui/app-shell"
import { Button } from "@/registry/native/ui/button"
import { Checkbox } from "@/registry/native/ui/checkbox"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/registry/native/ui/empty"
import { Text } from "@/registry/native/ui/text"

const TILE_WIDTH = 240
const TILE_GAP = 20

/** As many tiles as fit, each as wide as its share. */
function getTileWidth(width: number) {
  const count = Math.max(
    1,
    Math.floor((width + TILE_GAP) / (TILE_WIDTH + TILE_GAP))
  )
  return Math.floor((width - TILE_GAP * (count - 1)) / count)
}

/** What's due on any board, then the boards. */
export function BoardsHome({
  boards,
  isPhone,
  onNewBoard,
}: {
  boards: BoardsController
  isPhone: boolean
  onNewBoard: () => void
}) {
  const { width, onLayout } = useContentWidth()
  const { upNext, today } = boards
  const isWide = reaches(width, "lg")
  return (
    <>
      <AppShellHeader trigger={isPhone ? "never" : "auto"}>
        {isPhone ? <BoardsWorkspaces size="mark" /> : null}
        <AppShellPageTitle className="min-w-0 flex-1">Home</AppShellPageTitle>
        <View className="flex-row items-center gap-(--density-4)">
          {isPhone ? (
            <>
              <Button
                size="icon"
                variant="ghost"
                accessibilityLabel="New board"
                onPress={onNewBoard}
              >
                <PlusIcon />
              </Button>
              <BoardsAccount variant="mark" />
            </>
          ) : (
            <Button size="sm" onPress={onNewBoard}>
              <PlusIcon />
              New board
            </Button>
          )}
        </View>
      </AppShellHeader>
      <AppShellContent size="lg">
        {boards.boards.length === 0 ? (
          <Empty className="py-(--density-48)">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Columns3Icon />
              </EmptyMedia>
              <EmptyTitle>Start your first board</EmptyTitle>
              <EmptyDescription>
                Anything with steps fits: a move, a trip, a launch.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button size="sm" onPress={onNewBoard}>
                <PlusIcon />
                New board
              </Button>
            </EmptyContent>
          </Empty>
        ) : (
          <View className="gap-(--density-gap-40)" onLayout={onLayout}>
            <View className="gap-(--density-8)">
              <Text variant="h4" role="heading">
                Up next
              </Text>
              {upNext.length === 0 ? (
                <Text tone="muted">Nothing of yours is due this week.</Text>
              ) : (
                <View>
                  {upNext.map((entry, index) => (
                    <BoardsUpNextRow
                      key={entry.card.id}
                      entry={entry}
                      today={today}
                      isWide={isWide}
                      isFirst={index === 0}
                      onOpen={() =>
                        boards.openBoard(entry.board.id, entry.card.id)
                      }
                      onFinish={() => {
                        const undo = boards.finish(entry.board, entry.card.id)
                        notifyBoards(`Finished “${entry.card.title}”`, {
                          label: "Undo",
                          onPress: undo,
                        })
                      }}
                    />
                  ))}
                </View>
              )}
            </View>
            <View className="gap-(--density-12)">
              <Text variant="h4" role="heading">
                Boards
              </Text>
              {width > 0 ? (
                <View
                  className="flex-row flex-wrap gap-y-(--density-gap-24)"
                  style={{ columnGap: TILE_GAP }}
                >
                  {boards.boards.map((board) => (
                    <BoardsTile
                      key={board.id}
                      board={board}
                      today={today}
                      width={getTileWidth(width)}
                      onOpen={() => boards.openBoard(board.id)}
                      onStarChange={(isStarred) =>
                        boards.change(board.id, (entry) => ({
                          ...entry,
                          isStarred,
                        }))
                      }
                    />
                  ))}
                </View>
              ) : null}
            </View>
          </View>
        )}
      </AppShellContent>
    </>
  )
}

/** A card that's yours and due: finished from here, or opened on its board. */
function BoardsUpNextRow({
  entry: { board, card, due },
  today,
  isWide,
  isFirst,
  onOpen,
  onFinish,
}: {
  entry: UpNext
  today: string
  isWide: boolean
  isFirst: boolean
  onOpen: () => void
  onFinish: () => void
}) {
  const state = getDueState(due, today)
  const day = formatDue(due, today)
  return (
    <View
      className={cn(
        "min-h-(--density-48) flex-row items-center gap-(--density-12)",
        !isFirst && "border-t border-border/60"
      )}
    >
      <Checkbox
        accessibilityLabel={`Finish ${card.title}`}
        checked={false}
        onCheckedChange={onFinish}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${card.title}, ${board.name}, ${
          state === "overdue" ? `overdue, ${day}` : day
        }`}
        onPress={onOpen}
        className="min-w-0 flex-1 flex-row items-center gap-(--density-12) py-(--density-10) active:opacity-60"
      >
        <View
          className={cn(
            "min-w-0 flex-1 gap-(--density-4)",
            isWide && "flex-row items-center gap-(--density-16)"
          )}
        >
          <Text
            weight="medium"
            numberOfLines={1}
            className={isWide ? "min-w-0 flex-1" : undefined}
          >
            {card.title}
          </Text>
          <View
            className={cn(
              "min-w-0 flex-row items-center gap-(--density-8)",
              isWide && "w-44"
            )}
          >
            <BoardsMark board={board} />
            <Text
              variant="sm"
              tone="muted"
              numberOfLines={1}
              className="min-w-0 shrink"
            >
              {board.name}
            </Text>
          </View>
        </View>
        <Text
          variant="sm"
          data-state={state}
          className={cn(
            "shrink-0 text-right text-muted-foreground data-[state=overdue]:text-warning-text data-[state=today]:font-medium data-[state=today]:text-foreground",
            isWide && "w-24"
          )}
        >
          {day}
        </Text>
      </Pressable>
    </View>
  )
}
