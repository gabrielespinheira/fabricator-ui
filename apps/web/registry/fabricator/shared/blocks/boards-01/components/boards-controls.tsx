"use client"

import * as React from "react"
import { cn } from "cn"

import { boardsIcons } from "@/registry/bases/__base__/blocks/boards-01/components/boards-icons"
import { getBackground } from "@/registry/bases/__base__/blocks/boards-01/lib/boards-data"
import { type Board } from "@/registry/bases/__base__/blocks/boards-01/lib/boards-model"
import { useIsMobile } from "@/registry/bases/__base__/hooks/use-mobile"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/registry/bases/__base__/ui/dialog"
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/registry/bases/__base__/ui/drawer"
import { toast } from "@/registry/bases/__base__/ui/toast"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/registry/bases/__base__/ui/tooltip"

/** An icon button named by a tooltip. */
export function BoardsIconButton({
  label,
  isPressed,
  className,
  ...props
}: Omit<React.ComponentProps<typeof Button>, "aria-label"> & {
  label: string
  isPressed?: boolean
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={label}
            aria-pressed={isPressed}
            className={className}
            {...props}
          />
        }
      />
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

/** Keeps a board at the top of Home and the sidebar. */
export function BoardsStarButton({
  board,
  onStarChange,
  className,
}: {
  board: Board
  onStarChange: (isStarred: boolean) => void
  className?: string
}) {
  return (
    <BoardsIconButton
      label={`Star ${board.name}`}
      isPressed={board.isStarred}
      className={cn(
        "text-muted-foreground aria-pressed:bg-transparent aria-pressed:text-foreground aria-pressed:[&_svg]:fill-current",
        className
      )}
      onClick={() => onStarChange(!board.isStarred)}
    >
      {boardsIcons.star}
    </BoardsIconButton>
  )
}

/** A board's picture as small as an icon, so its row is known by sight. */
export function BoardsMark({ board }: { board: Board }) {
  const background = getBackground(board.backgroundId)
  return (
    <span
      aria-hidden
      className="flex size-(--density-20) shrink-0 items-center justify-center overflow-hidden rounded-(--radius-mark) bg-hover text-muted-foreground [&_svg]:size-(--density-icon-14)"
    >
      {background ? (
        <img
          src={background.thumbnail}
          alt=""
          className="size-full object-cover"
        />
      ) : (
        boardsIcons.board
      )}
    </span>
  )
}

/** A dialog, or a drawer on phones. */
export function BoardsDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  children: React.ReactNode
}) {
  const isMobile = useIsMobile()
  if (isMobile)
    return (
      <Drawer open={open} onOpenChange={onOpenChange} showSwipeHandle>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>{title}</DrawerTitle>
            <DrawerDescription>{description}</DrawerDescription>
          </DrawerHeader>
          <div className="min-h-0 overflow-y-auto px-(--density-16) pt-(--density-4) pb-[max(var(--density-16),env(safe-area-inset-bottom))]">
            {children}
          </div>
        </DrawerContent>
      </Drawer>
    )
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-130">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  )
}

/** A short report of what just happened, with a way back or to it. */
export function notifyBoards(
  message: string,
  action?: { label: string; onSelect: () => void }
) {
  const id = toast.add({
    title: message,
    actionProps: action && {
      children: action.label,
      onClick: () => {
        action.onSelect()
        toast.close(id)
      },
    },
  })
}
