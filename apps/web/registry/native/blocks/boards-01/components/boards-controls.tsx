import * as React from "react"
import { Columns3Icon, StarIcon } from "@fabricator-ui/icons-react-native"
import { Image, ScrollView, View } from "react-native"
import { useResolveClassNames } from "uniwind"

import { getBackground } from "@/registry/bases/__base__/blocks/boards-01/lib/boards-data"
import { type Board } from "@/registry/bases/__base__/blocks/boards-01/lib/boards-model"
import { SheetSurfaceScrollView } from "@/registry/native/lib/sheet-surface"
import { useAppShell } from "@/registry/native/ui/app-shell"
import { Button } from "@/registry/native/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/registry/native/ui/dialog"
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/registry/native/ui/drawer"
import { toast } from "@/registry/native/ui/sonner"

/** A phone's controls take a thumb's target. */
export function useIconSize() {
  const { size } = useAppShell()
  return size === "phone" ? "icon" : "icon-sm"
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
  const { color } = useResolveClassNames("text-foreground")
  return (
    <Button
      variant="ghost"
      size={useIconSize()}
      accessibilityLabel={`Star ${board.name}`}
      accessibilityState={{ selected: board.isStarred }}
      className={className}
      onPress={() => onStarChange(!board.isStarred)}
    >
      <StarIcon
        fill={board.isStarred && typeof color === "string" ? color : "none"}
      />
    </Button>
  )
}

/** A board's picture as small as an icon, so its row is known by sight. */
export function BoardsMark({ board }: { board: Board }) {
  const background = getBackground(board.backgroundId)
  return (
    <View
      aria-hidden
      className="size-(--density-20) shrink-0 items-center justify-center overflow-hidden rounded-(--radius-mark) bg-hover"
    >
      {background ? (
        <Image
          source={{ uri: background.thumbnail }}
          resizeMode="cover"
          className="absolute inset-0 size-full"
        />
      ) : (
        <Columns3Icon size={14} />
      )}
    </View>
  )
}

/** A dialog, or a drawer on phones. What's in it scrolls over a keyboard. */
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
  const { size } = useAppShell()
  if (size === "phone")
    return (
      <Drawer open={open} onOpenChange={onOpenChange} showSwipeHandle>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>{title}</DrawerTitle>
            <DrawerDescription>{description}</DrawerDescription>
          </DrawerHeader>
          <SheetSurfaceScrollView
            keyboardShouldPersistTaps="handled"
            className="shrink"
            contentContainerClassName="p-(--density-16) pb-safe-or-4"
          >
            {children}
          </SheetSurfaceScrollView>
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
        <ScrollView keyboardShouldPersistTaps="handled" className="shrink">
          {children}
        </ScrollView>
      </DialogContent>
    </Dialog>
  )
}

/** A short report of what just happened, with a way back or to it. */
export function notifyBoards(
  message: string,
  action?: { label: string; onPress: () => void }
) {
  toast(message, action && { action })
}
