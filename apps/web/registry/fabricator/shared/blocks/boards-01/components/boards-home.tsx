"use client"

import {
  BoardsMark,
  notifyBoards,
} from "@/registry/bases/__base__/blocks/boards-01/components/boards-controls"
import { boardsIcons } from "@/registry/bases/__base__/blocks/boards-01/components/boards-icons"
import {
  BoardsAccount,
  BoardsWorkspaces,
} from "@/registry/bases/__base__/blocks/boards-01/components/boards-nav"
import { BoardsTile } from "@/registry/bases/__base__/blocks/boards-01/components/boards-tile"
import { type BoardsController } from "@/registry/bases/__base__/blocks/boards-01/hooks/use-boards"
import {
  formatDue,
  getDueState,
  type UpNext,
} from "@/registry/bases/__base__/blocks/boards-01/lib/boards-model"
import {
  AppShellContent,
  AppShellHeader,
  AppShellPageTitle,
} from "@/registry/bases/__base__/ui/app-shell"
import { Button } from "@/registry/bases/__base__/ui/button"
import { Checkbox } from "@/registry/bases/__base__/ui/checkbox"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/registry/bases/__base__/ui/empty"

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
  const { upNext, today } = boards
  return (
    <>
      <AppShellHeader trigger={isPhone ? "never" : "auto"}>
        {isPhone && <BoardsWorkspaces size="mark" />}
        <AppShellPageTitle>Home</AppShellPageTitle>
        <div className="ms-auto flex shrink-0 items-center gap-(--density-8)">
          <Button
            size={isPhone ? "icon-sm" : "sm"}
            variant={isPhone ? "ghost" : "default"}
            aria-label={isPhone ? "New board" : undefined}
            onClick={onNewBoard}
          >
            {boardsIcons.add}
            {!isPhone && "New board"}
          </Button>
          {isPhone && <BoardsAccount variant="mark" />}
        </div>
      </AppShellHeader>
      <AppShellContent size="lg">
        {boards.boards.length === 0 ? (
          <Empty className="min-h-full">
            <EmptyHeader>
              <EmptyMedia variant="icon">{boardsIcons.board}</EmptyMedia>
              <EmptyTitle>Start your first board</EmptyTitle>
              <EmptyDescription>
                Anything with steps fits: a move, a trip, a launch.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button size="sm" onClick={onNewBoard}>
                {boardsIcons.add}
                New board
              </Button>
            </EmptyContent>
          </Empty>
        ) : (
          <div className="flex flex-col gap-(--density-gap-40)">
            <section aria-labelledby="boards-up-next">
              <h2 id="boards-up-next" className="type-h4">
                Up next
              </h2>
              {upNext.length === 0 ? (
                <p className="mt-(--density-8) type-base text-muted-foreground">
                  Nothing of yours is due this week.
                </p>
              ) : (
                <ul className="mt-(--density-8) flex flex-col divide-y divide-border/60">
                  {upNext.map((entry) => (
                    <BoardsUpNextRow
                      key={entry.card.id}
                      entry={entry}
                      today={today}
                      onOpen={() =>
                        boards.openBoard(entry.board.id, entry.card.id)
                      }
                      onFinish={() => {
                        const undo = boards.finish(entry.board, entry.card.id)
                        notifyBoards(`Finished “${entry.card.title}”`, {
                          label: "Undo",
                          onSelect: undo,
                        })
                      }}
                    />
                  ))}
                </ul>
              )}
            </section>
            <section aria-labelledby="boards-all">
              <h2 id="boards-all" className="type-h4">
                Boards
              </h2>
              <ul className="mt-(--density-12) grid grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))] gap-x-(--density-20) gap-y-(--density-gap-24)">
                {boards.boards.map((board) => (
                  <BoardsTile
                    key={board.id}
                    board={board}
                    today={today}
                    onOpen={() => boards.openBoard(board.id)}
                    onStarChange={(isStarred) =>
                      boards.change(board.id, (entry) => ({
                        ...entry,
                        isStarred,
                      }))
                    }
                  />
                ))}
              </ul>
            </section>
          </div>
        )}
      </AppShellContent>
    </>
  )
}

/** A card that's yours and due: finished from here, or opened on its board. */
function BoardsUpNextRow({
  entry: { board, card, due },
  today,
  onOpen,
  onFinish,
}: {
  entry: UpNext
  today: string
  onOpen: () => void
  onFinish: () => void
}) {
  const state = getDueState(due, today)
  return (
    <li className="group/row relative flex min-h-(--density-48) items-center gap-(--density-12)">
      <Checkbox
        aria-label={`Finish ${card.title}`}
        className="relative z-1"
        checked={false}
        onCheckedChange={onFinish}
      />
      <div className="flex min-w-0 flex-1 items-center gap-x-(--density-16) py-(--density-8) max-sm:flex-col max-sm:items-stretch">
        <button
          type="button"
          onClick={onOpen}
          className="min-w-0 flex-1 truncate text-start type-base font-medium outline-none after:absolute after:-inset-x-(--density-8) after:inset-y-0 after:rounded-(--radius-control) group-hover/row:after:bg-hover focus-visible:after:ring-2 focus-visible:after:ring-ring"
        >
          {card.title}
        </button>
        <span className="flex min-w-0 items-center gap-(--density-8) type-sm text-muted-foreground sm:w-44">
          <BoardsMark board={board} />
          <span className="truncate">{board.name}</span>
        </span>
      </div>
      <span
        data-state={state}
        className="shrink-0 text-end type-sm text-muted-foreground tabular-nums data-[state=overdue]:text-warning-text data-[state=today]:font-medium data-[state=today]:text-foreground sm:w-24"
      >
        {formatDue(due, today)}
        {state === "overdue" && <span className="sr-only"> overdue</span>}
      </span>
    </li>
  )
}
