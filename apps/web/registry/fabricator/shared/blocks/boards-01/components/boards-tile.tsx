"use client"

import * as React from "react"

import { BoardsStarButton } from "@/registry/bases/__base__/blocks/boards-01/components/boards-controls"
import { getBackground } from "@/registry/bases/__base__/blocks/boards-01/lib/boards-data"
import {
  type Board,
  describeBoard,
  getMiniature,
} from "@/registry/bases/__base__/blocks/boards-01/lib/boards-model"
import { AspectRatio } from "@/registry/bases/__base__/ui/aspect-ratio"

// More would run off the tile.
const MOST_CARDS = 5

/** A board drawn small: its picture, and its lists as long as they are. */
export function BoardsTile({
  board,
  today,
  onOpen,
  onStarChange,
}: {
  board: Board
  today: string
  onOpen: () => void
  onStarChange: (isStarred: boolean) => void
}) {
  const id = React.useId()
  const background = getBackground(board.backgroundId)
  return (
    <li className="group/tile relative flex flex-col gap-(--density-8)">
      <AspectRatio
        ratio={16 / 10}
        className="overflow-hidden rounded-(--radius-card) bg-muted transition-shadow duration-feedback ease-feedback group-hover/tile:shadow-surface-3"
      >
        {background && (
          <img
            src={background.thumbnail}
            alt=""
            loading="lazy"
            className="absolute inset-0 size-full object-cover dark:brightness-75"
          />
        )}
        <div
          aria-hidden
          className="absolute inset-x-[8%] top-[14%] flex items-start gap-[3%]"
        >
          {getMiniature(board, MOST_CARDS).map((list) => (
            <div
              key={list.id}
              className="flex w-[22.75%] flex-col gap-(--density-4) rounded-sm bg-background p-1 shadow-surface-1"
            >
              <div className="mb-px h-1 w-1/2 rounded-full bg-foreground/35" />
              {Array.from({ length: list.count }, (_, index) => (
                <div key={index} className="h-3 rounded-xs bg-foreground/10" />
              ))}
            </div>
          ))}
        </div>
      </AspectRatio>
      <div className="flex items-start gap-(--density-8)">
        <button
          type="button"
          aria-describedby={id}
          onClick={onOpen}
          className="min-w-0 flex-1 truncate text-start type-base font-medium outline-none after:absolute after:inset-0 after:rounded-(--radius-card) focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-offset-2 focus-visible:after:ring-offset-background"
        >
          {board.name}
          <span
            id={id}
            className="block truncate type-sm font-normal text-muted-foreground"
          >
            {describeBoard(board, today)}
          </span>
        </button>
        <BoardsStarButton
          board={board}
          onStarChange={onStarChange}
          className="relative -me-(--density-4) -mt-(--density-4) not-aria-pressed:opacity-0 group-focus-within/tile:opacity-100 group-hover/tile:opacity-100 pointer-coarse:opacity-100"
        />
      </div>
    </li>
  )
}
