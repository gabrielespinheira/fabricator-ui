"use client"

import * as React from "react"

import { BoardsNewDialog } from "@/registry/bases/__base__/blocks/boards-01/components/boards-background"
import { BoardsBoard } from "@/registry/bases/__base__/blocks/boards-01/components/boards-board"
import { notifyBoards } from "@/registry/bases/__base__/blocks/boards-01/components/boards-controls"
import { BoardsHome } from "@/registry/bases/__base__/blocks/boards-01/components/boards-home"
import { boardsIcons } from "@/registry/bases/__base__/blocks/boards-01/components/boards-icons"
import { BoardsSidebar } from "@/registry/bases/__base__/blocks/boards-01/components/boards-nav"
import { BoardsSkeleton } from "@/registry/bases/__base__/blocks/boards-01/components/boards-skeleton"
import { useBoards } from "@/registry/bases/__base__/blocks/boards-01/hooks/use-boards"
import {
  AppShell,
  AppShellMain,
  useAppShell,
} from "@/registry/bases/__base__/ui/app-shell"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/registry/bases/__base__/ui/empty"
import { PropertyIconProvider } from "@/registry/bases/__base__/ui/properties"

// For people who run a move, a trip or a launch together, not only software.
// Home says what's due on any board and lets it be finished there. A board is
// its lists over a picture, and a card opens over it: what's ticked inside
// shows at once on the card behind.
//
// On a phone Home comes first and a board slides in place of it, one list at a
// time.

const ICONS = { comments: boardsIcons.comments }

function Boards() {
  const { size } = useAppShell()
  const isPhone = size === "phone"
  const boards = useBoards({
    onSaveError: () =>
      notifyBoards("Couldn’t save that change, so it was put back."),
  })
  const [isCreating, setCreating] = React.useState(false)
  const { status, board } = boards

  return (
    <>
      {!isPhone && (
        <BoardsSidebar
          boards={boards.boards}
          boardId={board?.id}
          onHome={boards.goHome}
          onOpenBoard={(id) => boards.openBoard(id)}
          onNewBoard={() => setCreating(true)}
        />
      )}
      <AppShellMain>
        {status === "loading" && <BoardsSkeleton isPhone={isPhone} />}
        {status === "error" && (
          <Empty className="flex-1">
            <EmptyHeader>
              <EmptyTitle>Your boards didn’t load</EmptyTitle>
              <EmptyDescription>
                Check your connection. Nothing on them has changed.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button variant="outline" onClick={boards.reload}>
                Try again
              </Button>
            </EmptyContent>
          </Empty>
        )}
        {status === "ready" &&
          (board ? (
            <BoardsBoard
              key={board.id}
              boards={boards}
              board={board}
              isPhone={isPhone}
            />
          ) : (
            <BoardsHome
              boards={boards}
              isPhone={isPhone}
              onNewBoard={() => setCreating(true)}
            />
          ))}
      </AppShellMain>
      <BoardsNewDialog
        open={isCreating}
        onOpenChange={setCreating}
        onCreate={boards.addBoard}
      />
    </>
  )
}

export default function BoardsPage() {
  return (
    <AppShell storageKey="boards-01">
      <PropertyIconProvider icons={ICONS}>
        <Boards />
      </PropertyIconProvider>
    </AppShell>
  )
}
